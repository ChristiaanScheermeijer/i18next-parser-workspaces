import { importTranslations } from '../parsers/import-translations.js';
import colors from 'colors';

type Options = {
  verbose?: boolean;
  ignoreNamespaces?: string;
};

export const importTrans = async (projectsDir: string, csvFile: string, options: Options) => {
  try {
    await importTranslations(projectsDir, csvFile, options.ignoreNamespaces?.split(',').map(a => a.trim()));
  } catch (error) {
    if (error instanceof Error) {
      console.info(colors.red('Program error: ') + error.message);
    }
  }
};
