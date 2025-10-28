import colors from 'colors';
import { printCommandInformation, validateProjectPath } from './utils.js';
import { copyTranslations } from '../parsers/copy.js';

type Options = {
  configA?: string;
  configB?: string;
  verbose?: boolean;
};

export const copyTranslationKeys = async (projectA: string, projectB: string, keys: string, options: Options) => {
  printCommandInformation('copy', { projectA, projectB, ...options });
  validateProjectPath(projectA);
  validateProjectPath(projectB);

  try {
    await copyTranslations(projectA, projectB, keys.replace(/\s/g, '').split(','), options.configA, options.configB, options.verbose);
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.info(colors.red('Program error: ') + error.message);
    }
  }
};
