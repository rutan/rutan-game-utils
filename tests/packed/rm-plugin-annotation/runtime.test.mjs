import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

test('the installed package can be imported without development dependencies', async () => {
  await assert.doesNotReject(() => import('@rutan/rm-plugin-annotation'));
});

test('the installed package generates annotations and parsers', async () => {
  const { definePlugin, defineNumberParameter, generateAnnotation, generateParser } =
    await import('@rutan/rm-plugin-annotation');
  const plugin = definePlugin({
    id: 'Packed',
    defaultLang: 'en',
    target: ['MZ'],
    name: 'Packed',
    parameters: [defineNumberParameter({ name: 'value', default: 1 })],
  });

  assert.match(generateAnnotation(plugin), / \* @param value\n \* @type number\n \* @default 1\n/);
  assert.match(generateParser(plugin, { format: 'js' }), /export function parsePluginParameters\(parameters\)/);
});

test('the installed CLI loads a TypeScript definition', async () => {
  const dir = await mkdtemp(join(process.cwd(), 'cli-'));
  try {
    const definition = join(dir, 'plugin.ts');
    await writeFile(
      definition,
      "import { definePlugin } from '@rutan/rm-plugin-annotation';\n" +
        "export default definePlugin({ id: 'Cli', defaultLang: 'en', target: ['MZ'], name: 'From CLI' });\n",
    );
    const annotation = join(dir, 'annotation.js');
    const parser = join(dir, 'parser.js');
    await execFileAsync('npx', ['--no-install', 'rm-plugin-annotation', definition, '-a', annotation, '-p', parser]);

    assert.match(await readFile(annotation, 'utf-8'), / \* @plugindesc From CLI\n/);
    assert.match(await readFile(parser, 'utf-8'), /export function parsePluginParameters\(_parameters\)/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
