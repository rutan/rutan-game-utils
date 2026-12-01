import { describe, expect, it } from 'vitest';
import {
  defineComboParameter,
  defineCommand,
  defineNumberArgument,
  defineNumberParameter,
  definePlugin,
  defineStringParameter,
  defineStruct,
  defineStructArrayParameter,
  defineStructParameter,
  type ParameterDefinition,
  PluginDefinitionError,
  type PluginOptions,
} from '../src';
import { resolvePlugin } from '../src/resolve';
import allTypes, { Reward, Stage } from './fixtures/all-types';

function plugin(options: Partial<PluginOptions>) {
  return definePlugin({ id: 'Test', defaultLang: 'en', target: ['MZ'], name: 'Test', ...options });
}

function expectError(options: Partial<PluginOptions>, message: string) {
  expect(() => resolvePlugin(plugin(options))).toThrow(PluginDefinitionError);
  expect(() => resolvePlugin(plugin(options))).toThrow(message);
}

const Point = defineStruct({
  name: 'Point',
  parameters: [defineNumberParameter({ name: 'x', default: 0 }), defineNumberParameter({ name: 'y', default: 0 })],
});

describe('resolvePlugin', () => {
  it('collects languages and directly or indirectly referenced structs', () => {
    const resolved = resolvePlugin(allTypes);
    expect(resolved.languages).toEqual(['en', 'ja']);
    expect(resolved.structs).toEqual([Stage, Reward]);
  });

  it('rejects an object that was not created with definePlugin', () => {
    expect(() => resolvePlugin({} as never)).toThrow('definePlugin()');
  });

  it('rejects translations without the default language', () => {
    expectError({ name: { ja: 'テスト' } }, 'name must include the default language "en"');
  });

  it('rejects invalid identifiers', () => {
    expectError({ id: 'my plugin' }, 'Plugin id must be a valid identifier');
    expectError({ target: [] }, 'target must be');
    expectError({ target: ['VX'] as never }, 'target must be a non-empty array of "MV", "MZ" or "U2U".');
  });

  it('rejects duplicate names and unknown parents', () => {
    expectError(
      {
        parameters: [
          defineStringParameter({ name: 'a', default: '' }),
          defineStringParameter({ name: 'a', default: '' }),
        ],
      },
      'Duplicate name in parameters: a',
    );
    expectError(
      { parameters: [defineStringParameter({ name: 'a', parent: 'missing', default: '' })] },
      'parameters.a.parent',
    );
    expectError({ commands: [defineCommand({ name: 'run' }), defineCommand({ name: 'run' })] }, 'Duplicate command');
  });

  it('rejects names that would close a JSDoc comment', () => {
    expectError(
      { parameters: [defineStringParameter({ name: 'a*/b', default: '' })] },
      'Name in parameters cannot contain "*/": "a*/b"',
    );
    expectError(
      { commands: [defineCommand({ name: 'run', arguments: [defineNumberArgument({ name: 'a*/b', default: 0 })] })] },
      'Name in commands.run cannot contain "*/"',
    );
  });

  it('rejects circular parent references', () => {
    expectError(
      {
        parameters: [
          defineStringParameter({ name: 'a', parent: 'b', default: '' }),
          defineStringParameter({ name: 'b', parent: 'a', default: '' }),
          defineStringParameter({ name: 'c', default: '' }),
        ],
      },
      'Circular parent reference in parameters: a -> b -> a',
    );
    expect(() =>
      resolvePlugin(
        plugin({
          parameters: [
            defineStringParameter({ name: 'a', default: '' }),
            defineStringParameter({ name: 'b', parent: 'a', default: '' }),
            defineStringParameter({ name: 'c', parent: 'b', default: '' }),
          ],
        }),
      ),
    ).not.toThrow();
  });

  it('rejects the name __proto__', () => {
    expectError(
      { parameters: [defineStringParameter({ name: '__proto__', default: '' })] },
      'parameters cannot use the name __proto__',
    );
  });

  it('requires struct defaults to have prototype-named fields as own properties', () => {
    const Named = defineStruct({
      name: 'Named',
      parameters: [defineStringParameter({ name: 'constructor', default: '' })],
    });
    expectError(
      { parameters: [defineStructParameter({ name: 's', struct: Named, default: {} as never })] },
      'is missing the field: constructor',
    );
  });

  it('rejects arguments used as parameters', () => {
    expectError({ parameters: [defineNumberArgument({ name: 'a', default: 0 }) as never] }, 'must be a parameter');
  });

  it('rejects different structs with the same name even if their contents are equal', () => {
    const copy = defineStruct({ name: 'Point', parameters: Point.parameters });
    expectError(
      {
        parameters: [
          defineStructParameter({ name: 'a', struct: Point, default: { x: 0, y: 0 } }),
          defineStructParameter({ name: 'b', struct: copy, default: { x: 0, y: 0 } }),
        ],
      },
      'Different structs have the same name: Point',
    );
  });

  it('rejects circular struct references', () => {
    const fields: ParameterDefinition[] = [];
    const Node = defineStruct({ name: 'Node', parameters: fields });
    fields.push(defineStructArrayParameter({ name: 'children', struct: Node, default: [] }));
    expectError(
      { parameters: [defineStructParameter({ name: 'root', struct: Node, default: { children: [] } as never })] },
      'Circular struct reference: Node',
    );
  });

  it.each([
    ['a missing field', { x: 0 }, 'parameters.point.default is missing the field: y'],
    ['an unknown field', { x: 0, y: 0, z: 0 }, 'parameters.point.default has an unknown field: z'],
    ['a type mismatch', { x: 0, y: '1' }, 'parameters.point.default.y must be a finite number'],
  ])('validates struct defaults written in JavaScript: %s', (_, value, message) => {
    expectError(
      { parameters: [defineStructParameter({ name: 'point', struct: Point, default: value as never })] },
      message,
    );
  });

  it('validates nested defaults in struct arrays', () => {
    expectError(
      {
        parameters: [
          defineStructArrayParameter({ name: 'points', struct: Point, default: [{ x: 0, y: 0 }, {}] as never }),
        ],
      },
      'parameters.points.default[1] is missing the field: x',
    );
  });

  it('validates scalar defaults', () => {
    expectError({ parameters: [defineNumberParameter({ name: 'n', default: Number.NaN })] }, 'must be a finite number');
    expectError({ parameters: [defineStringParameter({ name: 's', default: 1 as never })] }, 'must be a string');
  });

  it('rejects translated combo options', () => {
    const options = [{ en: 'Serif', ja: '明朝' }] as never;
    expectError(
      { parameters: [defineComboParameter({ name: 'font', options, default: 'Serif' })] },
      'parameters.font.options[0] must be a string.',
    );
  });
});
