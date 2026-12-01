import {
  type AnyStructDefinition,
  type CommandDefinition,
  DATABASE_TYPES,
  type FieldDefinition,
  type FieldRole,
  type Localized,
  PLUGIN_TARGETS,
  type PluginDefinition,
  type ValueType,
} from './types';

export class PluginDefinitionError extends Error {
  override name = 'PluginDefinitionError';
}

export interface ResolvedPlugin {
  readonly plugin: PluginDefinition;
  /** Languages to output. The default language comes first. */
  readonly languages: readonly string[];
  /** Referenced structs, each listed once in the order they were found. */
  readonly structs: readonly AnyStructDefinition[];
}

export const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const LANGUAGE = /^[A-Za-z0-9_-]+$/;
const TARGETS = new Set<string>(PLUGIN_TARGETS);
const DATABASES = new Set<string>(DATABASE_TYPES);

function fail(message: string): never {
  throw new PluginDefinitionError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates a plugin definition and collects the languages and structs it uses. */
export function resolvePlugin(plugin: PluginDefinition): ResolvedPlugin {
  if (!isRecord(plugin) || plugin.kind !== 'plugin') {
    fail('The plugin definition must be created with definePlugin().');
  }

  if (typeof plugin.id !== 'string' || !IDENTIFIER.test(plugin.id)) {
    fail(`Plugin id must be a valid identifier: ${String(plugin.id)}`);
  }
  if (typeof plugin.defaultLang !== 'string' || !LANGUAGE.test(plugin.defaultLang)) {
    fail(`Invalid defaultLang: ${String(plugin.defaultLang)}`);
  }
  if (
    !Array.isArray(plugin.target) ||
    plugin.target.length === 0 ||
    plugin.target.some((target) => !TARGETS.has(target))
  ) {
    fail('target must be a non-empty array of "MV", "MZ" or "U2U".');
  }

  const languages = new Set<string>([plugin.defaultLang]);
  const structs = new Map<string, AnyStructDefinition>();
  const resolving = new Set<AnyStructDefinition>();
  const resolved = new Set<AnyStructDefinition>();

  const localized = (value: Localized | undefined, path: string, options: { required?: boolean } = {}) => {
    if (value === undefined) {
      if (options.required) fail(`${path} is required.`);
      return;
    }
    if (typeof value === 'string') return;
    if (!isRecord(value)) fail(`${path} must be a string or an object of translations.`);
    for (const [lang, text] of Object.entries(value)) {
      if (!LANGUAGE.test(lang)) fail(`Invalid language code in ${path}: ${lang}`);
      if (typeof text !== 'string') fail(`${path}.${lang} must be a string.`);
    }
    if (!(plugin.defaultLang in value)) {
      fail(`${path} must include the default language "${plugin.defaultLang}".`);
    }
    for (const lang of Object.keys(value)) languages.add(lang);
  };

  const optionalString = (value: unknown, path: string) => {
    if (value !== undefined && typeof value !== 'string') fail(`${path} must be a string.`);
  };

  const stringList = (value: unknown, path: string) => {
    if (value === undefined) return;
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || item === '')) {
      fail(`${path} must be an array of non-empty strings.`);
    }
  };

  const valueType = (type: ValueType, path: string) => {
    if (!isRecord(type)) fail(`${path} has an invalid type.`);
    switch (type.kind) {
      case 'string':
      case 'multiline_string':
      case 'note':
      case 'map':
      case 'switch':
      case 'variable':
      case 'location':
        return;
      case 'number':
        for (const key of ['min', 'max', 'decimals'] as const) {
          const value = type[key];
          if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value))) {
            fail(`${path}.${key} must be a finite number.`);
          }
        }
        if (type.decimals !== undefined && (!Number.isInteger(type.decimals) || type.decimals < 0)) {
          fail(`${path}.decimals must be a non-negative integer.`);
        }
        return;
      case 'boolean':
        localized(type.on, `${path}.on`);
        localized(type.off, `${path}.off`);
        return;
      case 'select':
        if (!Array.isArray(type.options)) fail(`${path}.options must be an array.`);
        type.options.forEach((option, index) => {
          if (!isRecord(option)) fail(`${path}.options[${index}] must be an object.`);
          localized(option.text as Localized | undefined, `${path}.options[${index}].text`, { required: true });
          if (typeof option.value !== 'string') fail(`${path}.options[${index}].value must be a string.`);
        });
        return;
      case 'combo':
        if (!Array.isArray(type.options)) fail(`${path}.options must be an array.`);
        type.options.forEach((option, index) => {
          if (typeof option !== 'string') fail(`${path}.options[${index}] must be a string.`);
        });
        return;
      case 'file':
        optionalString(type.dir, `${path}.dir`);
        if (type.require !== undefined && typeof type.require !== 'boolean') {
          fail(`${path}.require must be a boolean.`);
        }
        return;
      case 'database':
        if (!DATABASES.has(type.database)) fail(`${path} has an invalid database: ${String(type.database)}`);
        return;
      case 'struct':
        struct(type.struct, path);
        return;
      default:
        fail(`${path} has an unknown type: ${String((type as { kind: unknown }).kind)}`);
    }
  };

  const fields = (list: readonly FieldDefinition[], role: FieldRole, path: string) => {
    if (!Array.isArray(list)) fail(`${path} must be an array.`);
    const names = new Set<string>();
    for (const field of list) {
      if (!isRecord(field) || field.role !== role) {
        const expected = role === 'parameter' ? 'a parameter (define*Parameter)' : 'an argument (define*Argument)';
        fail(`Each item of ${path} must be ${expected}.`);
      }
      if (typeof field.name !== 'string' || field.name === '' || /\s/.test(field.name)) {
        fail(`Invalid name in ${path}: ${JSON.stringify(field.name)}`);
      }
      if (field.name === '__proto__') fail(`${path} cannot use the name __proto__.`);
      // The JavaScript parser writes field names into JSDoc comments, which "*/" would close early.
      if (field.name.includes('*/')) fail(`Name in ${path} cannot contain "*/": ${JSON.stringify(field.name)}`);
      if (names.has(field.name)) fail(`Duplicate name in ${path}: ${field.name}`);
      names.add(field.name);
    }
    for (const field of list) {
      const fieldPath = `${path}.${field.name}`;
      localized(field.text, `${fieldPath}.text`);
      localized(field.description, `${fieldPath}.description`);
      if (field.parent !== undefined && !names.has(field.parent)) {
        fail(`${fieldPath}.parent must be the name of an item in ${path}: ${field.parent}`);
      }
      valueType(field.type, fieldPath);
      validateDefault(field.type, field.array, field.default, `${fieldPath}.default`);
    }
    parentCycles(list, path);
  };

  const struct = (definition: AnyStructDefinition, path: string) => {
    if (!isRecord(definition) || definition.kind !== 'struct') {
      fail(`${path}.struct must be created with defineStruct().`);
    }
    if (typeof definition.name !== 'string' || !IDENTIFIER.test(definition.name)) {
      fail(`Struct name must be a valid identifier: ${String(definition.name)}`);
    }
    const existing = structs.get(definition.name);
    if (existing && existing !== definition) {
      fail(`Different structs have the same name: ${definition.name}`);
    }
    if (resolving.has(definition)) fail(`Circular struct reference: ${definition.name}`);
    if (resolved.has(definition)) return;

    structs.set(definition.name, definition);
    resolving.add(definition);
    fields(definition.parameters, 'parameter', `struct ${definition.name}`);
    resolving.delete(definition);
    resolved.add(definition);
  };

  localized(plugin.name, 'name', { required: true });
  localized(plugin.author, 'author');
  localized(plugin.help, 'help');
  optionalString(plugin.url, 'url');
  stringList(plugin.base, 'base');
  stringList(plugin.orderAfter, 'orderAfter');
  stringList(plugin.orderBefore, 'orderBefore');
  stringList(plugin.requiredAssets, 'requiredAssets');
  if (plugin.noteParams !== undefined) {
    if (!Array.isArray(plugin.noteParams)) fail('noteParams must be an array.');
    plugin.noteParams.forEach((note, index) => {
      const path = `noteParams[${index}]`;
      if (!isRecord(note)) fail(`${path} must be an object.`);
      for (const key of ['name', 'dir', 'data'] as const) {
        if (typeof note[key] !== 'string' || note[key] === '') fail(`${path}.${key} must be a non-empty string.`);
      }
      optionalString(note.type, `${path}.type`);
    });
  }

  fields(plugin.parameters, 'parameter', 'parameters');

  if (!Array.isArray(plugin.commands)) fail('commands must be an array.');
  const commandNames = new Set<string>();
  for (const command of plugin.commands as readonly CommandDefinition[]) {
    if (!isRecord(command) || command.kind !== 'command') fail('Each command must be created with defineCommand().');
    if (typeof command.name !== 'string' || command.name === '' || /\s/.test(command.name)) {
      fail(`Invalid command name: ${JSON.stringify(command.name)}`);
    }
    if (commandNames.has(command.name)) fail(`Duplicate command name: ${command.name}`);
    commandNames.add(command.name);
    localized(command.text, `commands.${command.name}.text`);
    localized(command.description, `commands.${command.name}.description`);
    fields(command.arguments, 'argument', `commands.${command.name}`);
  }

  return { plugin, languages: [...languages], structs: [...structs.values()] };
}

