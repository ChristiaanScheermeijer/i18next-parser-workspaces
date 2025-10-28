import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import dot from 'dot-object';
import { loadConfig } from '../commands/utils.js';
import { resolveLocalesPath } from '../utils/resolve-locales-path.js';
import colors from 'colors';
import { iterateTranslations } from '../utils/iterate-translations.js';

type Trans = {
  [key: string]: Trans | string;
};

async function applyMissingTranslations(namespace: string, key: string, translations: Trans, sourceTranslations: Record<string, string>, parentKey = '') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  for (const key in translations) {
    if (Object.prototype.hasOwnProperty.call(translations, key)) {
      const flatKey = parentKey ? `${parentKey}.${key}` : key;
      const value = translations[key];

      if (typeof value === 'object' && value !== null) {
        translations[key] = await applyMissingTranslations(namespace, key, value, sourceTranslations, flatKey);
      } else {
        if (translations[key] && sourceTranslations[flatKey] && translations[key] !== sourceTranslations[flatKey]) {
          translations[key] = sourceTranslations[flatKey];
          console.info(colors.cyan(` [key]: `) + colors.dim(key) + ':' + flatKey);
        }
      }
    }
  }

  rl.close();

  return translations;
}

export async function fillMissingTranslations(sourceProject: string, targetProject: string, configA?: string, configB?: string, verbose = false) {
  const translations: Record<string, Record<string, string>> = {};

  const sourceConfig = await loadConfig(sourceProject, configA, verbose);
  const targetConfig = await loadConfig(targetProject, configB, verbose);

  const sourceLocalesPath = resolveLocalesPath(sourceConfig);
  const targetLocalesPath = resolveLocalesPath(targetConfig);

  // in the first pass, we build a translation dictionary using flattened keys
  // the key is the language + '_' + namespace
  // when a translation is missing or empty it's used from a different platform
  await iterateTranslations(sourceLocalesPath, async (language, namespace) => {
    const languagePath = join(sourceLocalesPath, language);
    const parsed = JSON.parse(readFileSync(join(languagePath, `${namespace}.json`), 'utf-8'));
    const key = `${language}_${namespace}`;
    const flattened = dot.dot(parsed);

    if (!translations[key]) {
      translations[key] = flattened;
      return;
    }

    for (const translationKey in flattened) {
      if (!(translationKey in translations[key]) || translations[key][translationKey] === '') {
        translations[key][translationKey] = flattened[translationKey];
      }
    }
  });

  await iterateTranslations(targetLocalesPath, async (language, namespace) => {
    const languagePath = join(targetLocalesPath, language);
    const parsed = JSON.parse(readFileSync(join(languagePath, `${namespace}.json`), 'utf-8'));
    const key = `${language}_${namespace}`;

    if (translations[key]) {
      const fixedTranslations = await applyMissingTranslations(namespace, key, parsed, translations[key]);
      writeFileSync(join(languagePath, `${namespace}.json`), JSON.stringify(fixedTranslations, null, 2) + '\n');
      console.info(colors.green(' [write]: ') + colors.dim(join(languagePath, `${namespace}.json`)));
    } else {
      console.info(colors.blue(` [warning]: `) + `Missing source translations for ${namespace} in language ${language}`);
    }
  });

  console.info(colors.green(`Ready filling missing translations for: `) + colors.dim(targetLocalesPath));
}
