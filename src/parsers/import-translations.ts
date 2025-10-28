import { parse } from 'csv-parse';
import dot from 'dot-object';
import { createReadStream, readFileSync } from 'node:fs';
import { readdir } from 'fs/promises';
import { basename, join } from 'node:path';
import { loadConfig } from '../commands/utils.js';
import { resolveLocalesPath } from '../utils/resolve-locales-path.js';
import { iterateTranslations } from '../utils/iterate-translations.js';
import { writeFile } from 'node:fs/promises';
import { deepSortObjectByKey } from './copy.js';

type ResultType = {
  namespace: string;
  keys: {
    [key: string]: {
      translations: Record<string, string>;
      project: string;
    }[];
  };
}[];

const parseCsv = (csvFile: string) =>
  new Promise<Record<string, string>[]>((resolve, reject) => {
    const records: Record<string, string>[] = [];

    const parser = parse({
      columns: true,
      delimiter: ',',
      relaxQuotes: true,
    });

    parser.on('readable', function () {
      let record;
      while ((record = parser.read()) !== null) {
        records.push(record);
      }
    });

    parser.on('error', function (err) {
      console.error(err.message);
    });

    parser.on('end', function () {
      resolve(records);
    });

    createReadStream(csvFile).pipe(parser);
  });

export const importTranslations = async (projectsDir: string, csvFile: string, ignoreNamespaces: string[] = []) => {
  const records = await parseCsv(csvFile);

  const projectFiles = await readdir(projectsDir, { withFileTypes: true });
  const projects = projectFiles.filter((a) => a.isDirectory()).map((a) => join(a.path, a.name));

  for (const project of projects) {
    try {
      const config = await loadConfig(project);
      const sourceLocalesPath = resolveLocalesPath(config);
      const projectName = basename(project);

      await iterateTranslations(sourceLocalesPath, async (language, namespace) => {
        // ignored
        if (ignoreNamespaces.includes(namespace)) {
          return;
        }

        const translationFilePath = join(sourceLocalesPath, language, `${namespace}.json`);
        const translationObj = dot.dot(JSON.parse(readFileSync(translationFilePath).toString())) as Record<string, string>;
        const filteredRecords = records.filter(
          (record) =>
            record.Namespace === namespace &&
            record.Platforms.split(', ')
              .map((a) => a.trim())
              .includes(projectName),
        );

        for (let record of filteredRecords) {
          if (!(record.Key in translationObj)) {
            console.info(`Key ${namespace}:${record.Key} in ${project} is not defined in the platform translations`);
            continue;
          }

          if (record[language]) {
            translationObj[record.Key] = record[language];
          }
        }

        // fix exotic plurals
        const otherPluralForms = ["zero", "two", "three", "few", "many"];
        for (let key in translationObj) {
          if (translationObj[key] !== '') continue;

          const keyParts = key.split('_');

          if (keyParts.length < 2) continue;

          const pluralForm = keyParts.pop();
          const baseKey = keyParts.join('_');

          if (translationObj[`${baseKey}_other`]) {
            translationObj[key] = translationObj[`${baseKey}_other`]
          }
        }

        await writeFile(translationFilePath, JSON.stringify(deepSortObjectByKey(dot.object(translationObj)), null, 2) + '\n');
      });
    } catch (error: unknown) {
      continue;
    }
  }
};
