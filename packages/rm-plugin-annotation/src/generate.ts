import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createJiti } from 'jiti';
import { type AnnotationFormat, buildAnnotation } from './annotation';
import { buildParser, type ParserFormat } from './parser';
import { resolvePlugin } from './resolve';
import type { PluginDefinition } from './types';

export interface GeneratePluginFilesOptions {
  /** Definition file whose default export is the result of definePlugin(). */
  input: string;
  /** Output path of the annotation comments. */
  annotation?: string;
  /** Annotation format. Inferred from the annotation file extension when omitted. */
  annotationFormat?: AnnotationFormat;
  /** Output path of the types and parsers. */
  parser?: string;
  /** Parser format. Inferred from the parser file extension when omitted. */
  parserFormat?: ParserFormat;
}

export interface GeneratedPluginFiles {
  annotation?: string;
  parser?: string;
}

let loadCount = 0;

/** Loads a TypeScript or JavaScript definition file and returns its default export. */
async function loadPluginDefinition(path: string): Promise<PluginDefinition> {
  const absolute = resolve(path);
  if (extname(absolute) === '.mjs') {
    // jiti hands .mjs files to the native ESM loader, whose cache moduleCache cannot clear.
    // A unique query makes Node evaluate the edited file again. Modules it imports stay cached.
    const url = `${pathToFileURL(absolute).href}?t=${++loadCount}`;
    const module = (await import(/* @vite-ignore */ url)) as { default: PluginDefinition };
    return module.default;
  }
  const jiti = createJiti(fileURLToPath(import.meta.url), { moduleCache: false });
  return await jiti.import<PluginDefinition>(absolute, { default: true });
}

function inferAnnotationFormat(path: string): AnnotationFormat {
  switch (extname(path)) {
    case '.js':
    case '.mjs':
    case '.cjs':
      return 'js';
    case '.luau':
    case '.lua':
      return 'luau';
    default:
      throw new Error(`Cannot infer the annotation format from ${path}. Specify the annotationFormat option.`);
  }
}

function inferParserFormat(path: string): ParserFormat {
  switch (extname(path)) {
    case '.ts':
    case '.mts':
      return 'ts';
    case '.js':
    case '.mjs':
      return 'js';
    default:
      throw new Error(`Cannot infer the parser format from ${path}. Specify the parserFormat option.`);
  }
}

/** The generated parsers are ES modules, which a CommonJS extension would make Node load as CommonJS. */
function assertNotCommonJS(path: string): void {
  const ext = extname(path);
  if (ext === '.cjs' || ext === '.cts') {
    throw new Error(`CommonJS parsers are not supported: ${path}. Use .ts, .mts, .js or .mjs instead.`);
  }
}

/** Generates the annotation and parser files from a definition file. Returns the written paths. */
export async function generatePluginFiles(options: GeneratePluginFilesOptions): Promise<GeneratedPluginFiles> {
  if (options.annotation === undefined && options.parser === undefined) {
    throw new Error('Specify at least one output: annotation or parser.');
  }

  assertDistinctPaths([
    ['input', options.input],
    ['annotation', options.annotation],
    ['parser', options.parser],
  ]);

  const resolved = resolvePlugin(await loadPluginDefinition(options.input));
  const outputs: [string, string][] = [];
  const result: GeneratedPluginFiles = {};
  if (options.annotation !== undefined) {
    result.annotation = resolve(options.annotation);
    const format = options.annotationFormat ?? inferAnnotationFormat(options.annotation);
    outputs.push([result.annotation, buildAnnotation(resolved, { format })]);
  }
  if (options.parser !== undefined) {
    assertNotCommonJS(options.parser);
    result.parser = resolve(options.parser);
    const format = options.parserFormat ?? inferParserFormat(options.parser);
    outputs.push([result.parser, buildParser(resolved, { format })]);
  }

  // Generate everything before writing so that a definition error leaves no partial output.
  for (const [path, content] of outputs) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, 'utf-8');
  }
  return result;
}

/** Rejects an output path that would overwrite the input or the other output. */
function assertDistinctPaths(entries: [string, string | undefined][]): void {
  // Treat paths case-insensitively where the default file systems are case-insensitive.
  const normalize = (path: string) =>
    process.platform === 'win32' || process.platform === 'darwin' ? path.toLowerCase() : path;
  const seen = new Map<string, string>();
  for (const [name, path] of entries) {
    if (path === undefined) continue;
    const key = normalize(resolve(path));
    const existing = seen.get(key);
    if (existing !== undefined) throw new Error(`The ${name} path is the same as the ${existing} path: ${path}`);
    seen.set(key, name);
  }
}
