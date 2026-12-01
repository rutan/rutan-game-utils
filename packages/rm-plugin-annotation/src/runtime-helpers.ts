// Source of the helper functions embedded in generated parsers.
// Generated modules include only the helpers they use, so they run without this package.

export type HelperName =
  | 'rmReadField'
  | 'rmParseString'
  | 'rmParseNumber'
  | 'rmParseBoolean'
  | 'rmParseJson'
  | 'rmParseNote'
  | 'rmParseObject'
  | 'rmParseArray'
  | 'rmParseLocation';

interface Helper {
  readonly deps: readonly HelperName[];
  readonly ts: string;
  readonly js: string;
}

const HELPERS: Record<HelperName, Helper> = {
  rmReadField: {
    deps: [],
    ts: `function rmReadField<T>(
  source: Record<string, unknown>,
  key: string,
  path: string,
  fallback: () => T,
  parse: (raw: string, path: string) => T,
): T {
  // Read own properties only, so that a field named like an Object.prototype member gets its default.
  const raw = Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
  if (raw === undefined) return fallback();
  if (typeof raw !== 'string') throw new Error(\`Invalid value: \${path}\`);
  return parse(raw, path);
}`,
    js: `/**
 * @template T
 * @param {Record<string, unknown>} source
 * @param {string} key
 * @param {string} path
 * @param {() => T} fallback
 * @param {(raw: string, path: string) => T} parse
 * @returns {T}
 */
function rmReadField(source, key, path, fallback, parse) {
  // Read own properties only, so that a field named like an Object.prototype member gets its default.
  const raw = Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
  if (raw === undefined) return fallback();
  if (typeof raw !== 'string') throw new Error(\`Invalid value: \${path}\`);
  return parse(raw, path);
}`,
  },
  rmParseString: {
    deps: [],
    ts: `function rmParseString(raw: string): string {
  return raw;
}`,
    js: `/**
 * @param {string} raw
 * @returns {string}
 */
function rmParseString(raw) {
  return raw;
}`,
  },
  rmParseNumber: {
    deps: [],
    ts: `function rmParseNumber(raw: string, path: string): number {
  const value = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(value)) throw new Error(\`Invalid number: \${path}\`);
  return value;
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {number}
 */
function rmParseNumber(raw, path) {
  const value = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(value)) throw new Error(\`Invalid number: \${path}\`);
  return value;
}`,
  },
  rmParseBoolean: {
    deps: [],
    ts: `function rmParseBoolean(raw: string, path: string): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(\`Invalid boolean: \${path}\`);
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {boolean}
 */
function rmParseBoolean(raw, path) {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(\`Invalid boolean: \${path}\`);
}`,
  },
  rmParseJson: {
    deps: [],
    ts: `function rmParseJson(raw: string, path: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (_) {
    throw new Error(\`Invalid JSON: \${path}\`);
  }
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {unknown}
 */
function rmParseJson(raw, path) {
  try {
    return JSON.parse(raw);
  } catch (_) {
    throw new Error(\`Invalid JSON: \${path}\`);
  }
}`,
  },
  rmParseNote: {
    deps: ['rmParseJson'],
    ts: `function rmParseNote(raw: string, path: string): string {
  const value = rmParseJson(raw, path);
  if (typeof value !== 'string') throw new Error(\`Invalid note: \${path}\`);
  return value;
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {string}
 */
function rmParseNote(raw, path) {
  const value = rmParseJson(raw, path);
  if (typeof value !== 'string') throw new Error(\`Invalid note: \${path}\`);
  return value;
}`,
  },
  rmParseObject: {
    deps: ['rmParseJson'],
    ts: `function rmParseObject(raw: string, path: string): Record<string, unknown> {
  const value = rmParseJson(raw, path);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(\`Invalid object: \${path}\`);
  }
  return value as Record<string, unknown>;
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {Record<string, unknown>}
 */
function rmParseObject(raw, path) {
  const value = rmParseJson(raw, path);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(\`Invalid object: \${path}\`);
  }
  return /** @type {Record<string, unknown>} */ (value);
}`,
  },
  rmParseArray: {
    deps: ['rmParseJson'],
    ts: `function rmParseArray<T>(raw: string, path: string, parse: (raw: string, path: string) => T): T[] {
  const value = rmParseJson(raw, path);
  if (!Array.isArray(value)) throw new Error(\`Invalid array: \${path}\`);
  return value.map((item: unknown, index: number) => {
    const itemPath = \`\${path}[\${index}]\`;
    if (typeof item !== 'string') throw new Error(\`Invalid value: \${itemPath}\`);
    return parse(item, itemPath);
  });
}`,
    js: `/**
 * @template T
 * @param {string} raw
 * @param {string} path
 * @param {(raw: string, path: string) => T} parse
 * @returns {T[]}
 */
function rmParseArray(raw, path, parse) {
  const value = rmParseJson(raw, path);
  if (!Array.isArray(value)) throw new Error(\`Invalid array: \${path}\`);
  return value.map((/** @type {unknown} */ item, /** @type {number} */ index) => {
    const itemPath = \`\${path}[\${index}]\`;
    if (typeof item !== 'string') throw new Error(\`Invalid value: \${itemPath}\`);
    return parse(item, itemPath);
  });
}`,
  },
  rmParseLocation: {
    deps: ['rmParseObject', 'rmParseNumber'],
    ts: `function rmParseLocation(raw: string, path: string): { mapId: number; x: number; y: number } {
  const source = rmParseObject(raw, path);
  const read = (key: string): number => {
    const value = source[key];
    const keyPath = \`\${path}.\${key}\`;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') return rmParseNumber(value, keyPath);
    throw new Error(\`Invalid number: \${keyPath}\`);
  };
  return { mapId: read('mapId'), x: read('x'), y: read('y') };
}`,
    js: `/**
 * @param {string} raw
 * @param {string} path
 * @returns {{ mapId: number, x: number, y: number }}
 */
function rmParseLocation(raw, path) {
  const source = rmParseObject(raw, path);
  /**
   * @param {string} key
   * @returns {number}
   */
  const read = (key) => {
    const value = source[key];
    const keyPath = \`\${path}.\${key}\`;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') return rmParseNumber(value, keyPath);
    throw new Error(\`Invalid number: \${keyPath}\`);
  };
  return { mapId: read('mapId'), x: read('x'), y: read('y') };
}`,
  },
};

const ORDER = Object.keys(HELPERS) as HelperName[];

/** Returns the source of the given helpers and their dependencies in a stable order. */
export function helperSources(names: Iterable<HelperName>, format: 'ts' | 'js'): string[] {
  const needed = new Set<HelperName>();
  const add = (name: HelperName) => {
    if (needed.has(name)) return;
    needed.add(name);
    HELPERS[name].deps.forEach(add);
  };
  for (const name of names) add(name);
  return ORDER.filter((name) => needed.has(name)).map((name) => HELPERS[name][format]);
}
