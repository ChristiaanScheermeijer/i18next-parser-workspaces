#!/usr/bin/env node
import { program } from 'commander';
import { parse } from '../lib/commands/parse.js';
import { namespaces } from '../lib/commands/namespaces.js';
import { fillMissing } from '../lib/commands/fill-missing.js';
import { copyTranslationKeys } from '../lib/commands/copy-keys.js';
import { exportTrans } from '../lib/commands/export-translations.js';
import { importTrans } from '../lib/commands/import-translations.js';

program.name('i18next-workspaces').description('i18next utilities for workspaces');

program
  .command('parse')
  .description('parse translations from all source files in your TypeScript project')
  .argument('<projectPath>', 'the project directory that contains a tsconfig.json')
  .option('--config <file>', 'path to your i18next-parser config (default: i18next-parser.config.[js,mjs])')
  .option('--verbose', 'enable additional logging', false)
  .action((projectPath, options) => parse(projectPath, options));

program
  .command('namespaces')
  .description('generate a namespaces file that exports all namespaces as string')
  .argument('<projectPath>', 'the project directory')
  .argument('[outputFile]', 'the output path to the generated file', 'src/i18n/resources.ts')
  .option('--config <file>', 'path to your i18next-parser config (default: i18next-parser.config.[js,mjs])')
  .option('--locale <locale>', 'the locale to look for namespaces (default: first locale in i18next parser config)')
  .option('--prettier <config>', 'the path to the prettier config', '.prettierrc')
  .option('--verbose', 'enable additional logging', false)
  .action((projectPath, outputFile, options) => namespaces(projectPath, outputFile, options));

program
  .command('fill-missing')
  .description('fill missing translations in projectB using projectA as the source')
  .argument('<projectA>', 'the source project directory')
  .argument('<projectB>', 'the target project directory')
  .option('--configA <file>', 'path to your i18next-parser config for projectA (default: i18next-parser.config.[js,mjs])')
  .option('--configB <file>', 'path to your i18next-parser config for projectB (default: i18next-parser.config.[js,mjs])')
  .option('--verbose', 'enable additional logging', false)
  .action((projectA, projectB, options) => fillMissing(projectA, projectB, options));
program
  .command('export')
  .description('export translations for multiple projects')
  .argument('<projectsDir>', 'the directory with projects to export')
  .option('--verbose', 'enable additional logging', false)
  .action((projectsDir, options) => exportTrans(projectsDir, options));

program
  .command('import')
  .description('import translations for multiple projects from a CSV file')
  .argument('<projectsDir>', 'the directory with projects to export')
  .argument('<csvFile>', 'the csvFile with all translations to import')
  .option('--ignoreNamespaces [-i] <namespaces>', 'ignore namespaces comma separated', '')
  .option('--verbose', 'enable additional logging', false)
  .action((projectsDir, csvFile, options) => importTrans(projectsDir, csvFile, options));

program
  .command('copy')
  .description('copy translations keys from projectA to projectB')
  .argument('<projectA>', 'the source project directory')
  .argument('<projectB>', 'the target project directory')
  .argument('<keys>', 'the translation keys to copy with namespace')
  .option('--verbose', 'enable additional logging', false)
  .action((projectA, projectB, keys, options) => copyTranslationKeys(projectA, projectB, keys, options));

program.parse();
