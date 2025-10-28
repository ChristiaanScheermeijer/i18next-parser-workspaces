import { readdirSync } from 'node:fs';
import { join } from 'node:path';

export async function iterateTranslations(localesPath: string, callback: (language: string, namespace: string) => Promise<void>) {
  const languages = readdirSync(localesPath, { withFileTypes: true })
  .filter((dirent) => dirent.isDirectory())
  .map((dirent) => dirent.name);

  for (const languageIndex in languages) {
    const languagePath = join(localesPath, languages[languageIndex]);
    const namespaces = readdirSync(languagePath, { withFileTypes: true })
    .filter((dirent) => dirent.isFile() && !/_old\.json/.test(dirent.name) && dirent.name.endsWith('.json'))
    .map((dirent) => dirent.name.replace('.json', ''));

    for (const fileIndex in namespaces) {
      await callback(languages[languageIndex], namespaces[fileIndex]);
    }
  }
}
