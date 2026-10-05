import { encodeValue } from './encode';
import { resolveText } from './localize';
import { PluginDefinitionError, type ResolvedPlugin, resolvePlugin } from './resolve';
import type { FieldDefinition, Localized, PluginDefinition, PluginTarget, ValueType } from './types';

type Group = string[];

/**
 * Annotation output format.
 * - `js`: JavaScript block comments (`/*: ... *\/`) for RPG Maker MV / MZ.
 * - `luau`: Luau long comments (`--[[: ... ]]`) for RPG Maker U2U.
 */
export type AnnotationFormat = 'js' | 'luau';

export interface GenerateAnnotationOptions {
  /** Defaults to `js`. */
  format?: AnnotationFormat;
}

interface CommentDialect {
  readonly open: (header: string) => string;
  readonly close: string;
  /** A sequence that would terminate the comment early. */
  readonly terminator: string;
  /** Targets written as `@target`, in this order. The definition must include at least one of them. */
  readonly targets: readonly PluginTarget[];
}

const dialects: Record<AnnotationFormat, CommentDialect> = {
  js: {
    open: (header) => `/*${header}`,
    close: ' */',
    terminator: '*/',
    targets: ['MV', 'MZ'],
  },
  luau: {
    open: (header) => `--[[${header}`,
    close: ']]',
    terminator: ']]',
    targets: ['U2U'],
  },
};

/** Generates the plugin annotation comments for every language used in the definition. */
export function generateAnnotation(plugin: PluginDefinition, options: GenerateAnnotationOptions = {}): string {
  return buildAnnotation(resolvePlugin(plugin), options);
}

export function buildAnnotation(
  { plugin, languages, structs }: ResolvedPlugin,
  { format = 'js' }: GenerateAnnotationOptions = {},
): string {
  const dialect = dialects[format];
  if (dialect === undefined) throw new PluginDefinitionError(`Invalid annotation format: ${String(format)}`);
  const targets = dialect.targets.filter((target) => plugin.target.includes(target));
  if (targets.length === 0) {
    const required = dialect.targets.map((target) => `"${target}"`).join(' or ');
    throw new PluginDefinitionError(`The ${format} annotation format requires ${required} in target.`);
  }

  const blocks: string[] = [];
  for (const lang of languages) {
    const suffix = lang === plugin.defaultLang ? '' : lang;
    const text = (value: Localized) => resolveText(value, lang, plugin.defaultLang);

    blocks.push(comment(dialect, `:${suffix}`, pluginGroups(plugin, targets.join(' '), text)));
    for (const struct of structs) {
      blocks.push(
        comment(
          dialect,
          `~struct~${struct.name}:${suffix}`,
          struct.parameters.map((field) => fieldGroup('param', field, text)),
        ),
      );
    }
  }
  return `${blocks.join('\n\n')}\n`;
}

function pluginGroups(plugin: PluginDefinition, target: string, text: (value: Localized) => string): Group[] {
  const header: Group = [tag('target', target), tag('plugindesc', text(plugin.name))];
  if (plugin.author !== undefined) header.push(tag('author', text(plugin.author)));
  if (plugin.url !== undefined) header.push(tag('url', plugin.url));
  for (const name of plugin.base ?? []) header.push(tag('base', name));
  for (const name of plugin.orderAfter ?? []) header.push(tag('orderAfter', name));
  for (const name of plugin.orderBefore ?? []) header.push(tag('orderBefore', name));
  for (const path of plugin.requiredAssets ?? []) header.push(tag('requiredAssets', path));

  const groups: Group[] = [header];
  for (const note of plugin.noteParams ?? []) {
    const group = [
      tag('noteParam', note.name),
      tag('noteDir', note.dir),
      tag('noteType', note.type ?? 'file'),
      tag('noteData', note.data),
    ];
    if (note.require) group.push(tag('noteRequire', '1'));
    groups.push(group);
  }

  for (const field of plugin.parameters) groups.push(fieldGroup('param', field, text));

  for (const command of plugin.commands) {
    const group = [tag('command', command.name)];
    if (command.text !== undefined) group.push(tag('text', text(command.text)));
    if (command.description !== undefined) group.push(...multilineTag('desc', text(command.description)));
    groups.push(group);
    for (const field of command.arguments) groups.push(fieldGroup('arg', field, text));
  }

  if (plugin.help !== undefined) groups.push(multilineTag('help', text(plugin.help), true));
  return groups;
}

function fieldGroup(name: 'param' | 'arg', field: FieldDefinition, text: (value: Localized) => string): Group {
  const { type } = field;
  const group = [tag(name, field.name)];
  if (field.parent !== undefined) group.push(tag('parent', field.parent));
  if (field.text !== undefined) group.push(tag('text', text(field.text)));
  if (field.description !== undefined) group.push(...multilineTag('desc', text(field.description)));
  group.push(tag('type', `${typeName(type)}${field.array ? '[]' : ''}`));

  switch (type.kind) {
    case 'number':
      if (type.min !== undefined) group.push(tag('min', String(type.min)));
      if (type.max !== undefined) group.push(tag('max', String(type.max)));
      if (type.decimals !== undefined) group.push(tag('decimals', String(type.decimals)));
      break;
    case 'boolean':
      if (type.on !== undefined) group.push(tag('on', text(type.on)));
      if (type.off !== undefined) group.push(tag('off', text(type.off)));
      break;
    case 'select':
      for (const option of type.options) group.push(tag('option', text(option.text)), tag('value', option.value));
      break;
    case 'combo':
      for (const option of type.options) group.push(tag('option', option));
      break;
    case 'file':
      if (type.dir !== undefined) group.push(tag('dir', type.dir));
      if (type.require) group.push(tag('require', '1'));
      break;
    default:
      break;
  }

  group.push(tag('default', encodeValue(type, field.array, field.default)));
  return group;
}

function typeName(type: ValueType): string {
  switch (type.kind) {
    case 'database':
      return type.database;
    case 'struct':
      return `struct<${type.struct.name}>`;
    default:
      return type.kind;
  }
}

function tag(name: string, value: string): string {
  if (value !== value.trim()) {
    throw new PluginDefinitionError(
      `The value of @${name} cannot start or end with whitespace: ${JSON.stringify(value)}`,
    );
  }
  return taggedLine(name, value);
}

function taggedLine(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PluginDefinitionError(`The value of @${name} cannot contain a line break: ${JSON.stringify(value)}`);
  }
  return value === '' ? `@${name}` : `@${name} ${value}`;
}

function multilineTag(name: string, value: string, ownLine = false): string[] {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  for (const line of lines) {
    if (line.trimStart().startsWith('@')) {
      throw new PluginDefinitionError(`A line of @${name} cannot start with "@": ${JSON.stringify(line)}`);
    }
  }
  if (ownLine) return [`@${name}`, ...lines];
  // Whitespace around the lines of free text only affects formatting, so it is not rejected.
  const [first = '', ...rest] = lines;
  return [taggedLine(name, first.trim()), ...rest];
}

function comment(dialect: CommentDialect, header: string, groups: Group[]): string {
  const lines = [dialect.open(header)];
  groups.forEach((group, index) => {
    if (index > 0) lines.push(' *');
    for (const line of group) {
      if (line.includes(dialect.terminator)) {
        throw new PluginDefinitionError(
          `Annotation text cannot contain "${dialect.terminator}": ${JSON.stringify(line)}`,
        );
      }
      const trimmed = line.trimEnd();
      lines.push(trimmed === '' ? ' *' : ` * ${trimmed}`);
    }
  });
  lines.push(dialect.close);
  return lines.join('\n');
}