/** Rejects parent links that loop, which would leave the fields unreachable from the top level. */
function parentCycles(list: readonly FieldDefinition[], path: string): void {
  const parents = new Map(list.map((field) => [field.name, field.parent]));
  for (const field of list) {
    const visited = new Set<string>();
    for (let name: string | undefined = field.name; name !== undefined; name = parents.get(name)) {
      if (visited.has(name)) fail(`Circular parent reference in ${path}: ${[...visited, name].join(' -> ')}`);
      visited.add(name);
    }
  }
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function validateDefault(type: ValueType, array: boolean, value: unknown, path: string): void {
  if (array) {
    if (!Array.isArray(value)) fail(`${path} must be an array.`);
    value.forEach((item, index) => validateDefault(type, false, item, `${path}[${index}]`));
    return;
  }

  switch (type.kind) {
    case 'string':
    case 'multiline_string':
    case 'note':
    case 'select':
    case 'combo':
    case 'file':
      if (typeof value !== 'string') fail(`${path} must be a string.`);
      return;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} must be a finite number.`);
      return;
    case 'boolean':
      if (typeof value !== 'boolean') fail(`${path} must be a boolean.`);
      return;
    case 'database':
    case 'map':
    case 'switch':
    case 'variable':
      if (!isInteger(value)) fail(`${path} must be an integer ID.`);
      return;
    case 'location': {
      if (!isRecord(value)) fail(`${path} must be an object with mapId, x and y.`);
      const keys = Object.keys(value);
      if (
        keys.length !== 3 ||
        !keys.every((key) => key === 'mapId' || key === 'x' || key === 'y') ||
        !isInteger(value.mapId) ||
        !isInteger(value.x) ||
        !isInteger(value.y)
      ) {
        fail(`${path} must be an object with integer mapId, x and y.`);
      }
      return;
    }
    case 'struct': {
      if (!isRecord(value)) fail(`${path} must be an object.`);
      const fields = type.struct.parameters;
      const names = new Set(fields.map((field) => field.name));
      for (const key of Object.keys(value)) {
        if (!names.has(key)) fail(`${path} has an unknown field: ${key}`);
      }
      for (const field of fields) {
        if (!Object.hasOwn(value, field.name)) fail(`${path} is missing the field: ${field.name}`);
        validateDefault(field.type, field.array, value[field.name], `${path}.${field.name}`);
      }
      return;
    }
  }
}
