import type { Location, ValueType } from './types';

/** Encodes a typed value into the string that RPG Maker stores for a parameter. */
export function encodeValue(type: ValueType, array: boolean, value: unknown): string {
  if (array) {
    return JSON.stringify((value as readonly unknown[]).map((item) => encodeValue(type, false, item)));
  }

  switch (type.kind) {
    case 'string':
    case 'multiline_string':
    case 'select':
    case 'combo':
    case 'file':
      return value as string;
    case 'note':
      return JSON.stringify(value);
    case 'number':
    case 'boolean':
    case 'database':
    case 'map':
    case 'switch':
    case 'variable':
      return String(value);
    case 'location': {
      const { mapId, x, y } = value as Location;
      return JSON.stringify({ mapId: String(mapId), x: String(x), y: String(y) });
    }
    case 'struct': {
      const object = value as Record<string, unknown>;
      return JSON.stringify(
        Object.fromEntries(
          type.struct.parameters.map((field) => [field.name, encodeValue(field.type, field.array, object[field.name])]),
        ),
      );
    }
  }
}
