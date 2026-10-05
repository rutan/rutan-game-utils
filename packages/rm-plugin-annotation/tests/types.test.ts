import { describe, expectTypeOf, it } from 'vitest';
import {
  defineBooleanParameter,
  defineCommand,
  defineLocationParameter,
  defineNumberArgument,
  defineNumberArrayParameter,
  defineNumberParameter,
  definePlugin,
  defineStringParameter,
  defineStruct,
  defineStructArrayArgument,
  defineStructArrayParameter,
  defineStructParameter,
  type StructValue,
} from '../src';
import { EnemySetting } from './fixtures/enemy';

// These checks run at type-check time (`pnpm lint`); the test bodies only keep Vitest aware of them.
describe('definition types', () => {
  it('infers struct values from field definitions', () => {
    expectTypeOf<StructValue<typeof EnemySetting>>().toEqualTypeOf<{ label: string; hp: number }>();

    const Wrapper = defineStruct({
      name: 'Wrapper',
      parameters: [
        defineStructParameter({ name: 'enemy', struct: EnemySetting, default: { label: '', hp: 1 } }),
        defineNumberArrayParameter({ name: 'values', default: [] }),
        defineLocationParameter({ name: 'at', default: { mapId: 1, x: 0, y: 0 } }),
        defineBooleanParameter({ name: 'flag', default: false }),
      ],
    });
    expectTypeOf<StructValue<typeof Wrapper>>().toEqualTypeOf<{
      enemy: { label: string; hp: number };
      values: number[];
      at: { mapId: number; x: number; y: number };
      flag: boolean;
    }>();
  });

  it('requires complete and correctly typed struct defaults', () => {
    defineStructParameter({ name: 'ok', struct: EnemySetting, default: { label: 'a', hp: 1 } });
    // @ts-expect-error missing field
    defineStructParameter({ name: 'missing', struct: EnemySetting, default: { label: 'a' } });
    // @ts-expect-error unknown field
    defineStructParameter({ name: 'extra', struct: EnemySetting, default: { label: 'a', hp: 1, mp: 0 } });
    // @ts-expect-error type mismatch
    defineStructParameter({ name: 'mismatch', struct: EnemySetting, default: { label: 'a', hp: '1' } });
    // @ts-expect-error incomplete element
    defineStructArrayArgument({ name: 'list', struct: EnemySetting, default: [{ hp: 1 }] });
    defineStructArrayArgument({ name: 'empty', struct: EnemySetting, default: [] });
  });

  it('checks scalar defaults', () => {
    // @ts-expect-error a number parameter needs a number
    defineNumberParameter({ name: 'n', default: '1' });
    // @ts-expect-error default is required
    defineStringParameter({ name: 's' });
  });

  it('separates parameters and arguments', () => {
    definePlugin({
      id: 'Test',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Test',
      // @ts-expect-error arguments cannot be plugin parameters
      parameters: [defineNumberArgument({ name: 'a', default: 0 })],
      commands: [
        defineCommand({
          name: 'run',
          // @ts-expect-error parameters cannot be command arguments
          arguments: [defineNumberParameter({ name: 'a', default: 0 })],
        }),
      ],
    });
    defineStruct({
      name: 'Bad',
      // @ts-expect-error struct fields are parameters
      parameters: [defineNumberArgument({ name: 'a', default: 0 })],
    });
    expectTypeOf(defineStructArrayParameter).toBeFunction();
  });
});
