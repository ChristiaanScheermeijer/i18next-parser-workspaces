import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { runExtractor, type I18nextToolkitConfig } from 'i18next-cli';
import colors from 'colors';

export async function parseTranslations(projectPath: string, config: I18nextToolkitConfig, verbose = false) {
  const command = `tsc --listFilesOnly --project ${join(projectPath, 'tsconfig.json')}`;

  if (verbose) console.info(colors.cyan(`Running: `) + command);

  const output = execSync(command);
  const sources = output
    .toString('utf-8')
    .split('\n')
    .filter((file) => !file.includes('node_modules') && file !== '' && !file.endsWith('.d.ts'));

  if (verbose) {
    console.info(colors.green(`TypeScript found ${sources.length} source files`));
  }

  // The i18next-cli decides how translation files are written, this tool only decides which
  // source files are read: every file in the TypeScript project, shared packages included.
  const extractorConfig: I18nextToolkitConfig = {
    ...config,
    extract: { ...config.extract, input: sources },
  };

  if (verbose) console.info(colors.cyan('Parsing source files for translations'));

  await runExtractor(extractorConfig);

  console.info(colors.green('Translations parsed from ' + sources.length + ' source files'));
}
