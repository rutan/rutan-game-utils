import type {
  AnyStructDefinition,
  ArgumentDefinition,
  CommandDefinition,
  DatabaseType,
  FieldDefinition,
  FieldRole,
  Localized,
  Location,
  NoteParamDefinition,
  ParameterDefinition,
  PluginDefinition,
  PluginTarget,
  SelectOption,
  StructDefinition,
  StructValue,
  ValueType,
} from './types';

export interface FieldOptions<N extends string> {
  /** Fixed identifier written as `@param` or `@arg`. */
  name: N;
  /** Display name written as `@text`. */
  text?: Localized;
  /** Description written as `@desc`. */
  description?: Localized;
  /** Name of the parent parameter or argument, written as `@parent`. */
  parent?: string;
}

export interface NumberOptions {
  min?: number;
  max?: number;
  decimals?: number;
}

export interface BooleanOptions {
  /** Label for `true`, written as `@on`. */
  on?: Localized;
  /** Label for `false`, written as `@off`. */
  off?: Localized;
}

export interface SelectOptions {
  options: readonly SelectOption[];
}

export interface ComboOptions {
  /**
   * Suggestions written as `@option`. They are not translatable because the chosen text itself is stored.
   * Use a select field to translate labels while keeping fixed values.
   */
  options: readonly string[];
}

export interface FileOptions {
  /** Asset directory such as `img/pictures/`, written as `@dir`. */
  dir?: string;
  /** Marks the file as required so that unused asset removal keeps it. */
  require?: boolean;
}

export interface DatabaseOptions {
  database: DatabaseType;
}

export type DefineField<R extends FieldRole, Input, Value, Extra extends object = object> = <const N extends string>(
  options: FieldOptions<N> & Extra & { default: Input },
) => FieldDefinition<R, N, Value>;

function createField<R extends FieldRole>(
  role: R,
  array: boolean,
  type: ValueType,
  options: FieldOptions<string> & { default: unknown },
): FieldDefinition<R, string, unknown> {
  return {
    role,
    name: options.name,
    text: options.text,
    description: options.description,
    parent: options.parent,
    type,
    array,
    default: options.default,
  };
}

function fieldFactory<R extends FieldRole, Input, Value, Extra extends object>(
  role: R,
  array: boolean,
  toType: (options: Extra) => ValueType,
): DefineField<R, Input, Value, Extra> {
  return ((options: FieldOptions<string> & Extra & { default: Input }) =>
    createField(role, array, toType(options), options)) as DefineField<R, Input, Value, Extra>;
}

function fieldFactories<Value, Extra extends object = object>(toType: (options: Extra) => ValueType) {
  return {
    parameter: fieldFactory<'parameter', Value, Value, Extra>('parameter', false, toType),
    argument: fieldFactory<'argument', Value, Value, Extra>('argument', false, toType),
    arrayParameter: fieldFactory<'parameter', readonly Value[], Value[], Extra>('parameter', true, toType),
    arrayArgument: fieldFactory<'argument', readonly Value[], Value[], Extra>('argument', true, toType),
  };
}

const stringFields = fieldFactories<string>(() => ({ kind: 'string' }));
export const defineStringParameter = stringFields.parameter;
export const defineStringArgument = stringFields.argument;
export const defineStringArrayParameter = stringFields.arrayParameter;
export const defineStringArrayArgument = stringFields.arrayArgument;

const multilineStringFields = fieldFactories<string>(() => ({ kind: 'multiline_string' }));
export const defineMultilineStringParameter = multilineStringFields.parameter;
export const defineMultilineStringArgument = multilineStringFields.argument;
export const defineMultilineStringArrayParameter = multilineStringFields.arrayParameter;
export const defineMultilineStringArrayArgument = multilineStringFields.arrayArgument;

const noteFields = fieldFactories<string>(() => ({ kind: 'note' }));
export const defineNoteParameter = noteFields.parameter;
export const defineNoteArgument = noteFields.argument;
export const defineNoteArrayParameter = noteFields.arrayParameter;
export const defineNoteArrayArgument = noteFields.arrayArgument;

const numberFields = fieldFactories<number, NumberOptions>(({ min, max, decimals }) => ({
  kind: 'number',
  min,
  max,
  decimals,
}));
export const defineNumberParameter = numberFields.parameter;
export const defineNumberArgument = numberFields.argument;
export const defineNumberArrayParameter = numberFields.arrayParameter;
export const defineNumberArrayArgument = numberFields.arrayArgument;

const booleanFields = fieldFactories<boolean, BooleanOptions>(({ on, off }) => ({ kind: 'boolean', on, off }));
export const defineBooleanParameter = booleanFields.parameter;
export const defineBooleanArgument = booleanFields.argument;
export const defineBooleanArrayParameter = booleanFields.arrayParameter;
export const defineBooleanArrayArgument = booleanFields.arrayArgument;

const selectFields = fieldFactories<string, SelectOptions>(({ options }) => ({ kind: 'select', options }));
export const defineSelectParameter = selectFields.parameter;
export const defineSelectArgument = selectFields.argument;
export const defineSelectArrayParameter = selectFields.arrayParameter;
export const defineSelectArrayArgument = selectFields.arrayArgument;

const comboFields = fieldFactories<string, ComboOptions>(({ options }) => ({ kind: 'combo', options }));
export const defineComboParameter = comboFields.parameter;
export const defineComboArgument = comboFields.argument;
export const defineComboArrayParameter = comboFields.arrayParameter;
export const defineComboArrayArgument = comboFields.arrayArgument;

