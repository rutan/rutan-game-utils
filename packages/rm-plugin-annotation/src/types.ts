/** A string shared by all languages, or a map from language code to text. */
export type Localized = string | Readonly<Record<string, string>>;

export const PLUGIN_TARGETS = ['MV', 'MZ', 'U2U'] as const;
export type PluginTarget = (typeof PLUGIN_TARGETS)[number];

export type FieldRole = 'parameter' | 'argument';

export const DATABASE_TYPES = [
  'actor',
  'class',
  'skill',
  'item',
  'weapon',
  'armor',
  'enemy',
  'troop',
  'state',
  'animation',
  'tileset',
  'common_event',
] as const;
export type DatabaseType = (typeof DATABASE_TYPES)[number];

export interface SelectOption {
  readonly text: Localized;
  readonly value: string;
}

export interface Location {
  mapId: number;
  x: number;
  y: number;
}

export type ValueType =
  | { readonly kind: 'string' }
  | { readonly kind: 'multiline_string' }
  | { readonly kind: 'note' }
  | { readonly kind: 'number'; readonly min?: number; readonly max?: number; readonly decimals?: number }
  | { readonly kind: 'boolean'; readonly on?: Localized; readonly off?: Localized }
  | { readonly kind: 'select'; readonly options: readonly SelectOption[] }
  | { readonly kind: 'combo'; readonly options: readonly string[] }
  | { readonly kind: 'file'; readonly dir?: string; readonly require?: boolean }
  | { readonly kind: 'database'; readonly database: DatabaseType }
  | { readonly kind: 'map' }
  | { readonly kind: 'switch' }
  | { readonly kind: 'variable' }
  | { readonly kind: 'location' }
  | { readonly kind: 'struct'; readonly struct: AnyStructDefinition };

/** A plugin parameter, command argument, or struct field. `V` is the parsed value type. */
export interface FieldDefinition<R extends FieldRole = FieldRole, N extends string = string, V = unknown> {
  readonly role: R;
  readonly name: N;
  readonly text?: Localized;
  readonly description?: Localized;
  readonly parent?: string;
  readonly type: ValueType;
  readonly array: boolean;
  readonly default: V;
}

export type ParameterDefinition<N extends string = string, V = unknown> = FieldDefinition<'parameter', N, V>;
export type ArgumentDefinition<N extends string = string, V = unknown> = FieldDefinition<'argument', N, V>;

export interface StructDefinition<
  N extends string = string,
  P extends readonly ParameterDefinition[] = readonly ParameterDefinition[],
> {
  readonly kind: 'struct';
  readonly name: N;
  readonly parameters: P;
}

export type AnyStructDefinition = StructDefinition<string, readonly ParameterDefinition[]>;

type FieldsValue<P extends readonly ParameterDefinition[]> = {
  -readonly [F in P[number] as F['name']]: F['default'];
};

/** The value type of a struct, inferred from its field definitions. */
export type StructValue<S extends AnyStructDefinition> =
  S extends StructDefinition<string, infer P> ? FieldsValue<P> : never;

export interface CommandDefinition<N extends string = string> {
  readonly kind: 'command';
  readonly name: N;
  readonly text?: Localized;
  readonly description?: Localized;
  readonly arguments: readonly ArgumentDefinition[];
}

export interface NoteParamDefinition {
  /** Note tag name written as `@noteParam`. */
  readonly name: string;
  /** Asset directory such as `img/pictures/`. */
  readonly dir: string;
  /** Asset type written as `@noteType`. Defaults to `file`. */
  readonly type?: string;
  /** Database whose notes contain the tag, such as `actors` or `items`. */
  readonly data: string;
  /** Whether the referenced asset is required. Written as `@noteRequire 1`. */
  readonly require?: boolean;
}

export interface PluginDefinition {
  readonly kind: 'plugin';
  /** Fixed identifier used as the base of generated type names. */
  readonly id: string;
  readonly defaultLang: string;
  readonly target: readonly PluginTarget[];
  readonly name: Localized;
  readonly author?: Localized;
  readonly help?: Localized;
  readonly url?: string;
  readonly base?: readonly string[];
  readonly orderAfter?: readonly string[];
  readonly orderBefore?: readonly string[];
  readonly requiredAssets?: readonly string[];
  readonly noteParams?: readonly NoteParamDefinition[];
  readonly parameters: readonly ParameterDefinition[];
  readonly commands: readonly CommandDefinition[];
}
