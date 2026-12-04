import { join } from 'node:path';
import { existsSync } from 'node:fs';
import colors from 'colors';
import { createJiti } from 'jiti';
import { I18nextToolkitConfig } from 'i18next-cli';

async function loadConfigFile(filepath: string): Promise<I18nextToolkitConfig> {
  // The config file is used as resolution base, so imports (like i18next-cli) resolve from the
  // project's node_modules and TypeScript config files are supported as well.
  const jiti = createJiti(filepath, { interopDefault: false });
  return (await jiti.import(filepath, { default: true })) as I18nextToolkitConfig;
}

export async function loadConfig(projectPath: string, configFile?: string, verbose = false) {
  const supportedExtensions = ['ts', 'js', 'mjs', 'cjs'];

  if (configFile) {
    const relativeConfigFile = join(process.cwd(), projectPath, configFile);
    if (verbose) console.info(colors.cyan(`Loading config at: `) + colors.dim(relativeConfigFile));

    if (existsSync(relativeConfigFile)) {
      return loadConfigFile(relativeConfigFile);
    }

    throw new Error(`The i18next cli config was not found at ${relativeConfigFile}`);
  }

  for (const extension of supportedExtensions) {
    const configPath = join(process.cwd(), projectPath, `i18next.config.${extension}`);
    if (verbose) console.info(colors.cyan(`Looking for: ${configPath}`));

    if (existsSync(configPath)) {
      if (verbose) console.info(colors.green(`i18next config found!`));
      return loadConfigFile(configPath);
    }
  }

  throw new Error(`The i18next cli config was not found in the project folder ${projectPath}`);
}

export function validateProjectPath(projectPath: string) {
  if (!existsSync(projectPath)) {
    console.info(colors.red(`Project path doesn't exist: `) + projectPath);
    process.exit(1);
  }
}

export function printCommandInformation(command: string, options: Record<string, unknown>) {
  if (options.verbose) {
    console.info(colors.cyan(`Running command: `) + command);
    console.info(colors.dim(JSON.stringify(options, null, 2)));
    console.info(' ');
  }
}
