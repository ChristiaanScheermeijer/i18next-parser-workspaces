import { I18nextToolkitConfig } from 'i18next-cli';

export function resolveLocalesPath(config: I18nextToolkitConfig) {
  const output = config.extract?.output;

  if (typeof output !== 'string') {
    throw new Error('The extract.output must be a string to resolve the locales directory');
  }

  return output.replace('/{{language}}', '').replace('/{{namespace}}.json', '') || 'locales';
}
