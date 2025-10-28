import { exportTranslations } from '../parsers/export-translations.js';
import colors from 'colors';

type Options = {
  verbose?: boolean;
};

export const exportTrans = async (projectsDir: string, options: Options) => {
  try {
    const result = await exportTranslations(projectsDir);
    process.stdout.write(result); // output result
  } catch (error) {
    if (error instanceof Error) {
      console.info(colors.red('Program error: ') + error.message);
    }
  }
};
