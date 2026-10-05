import { IDENTIFIER, PluginDefinitionError, type ResolvedPlugin, resolvePlugin } from './resolve';
import { type HelperName, helperSources } from './runtime-helpers';
import type { AnyStructDefinition, FieldDefinition, Location, PluginDefinition, ValueType } from './types';

export type ParserFormat = 'ts' | 'js';

export interface GenerateParserOptions {
  /** `ts` for a TypeScript module, `js` for a JavaScript module with JSDoc types. Defaults to `ts`. */
  format?: ParserFormat;
}

const SOURCE_TYPE = 'Record<string, string | undefined>';
const LOCATION_TYPE = '{ mapId: number; x: number; y: number }';

/** Generates a module containing the parameter types and parsers. */
export function generateParser(plugin: PluginDefinition, options: GenerateParserOptions = {}): string {
  return buildParser(resolvePlugin(plugin), options);
}

export function toPascalCase(name: string): string {
  return name
    .split(/[^A-Za-z0-9]+/)
    .filter((part) => part !== '')
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join('');
}

function propertyKey(name: string): string {
  return IDENTIFIER.test(name) ? name : JSON.stringify(name);
}

function literal(value: string): string {
  return JSON.stringify(value);
}

interface GeneratedNames {
  readonly type: string;
  readonly parser: string;
}

interface Names {
  readonly parameters: string;
  readonly commands: readonly GeneratedNames[];
  readonly structs: ReadonlyMap<AnyStructDefinition, GeneratedNames>;
}

function createNames({ plugin, structs }: ResolvedPlugin): Names {
  const used = new Map<string, string>();
  const reserve = (name: string, source: string) => {
    const existing = used.get(name);
    if (existing !== undefined) {
      throw new PluginDefinitionError(`Generated name ${name} conflicts between ${existing} and ${source}.`);
    }
    used.set(name, source);
    return name;
  };
  const pascal = (name: string, source: string) => {
    const base = toPascalCase(name);
    if (base === '') {
      throw new PluginDefinitionError(`Cannot generate a TypeScript name for ${source}.`);
    }
    return base;
  };

  const parameters = reserve(`${plugin.id}Parameters`, 'plugin parameters');
  reserve('parsePluginParameters', 'plugin parameters');
  const commands = plugin.commands.map((command) => {
    const source = `command ${command.name}`;
    const base = pascal(command.name, source);
    return {
      type: reserve(`${plugin.id}${base}Arguments`, source),
      parser: reserve(`parse${base}Arguments`, source),
    };
  });
  const structNames = new Map(
    structs.map((definition) => {
      const source = `struct ${definition.name}`;
      const base = pascal(definition.name, source);
      const names = { type: reserve(`${plugin.id}${base}`, source), parser: reserve(`parse${base}Struct`, source) };
      return [definition, names] as const;
    }),
  );
  return { parameters, commands, structs: structNames };
}

