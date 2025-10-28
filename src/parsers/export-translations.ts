import { stringify } from 'csv-stringify/sync';
import { readdir } from 'fs/promises';
import { basename, join } from 'node:path';
import dot from 'dot-object';
import { loadConfig } from '../commands/utils.js';
import { resolveLocalesPath } from '../utils/resolve-locales-path.js';
import { iterateTranslations } from '../utils/iterate-translations.js';
import { readFileSync } from 'node:fs';

type ResultType = {
  namespace: string;
  keys: {
    [key: string]: {
      translations: Record<string, string>;
      project: string;
    }[];
  };
}[];

function mergeTranslations(result: ResultType) {
  return result.map((namespaceItem) => {
    const mergedKeys: typeof namespaceItem.keys = {};

    for (const [key, entries] of Object.entries(namespaceItem.keys)) {
      if (entries.length === 1) {
        // Only one project, nothing to merge
        mergedKeys[key] = entries;
        continue;
      }

      // Check if all translations match exactly
      const firstTranslations = entries[0].translations;
      const allMatch = entries.every((entry) => {
        const translations = entry.translations;
        const languages = new Set([...Object.keys(firstTranslations), ...Object.keys(translations)]);
        return Array.from(languages).every((lang) => (firstTranslations[lang] || '') === (translations[lang] || ''));
      });

      if (allMatch) {
        // Merge into a single entry
        mergedKeys[key] = [{ translations: { ...firstTranslations }, project: entries.map((e) => e.project).join(', ') }];
      } else {
        // Keep separate per project
        mergedKeys[key] = entries;
      }
    }

    return {
      ...namespaceItem,
      keys: mergedKeys,
    };
  });
}

function exportToCsv(result: ResultType): string {
  // Collect all languages dynamically
  const allLanguages = new Set<string>();
  for (const ns of result) {
    for (const entries of Object.values(ns.keys)) {
      for (const entry of entries) {
        Object.keys(entry.translations).forEach((lang) => allLanguages.add(lang));
      }
    }
  }
  const languages = Array.from(allLanguages).sort();

  // Prepare CSV rows
  const rows: (string | undefined)[][] = [];
  rows.push(['Namespace', 'Key', 'Platforms', ...languages]); // header row

  for (const ns of result) {
    // Sort keys alphabetically
    const sortedKeys = Object.keys(ns.keys).sort();

    for (const key of sortedKeys) {
      const entries = ns.keys[key];

      if (entries.length === 1) {
        // Single entry (either merged result or only one project originally)
        const entry = entries[0];
        rows.push([
          ns.namespace,
          key,
          entry.project,
          ...languages.map(lang => entry.translations[lang] || "")
        ]);
      } else {
        // Multiple entries remain => they differ, export separately
        for (const entry of entries) {
          rows.push([
            ns.namespace,
            key,
            entry.project,
            ...languages.map(lang => entry.translations[lang] || "")
          ]);
        }
      }
    }
  }

  // Convert to CSV string
  return stringify(rows, { quoted: true });
}

export const exportTranslations = async (projectsDir: string) => {
  const projectFiles = await readdir(projectsDir, { withFileTypes: true });
  const projects = projectFiles.filter((a) => a.isDirectory()).map((a) => join(a.path, a.name));
  const result: ResultType = [];

  for (const project of projects) {
    try {
      const config = await loadConfig(project);
      const sourceLocalesPath = resolveLocalesPath(config);

      await iterateTranslations(sourceLocalesPath, async (language, namespace) => {
        const languagePath = join(sourceLocalesPath, language);
        const parsed = JSON.parse(readFileSync(join(languagePath, `${namespace}.json`), 'utf-8'));
        const key = `${language}_${namespace}`;
        const flattened = dot.dot(parsed);

        let namespaceObj = result.find((value) => value.namespace === namespace);

        if (!namespaceObj) {
          namespaceObj = { namespace, keys: {} };
          result.push(namespaceObj);
        }

        Object.keys(flattened).forEach((key) => {
          const name = basename(project);

          namespaceObj.keys[key] = namespaceObj.keys[key] || [];

          let translation = namespaceObj.keys[key].find((trans) => trans.project === name);

          if (!translation) {
            translation = { translations: {}, project: name };
            namespaceObj.keys[key].push(translation);
          }

          translation.translations[language] = flattened[key];
        });
      });
    } catch (error: unknown) {
      // failed to load config?
      continue;
    }
  }

  const mergedResult = mergeTranslations(result);

  return exportToCsv(mergedResult);
};