const fileFields = fieldFactories<string, FileOptions>(({ dir, require }) => ({ kind: 'file', dir, require }));
export const defineFileParameter = fileFields.parameter;
export const defineFileArgument = fileFields.argument;
export const defineFileArrayParameter = fileFields.arrayParameter;
export const defineFileArrayArgument = fileFields.arrayArgument;

const databaseFields = fieldFactories<number, DatabaseOptions>(({ database }) => ({ kind: 'database', database }));
export const defineDatabaseParameter = databaseFields.parameter;
export const defineDatabaseArgument = databaseFields.argument;
export const defineDatabaseArrayParameter = databaseFields.arrayParameter;
export const defineDatabaseArrayArgument = databaseFields.arrayArgument;

const mapFields = fieldFactories<number>(() => ({ kind: 'map' }));
export const defineMapParameter = mapFields.parameter;
export const defineMapArgument = mapFields.argument;
export const defineMapArrayParameter = mapFields.arrayParameter;
export const defineMapArrayArgument = mapFields.arrayArgument;

const switchFields = fieldFactories<number>(() => ({ kind: 'switch' }));
export const defineSwitchParameter = switchFields.parameter;
export const defineSwitchArgument = switchFields.argument;
export const defineSwitchArrayParameter = switchFields.arrayParameter;
export const defineSwitchArrayArgument = switchFields.arrayArgument;

const variableFields = fieldFactories<number>(() => ({ kind: 'variable' }));
export const defineVariableParameter = variableFields.parameter;
export const defineVariableArgument = variableFields.argument;
export const defineVariableArrayParameter = variableFields.arrayParameter;
export const defineVariableArrayArgument = variableFields.arrayArgument;

const locationFields = fieldFactories<Location>(() => ({ kind: 'location' }));
export const defineLocationParameter = locationFields.parameter;
export const defineLocationArgument = locationFields.argument;
export const defineLocationArrayParameter = locationFields.arrayParameter;
export const defineLocationArrayArgument = locationFields.arrayArgument;

export interface StructFieldOptions<N extends string, S extends AnyStructDefinition> extends FieldOptions<N> {
  struct: S;
}

export function defineStruct<const N extends string, const P extends readonly ParameterDefinition[]>(options: {
  name: N;
  parameters: P;
}): StructDefinition<N, P> {
  return { kind: 'struct', name: options.name, parameters: options.parameters };
}

export function defineStructParameter<const N extends string, S extends AnyStructDefinition>(
  options: StructFieldOptions<N, S> & { default: NoInfer<StructValue<S>> },
): ParameterDefinition<N, StructValue<S>> {
  return createField('parameter', false, { kind: 'struct', struct: options.struct }, options) as ParameterDefinition<
    N,
    StructValue<S>
  >;
}

export function defineStructArgument<const N extends string, S extends AnyStructDefinition>(
  options: StructFieldOptions<N, S> & { default: NoInfer<StructValue<S>> },
): ArgumentDefinition<N, StructValue<S>> {
  return createField('argument', false, { kind: 'struct', struct: options.struct }, options) as ArgumentDefinition<
    N,
    StructValue<S>
  >;
}

export function defineStructArrayParameter<const N extends string, S extends AnyStructDefinition>(
  options: StructFieldOptions<N, S> & { default: NoInfer<readonly StructValue<S>[]> },
): ParameterDefinition<N, StructValue<S>[]> {
  return createField('parameter', true, { kind: 'struct', struct: options.struct }, options) as ParameterDefinition<
    N,
    StructValue<S>[]
  >;
}

export function defineStructArrayArgument<const N extends string, S extends AnyStructDefinition>(
  options: StructFieldOptions<N, S> & { default: NoInfer<readonly StructValue<S>[]> },
): ArgumentDefinition<N, StructValue<S>[]> {
  return createField('argument', true, { kind: 'struct', struct: options.struct }, options) as ArgumentDefinition<
    N,
    StructValue<S>[]
  >;
}

export interface CommandOptions<N extends string> {
  /** Fixed identifier written as `@command`. */
  name: N;
  text?: Localized;
  description?: Localized;
  arguments?: readonly ArgumentDefinition[];
}

export function defineCommand<const N extends string>(options: CommandOptions<N>): CommandDefinition<N> {
  return {
    kind: 'command',
    name: options.name,
    text: options.text,
    description: options.description,
    arguments: options.arguments ?? [],
  };
}

export interface PluginOptions {
  /** Fixed identifier used as the base of generated type names. */
  id: string;
  /** Language of the comment without a language suffix, and the fallback for missing translations. */
  defaultLang: string;
  /**
   * Supported editors. In the `js` annotation format, the included `MV` / `MZ` are written as `@target` (e.g. `@target MV MZ`).
   * `U2U` enables the `luau` annotation format, which writes `@target U2U`.
   */
  target: readonly PluginTarget[];
  /** Display name written as `@plugindesc`. */
  name: Localized;
  author?: Localized;
  help?: Localized;
  url?: string;
  /** Plugins required by this plugin, written as `@base` (MZ). */
  base?: readonly string[];
  /** Plugins that must be loaded before this plugin, written as `@orderAfter` (MZ). */
  orderAfter?: readonly string[];
  /** Plugins that must be loaded after this plugin, written as `@orderBefore` (MZ). */
  orderBefore?: readonly string[];
  /** Assets kept by unused asset removal, written as `@requiredAssets`. */
  requiredAssets?: readonly string[];
  /** Assets referenced from database notes, written as `@noteParam`. */
  noteParams?: readonly NoteParamDefinition[];
  parameters?: readonly ParameterDefinition[];
  commands?: readonly CommandDefinition[];
}

export function definePlugin(options: PluginOptions): PluginDefinition {
  return {
    kind: 'plugin',
    ...options,
    parameters: options.parameters ?? [],
    commands: options.commands ?? [],
  };
}
