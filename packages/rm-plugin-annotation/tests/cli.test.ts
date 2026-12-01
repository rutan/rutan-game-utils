import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateAnnotation, generateParser, generatePluginFiles } from '../src';
import enemy from './fixtures/enemy';
import { createTempDir, jitiCliPath, run } from './helpers';

const cliPath = resolve('src/cli.ts');

function runCLI(args: string[], cwd: string) {
  return run(process.execPath, [jitiCliPath(), cliPath, ...args], cwd);
}

describe('CLI', () => {
  it('generates the annotation and parser files from a TypeScript definition', async () => {
    const dir = await createTempDir();
    const { code } = await runCLI(
      [resolve('tests/fixtures/enemy.ts'), '--annotation', 'out/annotation.js', '--parser', 'out/parser.ts'],
      dir,
    );

    expect(code).toBe(0);
    await expect(readFile(join(dir, 'out/annotation.js'), 'utf-8')).resolves.toBe(generateAnnotation(enemy));
    await expect(readFile(join(dir, 'out/parser.ts'), 'utf-8')).resolves.toBe(generateParser(enemy));
  });

  it('infers the luau annotation format from the file extension', async () => {
    const dir = await createTempDir();
    const definition = join(dir, 'plugin.mjs');
    await writeFile(
      definition,
      `import { definePlugin } from ${JSON.stringify(resolve('src/index.ts'))};\n` +
        `export default definePlugin({ id: 'Lua', defaultLang: 'en', target: ['MZ', 'U2U'], name: 'Lua' });\n`,
    );
    const { code } = await runCLI([definition, '-a', 'annotation.luau', '-p', 'parser.ts'], dir);
    expect(code).toBe(0);
    await expect(readFile(join(dir, 'annotation.luau'), 'utf-8')).resolves.toBe(
      '--[[:\n * @target U2U\n * @plugindesc Lua\n]]\n',
    );

    const override = await runCLI([definition, '-a', 'annotation.luau', '--annotation-format', 'js'], dir);
    expect(override.code).toBe(0);
    await expect(readFile(join(dir, 'annotation.luau'), 'utf-8')).resolves.toBe(
      '/*:\n * @target MZ\n * @plugindesc Lua\n */\n',
    );

    const invalid = await runCLI([definition, '-a', 'annotation.luau', '--annotation-format', 'coffee'], dir);
    expect(invalid.code).toBe(1);
  });

  it('uses the format options over the file extensions', async () => {
    const dir = await createTempDir();
    const { code } = await runCLI(
      [
        resolve('tests/fixtures/enemy.ts'),
        '-a',
        'annotation.txt',
        '--annotation-format',
        'js',
        '-p',
        'parser.txt',
        '--parser-format',
        'js',
      ],
      dir,
    );

    expect(code).toBe(0);
    await expect(readFile(join(dir, 'annotation.txt'), 'utf-8')).resolves.toBe(generateAnnotation(enemy));
    await expect(readFile(join(dir, 'parser.txt'), 'utf-8')).resolves.toBe(generateParser(enemy, { format: 'js' }));
  });

  it.each([
    ['annotation', ['-a', 'annotation.txt'], 'Cannot infer the annotation format'],
    ['parser', ['-p', 'parser.txt'], 'Cannot infer the parser format'],
  ])('fails for an unknown %s extension', async (_, args, message) => {
    const dir = await createTempDir();
    const { code, output } = await runCLI([resolve('tests/fixtures/enemy.ts'), ...args], dir);
    expect(code).toBe(1);
    expect(output).toContain(message);
  });

  it('loads a JavaScript definition', async () => {
    const dir = await createTempDir();
    const definition = join(dir, 'plugin.mjs');
    await writeFile(
      definition,
      `import { definePlugin } from ${JSON.stringify(resolve('src/index.ts'))};\n` +
        `export default definePlugin({ id: 'Js', defaultLang: 'en', target: ['MZ'], name: 'From JS' });\n`,
    );
    const { code } = await runCLI([definition, '-a', 'annotation.js'], dir);

    expect(code).toBe(0);
    await expect(readFile(join(dir, 'annotation.js'), 'utf-8')).resolves.toContain(' * @plugindesc From JS\n');
  });

  it('fails without writing files for an invalid definition', async () => {
    const dir = await createTempDir();
    const definition = join(dir, 'plugin.mjs');
    await writeFile(
      definition,
      `import { definePlugin } from ${JSON.stringify(resolve('src/index.ts'))};\n` +
        `export default definePlugin({ id: 'Js', defaultLang: 'en', target: ['MZ'], name: { ja: 'x' } });\n`,
    );
    const { code, output } = await runCLI([definition, '-a', 'annotation.js', '-p', 'parser.js'], dir);

    expect(code).toBe(1);
    expect(output).toContain('must include the default language');
    await expect(readFile(join(dir, 'annotation.js'))).rejects.toThrow();
  });

  it('fails for an invalid parser format', async () => {
    const dir = await createTempDir();
    const { code, output } = await runCLI(
      [resolve('tests/fixtures/enemy.ts'), '-p', 'parser.ts', '--parser-format', 'coffee'],
      dir,
    );
    expect(code).toBe(1);
    expect(output).toContain('Invalid parser format: coffee');
  });

  it.each([
    ['the input as the parser', (def: string) => [def, '-p', def], 'The parser path is the same as the input path'],
    [
      'the input as the annotation',
      (def: string) => [def, '-a', def],
      'The annotation path is the same as the input path',
    ],
    [
      'one path for both outputs',
      (def: string) => [def, '-a', 'out.js', '-p', './out.js'],
      'The parser path is the same as the annotation path',
    ],
  ])('refuses %s without writing', async (_, args, message) => {
    const dir = await createTempDir();
    const definition = join(dir, 'plugin.mjs');
    const source =
      `import { definePlugin } from ${JSON.stringify(resolve('src/index.ts'))};\n` +
      `export default definePlugin({ id: 'Js', defaultLang: 'en', target: ['MZ'], name: 'From JS' });\n`;
    await writeFile(definition, source);
    const { code, output } = await runCLI(args(definition), dir);

    expect(code).toBe(1);
    expect(output).toContain(message);
    await expect(readFile(definition, 'utf-8')).resolves.toBe(source);
    await expect(readFile(join(dir, 'out.js'))).rejects.toThrow();
  });

  it.each(['parser.cjs', 'parser.cts'])('rejects the CommonJS parser path %s', async (file) => {
    const dir = await createTempDir();
    for (const extra of [[], ['--parser-format', 'js']]) {
      const { code, output } = await runCLI([resolve('tests/fixtures/enemy.ts'), '-p', file, ...extra], dir);
      expect(code).toBe(1);
      expect(output).toContain('CommonJS parsers are not supported');
      await expect(readFile(join(dir, file))).rejects.toThrow();
    }
  });

  it('exits with 0 only when invoked without arguments', async () => {
    const dir = await createTempDir();
    expect((await runCLI([], dir)).code).toBe(0);
    expect((await runCLI(['--help'], dir)).code).toBe(0);

    const missingInput = await runCLI(['--parser', 'out.ts'], dir);
    expect(missingInput.code).toBe(1);
    await expect(readFile(join(dir, 'out.ts'))).rejects.toThrow();

    expect((await runCLI([resolve('tests/fixtures/enemy.ts')], dir)).code).toBe(1);
  });
});

describe('generatePluginFiles', () => {
  it.each(['mjs', 'js', 'ts'])('reloads an edited .%s definition on each call', async (ext) => {
    const dir = await createTempDir();
    const definition = join(dir, `plugin.${ext}`);
    const write = (name: string) =>
      writeFile(
        definition,
        `import { definePlugin } from ${JSON.stringify(resolve('src/index.ts'))};\n` +
          `export default definePlugin({ id: 'Js', defaultLang: 'en', target: ['MZ'], name: '${name}' });\n`,
      );
    const annotation = join(dir, 'annotation.js');

    await write('First');
    await generatePluginFiles({ input: definition, annotation });
    await expect(readFile(annotation, 'utf-8')).resolves.toContain('@plugindesc First\n');

    await write('Second');
    await generatePluginFiles({ input: definition, annotation });
    await expect(readFile(annotation, 'utf-8')).resolves.toContain('@plugindesc Second\n');
  });
});
