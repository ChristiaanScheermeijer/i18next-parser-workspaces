import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import dot from 'dot-object';
import { loadConfig } from '../commands/utils.js';
import { resolveLocalesPath } from '../utils/resolve-locales-path.js';
import colors from 'colors';
import { iterateTranslations } from '../utils/iterate-translations.js';

type Trans = {
  [key: string]: Trans | string;
};

const PLURAL_ORDER = [
  '_zero',
  '_one',
  '_two',
  '_few',
  '_many',
  '_other'
];

/**
 * Sorts an object deeply by key, giving special priority to plural suffixes.
 */
export function deepSortObjectByKey<T extends Record<string, any>>(obj: T): T {
  const entries = Object.entries(obj);

  const sortedEntries = entries.sort(([keyA], [keyB]) => {
    const [baseA, pluralA] = splitPluralKey(keyA);
    const [baseB, pluralB] = splitPluralKey(keyB);

    // If the base keys are different → sort alphabetically by base
    if (baseA !== baseB) return baseA.localeCompare(baseB);

    // If both are plurals → sort based on PLURAL_ORDER
    if (pluralA && pluralB) {
      const orderA = PLURAL_ORDER.indexOf(pluralA);
      const orderB = PLURAL_ORDER.indexOf(pluralB);
      if (orderA === -1 && orderB === -1) return pluralA.localeCompare(pluralB);
      if (orderA === -1) return 1;
      if (orderB === -1) return -1;
      return orderA - orderB;
    }

    // If only one is plural, put plurals after non-plurals
    if (pluralA && !pluralB) return 1;
    if (!pluralA && pluralB) return -1;

    // Otherwise, fallback to normal alpha sort
    return keyA.localeCompare(keyB);
  });

  return Object.fromEntries(
    sortedEntries.map(([key, value]) => [
      key,
      value && typeof value === 'object' && !Array.isArray(value)
        ? deepSortObjectByKey(value)
        : value,
    ])
  ) as T;
}

/**
 * Splits a key into base + plural suffix (if any)
 * e.g. "cat_one" → ["cat", "_one"]
 */
function splitPluralKey(key: string): [string, string | null] {
  const match = key.match(/(.*)(_zero|_one|_two|_few|_many|_other)$/);
  return match ? [match[1], match[2]] : [key, null];
}

export async function copyTranslations(sourceProject: string, targetProject: string, translationKeys: string[], configA?: string, configB?: string, verbose = false) {
  const translations: Record<string, Record<string, string>> = {};

  const sourceConfig = await loadConfig(sourceProject, configA, verbose);
  const targetConfig = await loadConfig(targetProject, configB, verbose);

  const sourceLocalesPath = resolveLocalesPath(sourceConfig);
  const targetLocalesPath = resolveLocalesPath(targetConfig);

  const namespaces = translationKeys.map((key: string) => key.split(':')[0]);

  console.log(translationKeys);

  const sourceTranslations: Record<string, unknown> = {};

  // in the first pass, we build a translation dictionary using flattened keys
  // the key is the language + '_' + namespace
  // when a translation is missing or empty it's used from a different platform
  await iterateTranslations(sourceLocalesPath, async (language, namespace) => {
    if (!namespaces.includes(namespace)) return;

    const languagePath = join(sourceLocalesPath, language);

    sourceTranslations[`${language}_${namespace}`] = JSON.parse(readFileSync(join(languagePath, `${namespace}.json`), 'utf-8')) as Record<string, unknown>;
  });

  await iterateTranslations(targetLocalesPath, async (language, namespace) => {
    if (!namespaces.includes(namespace)) return;

    const languagePath = join(targetLocalesPath, language);
    const parsed = JSON.parse(readFileSync(join(languagePath, `${namespace}.json`), 'utf-8'));

    translationKeys.forEach((key: string) => {
      const [keyNs, translationKey] = key.split(':');
      if (keyNs === namespace) {
        dot.copy(translationKey, translationKey, sourceTranslations[`${language}_${namespace}`], parsed);
      }
    });

    writeFileSync(join(languagePath, `${namespace}.json`), JSON.stringify(deepSortObjectByKey(parsed), null, 2) + '\n');
    console.info(colors.green(' [write]: ') + colors.dim(join(languagePath, `${namespace}.json`)));
  });

  console.info(colors.green(`Ready filling missing translations for: `) + colors.dim(targetLocalesPath));
}
