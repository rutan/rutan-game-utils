import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { onTestFinished } from 'vitest';
import { generateParser, type ParserFormat, type PluginDefinition } from '../src';

const require = createRequire(import.meta.url);

export async function createTempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'rm-plugin-annotation-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

/** Writes the generated parser to a temporary file and imports it. */
export async function importParser(plugin: PluginDefinition, format: ParserFormat): Promise<Record<string, any>> {
  const dir = await createTempDir();
  const path = join(dir, `parser.${format}`);
  await writeFile(path, generateParser(plugin, { format }), 'utf-8');
  return import(/* @vite-ignore */ path);
}

export function run(command: string, args: string[], cwd: string) {
  return new Promise<{ code: number | null; output: string }>((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, NO_COLOR: '1' } });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolvePromise({ code, output }));
  });
}

export function tscPath() {
  return join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
}

export function jitiCliPath() {
  return join(dirname(require.resolve('jiti/package.json')), 'lib', 'jiti-cli.mjs');
}