export function buildParser(resolved: ResolvedPlugin, options: GenerateParserOptions = {}): string {
  const format = options.format ?? 'ts';
  if (format !== 'ts' && format !== 'js') throw new PluginDefinitionError(`Invalid parser format: ${String(format)}`);
  const ts = format === 'ts';
  const { plugin, structs } = resolved;
  const names = createNames(resolved);
  const helpers = new Set<HelperName>();
  const structNames = (definition: AnyStructDefinition) => names.structs.get(definition)!;

  const valueTypeName = (type: ValueType, array: boolean): string => {
    const name = scalarTypeName(type, (definition) => structNames(definition).type);
    return array ? `${name}[]` : name;
  };

  const scalarParser = (type: ValueType): string => {
    if (type.kind === 'struct') return structNames(type.struct).parser;
    const helper = helperParserName(type);
    helpers.add(helper);
    return helper;
  };

  const parserExpression = (field: FieldDefinition): string => {
    const parser = scalarParser(field.type);
    if (!field.array) return parser;
    helpers.add('rmParseArray');
    return `(raw, path) => rmParseArray(raw, path, ${parser})`;
  };

  const typeBlock = (name: string, fields: readonly FieldDefinition[]): string => {
    if (ts) {
      if (fields.length === 0) return `export type ${name} = Record<string, never>;`;
      const lines = fields.map((field) => `  ${propertyKey(field.name)}: ${valueTypeName(field.type, field.array)};`);
      return [`export interface ${name} {`, ...lines, '}'].join('\n');
    }
    if (fields.length === 0) return `/** @typedef {Record<string, never>} ${name} */`;
    if (fields.some((field) => !IDENTIFIER.test(field.name))) {
      // @property treats dots as nesting, so a type literal is needed to express quoted keys.
      const lines = fields.map(
        (field) => ` *   ${propertyKey(field.name)}: ${valueTypeName(field.type, field.array)},`,
      );
      return ['/**', ' * @typedef {{', ...lines, ` * }} ${name}`, ' */'].join('\n');
    }
    const lines = fields.map((field) => ` * @property {${valueTypeName(field.type, field.array)}} ${field.name}`);
    return ['/**', ` * @typedef {Object} ${name}`, ...lines, ' */'].join('\n');
  };

  const objectExpression = (
    fields: readonly FieldDefinition[],
    source: string,
    path: (name: string) => string,
  ): string => {
    if (fields.length === 0) return '{}';
    helpers.add('rmReadField');
    const entries = fields.map((field) => {
      const fallback = `() => (${defaultExpression(field.type, field.array, field.default)})`;
      const args = [source, literal(field.name), path(field.name), fallback, parserExpression(field)];
      return `    ${propertyKey(field.name)}: rmReadField(${args.join(', ')}),`;
    });
    return ['{', ...entries, '  }'].join('\n');
  };

  const functionBlock = (
    options: { exported: boolean; name: string; params: [string, string][]; returnType: string },
    body: string[],
  ): string => {
    const prefix = options.exported ? 'export ' : '';
    if (ts) {
      const params = options.params.map(([name, type]) => `${name}: ${type}`).join(', ');
      return [`${prefix}function ${options.name}(${params}): ${options.returnType} {`, ...body, '}'].join('\n');
    }
    return [
      '/**',
      ...options.params.map(([name, type]) => ` * @param {${type}} ${name}`),
      ` * @returns {${options.returnType}}`,
      ' */',
      `${prefix}function ${options.name}(${options.params.map(([name]) => name).join(', ')}) {`,
      ...body,
      '}',
    ].join('\n');
  };

  const exportedParser = (
    name: string,
    argName: string,
    returnType: string,
    fields: readonly FieldDefinition[],
    path: (name: string) => string,
  ) => {
    const param = fields.length === 0 ? `_${argName}` : argName;
    return functionBlock({ exported: true, name, params: [[param, SOURCE_TYPE]], returnType }, [
      `  return ${objectExpression(fields, argName, path)};`,
    ]);
  };

  const sections: string[] = ['// Generated by @rutan/rm-plugin-annotation. Do not edit this file directly.'];

  for (const definition of structs) sections.push(typeBlock(structNames(definition).type, definition.parameters));
  sections.push(typeBlock(names.parameters, plugin.parameters));
  plugin.commands.forEach((command, index) => sections.push(typeBlock(names.commands[index]!.type, command.arguments)));

  sections.push(
    exportedParser('parsePluginParameters', 'parameters', names.parameters, plugin.parameters, (name) => literal(name)),
  );
  plugin.commands.forEach((command, index) => {
    const { type, parser } = names.commands[index]!;
    sections.push(
      exportedParser(parser, 'args', type, command.arguments, (name) => literal(`${command.name}.${name}`)),
    );
  });

  for (const definition of structs) {
    const { type, parser } = structNames(definition);
    const fields = definition.parameters;
    helpers.add('rmParseObject');
    const body =
      fields.length === 0
        ? ['  rmParseObject(raw, path);', '  return {};']
        : [
            '  const source = rmParseObject(raw, path);',
            `  return ${objectExpression(fields, 'source', (name) => `path + ${literal(`.${name}`)}`)};`,
          ];
    sections.push(
      functionBlock(
        {
          exported: false,
          name: parser,
          params: [
            ['raw', 'string'],
            ['path', 'string'],
          ],
          returnType: type,
        },
        body,
      ),
    );
  }

  sections.push(...helperSources(helpers, format));
  return `${sections.join('\n\n')}\n`;
}

function scalarTypeName(type: ValueType, structType: (definition: AnyStructDefinition) => string): string {
  switch (type.kind) {
    case 'string':
    case 'multiline_string':
    case 'note':
    case 'select':
    case 'combo':
    case 'file':
      return 'string';
    case 'number':
    case 'database':
    case 'map':
    case 'switch':
    case 'variable':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'location':
      return LOCATION_TYPE;
    case 'struct':
      return structType(type.struct);
  }
}

function helperParserName(type: Exclude<ValueType, { kind: 'struct' }>): HelperName {
  switch (type.kind) {
    case 'string':
    case 'multiline_string':
    case 'select':
    case 'combo':
    case 'file':
      return 'rmParseString';
    case 'note':
      return 'rmParseNote';
    case 'number':
    case 'database':
    case 'map':
    case 'switch':
    case 'variable':
      return 'rmParseNumber';
    case 'boolean':
      return 'rmParseBoolean';
    case 'location':
      return 'rmParseLocation';
  }
}

/** Returns a source expression that creates a new copy of the default value on each evaluation. */
function defaultExpression(type: ValueType, array: boolean, value: unknown): string {
  if (array) {
    return `[${(value as readonly unknown[]).map((item) => defaultExpression(type, false, item)).join(', ')}]`;
  }
  switch (type.kind) {
    case 'string':
    case 'multiline_string':
    case 'note':
    case 'select':
    case 'combo':
    case 'file':
      return literal(value as string);
    case 'number':
    case 'database':
    case 'map':
    case 'switch':
    case 'variable':
    case 'boolean':
      return String(value);
    case 'location': {
      const { mapId, x, y } = value as Location;
      return `{ mapId: ${mapId}, x: ${x}, y: ${y} }`;
    }
    case 'struct': {
      const object = value as Record<string, unknown>;
      const entries = type.struct.parameters.map(
        (field) => `${propertyKey(field.name)}: ${defaultExpression(field.type, field.array, object[field.name])}`,
      );
      return entries.length === 0 ? '{}' : `{ ${entries.join(', ')} }`;
    }
  }
}
