import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { defineCommand, runMain, showUsage } from 'citty';
import { consola } from 'consola';
import { generatePluginFiles } from './generate';

async function loadPackageJSON(): Promise<{ name: string; version: string; description: string }> {
  return JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf-8'));
}

(async () => {
  const { name, version, description } = await loadPackageJSON();
  const main = defineCommand({
    meta: {
      name: name.split('/').pop(),
      version,
      description,
    },
    args: {
      input: {
        type: 'positional',
        description: 'definition file (.ts / .js)',
        required: false,
      },
      annotation: {
        type: 'string',
        description: 'output path of the annotation comments',
        alias: 'a',
      },
      'annotation-format': {
        type: 'string',
        description: 'annotation format [js, luau] (inferred from the annotation extension by default)',
      },
      parser: {
        type: 'string',
        description: 'output path of the types and parsers',
        alias: 'p',
      },
      'parser-format': {
        type: 'string',
        description: 'parser format [ts, js] (inferred from the parser extension by default)',
      },
    } as const,
    async run({ args, cmd, rawArgs }) {
      if (!args.input || (args.annotation === undefined && args.parser === undefined)) {
        await showUsage(cmd);
        // Only a bare invocation asks for help. Any other arguments asked for output that was not generated.
        process.exit(rawArgs.length > 0 ? 1 : 0);
      }
      const annotationFormat = args['annotation-format'];
      if (annotationFormat !== undefined && annotationFormat !== 'js' && annotationFormat !== 'luau') {
        consola.error(`Invalid annotation format: ${annotationFormat}`);
        process.exit(1);
      }
      const parserFormat = args['parser-format'];
      if (parserFormat !== undefined && parserFormat !== 'ts' && parserFormat !== 'js') {
        consola.error(`Invalid parser format: ${parserFormat}`);
        process.exit(1);
      }

      const result = await generatePluginFiles({
        input: args.input,
        annotation: args.annotation,
        annotationFormat,
        parser: args.parser,
        parserFormat,
      });
      for (const path of [result.annotation, result.parser]) {
        if (path !== undefined) consola.success(`generated: ${relative(process.cwd(), path)}`);
      }
    },
  });

  await runMain(main);
})().catch((e) => {
  consola.error(e);
  process.exit(1);
});
