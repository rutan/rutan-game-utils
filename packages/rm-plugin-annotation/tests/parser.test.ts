import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  defineCommand,
  definePlugin,
  defineStringParameter,
  defineStruct,
  defineStructParameter,
  generateParser,
  type ParserFormat,
  PluginDefinitionError,
} from '../src';
import allTypes from './fixtures/all-types';
import battle from './fixtures/battle';
import enemy from './fixtures/enemy';
import { createTempDir, importParser, run, tscPath } from './helpers';

const Hit = defineStruct({
  name: 'Hit',
  parameters: [
    defineStringParameter({ name: 'hit.rate', default: 'x' }),
    defineStringParameter({ name: 'constructor', default: 'c' }),
  ],
});

// Field names that are not identifiers or that shadow Object.prototype members.
const unusualNames = definePlugin({
  id: 'Unusual',
  defaultLang: 'en',
  target: ['MZ'],
  name: 'Unusual',
  parameters: [
    defineStringParameter({ name: 'hit.rate', default: 'r' }),
    defineStringParameter({ name: 'constructor', default: 'c' }),
    defineStringParameter({ name: 'toString', default: 't' }),
    defineStructParameter({ name: 'hit', struct: Hit, default: { 'hit.rate': 'y', constructor: 'd' } }),
  ],
});

describe('generateParser', () => {
  it('generates types for structs, parameters, and command arguments', () => {
    const output = generateParser(enemy);
    expect(output).toContain('export interface EnemyPluginEnemySetting {\n  label: string;\n  hp: number;\n}');
    expect(output).toContain(
      'export interface EnemyPluginParameters {\n  boss: EnemyPluginEnemySetting;\n  enemies: EnemyPluginEnemySetting[];\n}',
    );
    expect(output).toContain('export interface EnemyPluginSpawnArguments {\n  enemy: EnemyPluginEnemySetting;\n}');
    expect(output).not.toMatch(/\bimport\b/);
  });

  it('generates JSDoc types for JavaScript', () => {
    const output = generateParser(battle, { format: 'js' });
    expect(output).toContain(
      '/**\n * @typedef {Object} MyBattlePluginParameters\n * @property {string} MyStringParameter\n */',
    );
    expect(output).toContain(
      ' * @returns {MyBattlePluginMyCommandArguments}\n */\nexport function parseMyCommandArguments(args) {',
    );
  });

  it('uses a type literal in JSDoc for names that are not identifiers', () => {
    const output = generateParser(unusualNames, { format: 'js' });
    expect(output).toContain(
      '/**\n * @typedef {{\n *   "hit.rate": string,\n *   constructor: string,\n *   toString: string,\n *   hit: UnusualHit,\n * }} UnusualParameters\n */',
    );
    expect(output).not.toContain('@property {string} hit.rate');
  });

  it('includes only the helpers it uses', () => {
    const output = generateParser(battle);
    expect(output).toContain('function rmParseNumber(');
    expect(output).not.toContain('function rmParseJson(');
  });

  it('rejects generated names that conflict', () => {
    const plugin = definePlugin({
      id: 'Test',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Test',
      commands: [defineCommand({ name: 'do-it' }), defineCommand({ name: 'doIt' })],
    });
    expect(() => generateParser(plugin)).toThrow(PluginDefinitionError);
    expect(() => generateParser(plugin)).toThrow('TestDoItArguments');

    const Parameters = defineStruct({ name: 'Parameters', parameters: [] });
    const structPlugin = definePlugin({
      id: 'Test',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Test',
      parameters: [defineStructParameter({ name: 'p', struct: Parameters, default: {} })],
    });
    expect(() => generateParser(structPlugin)).toThrow('TestParameters');
  });

  it('rejects command names that cannot become identifiers', () => {
    const plugin = definePlugin({
      id: 'Test',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Test',
      commands: [defineCommand({ name: '実行' })],
    });
    expect(() => generateParser(plugin)).toThrow('Cannot generate a TypeScript name for command 実行');
  });

  it.each(['ts', 'js'] as const)('produces %s output that passes strict type checking', async (format) => {
    const dir = await createTempDir();
    const files = [allTypes, battle, enemy, unusualNames].map((plugin, index) => {
      const file = `parser${index}.${format}`;
      return writeFile(join(dir, file), generateParser(plugin, { format }), 'utf-8').then(() => file);
    });
    await writeFile(
      join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022'],
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          noImplicitReturns: true,
          allowJs: true,
          checkJs: true,
          noEmit: true,
          types: [],
        },
        files: await Promise.all(files),
      }),
    );
    const { code, output } = await run(process.execPath, [tscPath(), '--project', 'tsconfig.json'], dir);
    expect(output).toBe('');
    expect(code).toBe(0);
  });
});

describe.each(['ts', 'js'] as ParserFormat[])('generated %s parser', (format) => {
  it('fills missing values with defaults and keeps empty strings', async () => {
    const { parsePluginParameters, parseMyCommandArguments } = await importParser(battle, format);
    expect(parsePluginParameters({})).toEqual({ MyStringParameter: 'default value' });
    expect(parsePluginParameters({ MyStringParameter: '' })).toEqual({ MyStringParameter: '' });
    expect(parseMyCommandArguments({ myNumberArg: undefined })).toEqual({ myNumberArg: 0 });
    expect(parseMyCommandArguments({ myNumberArg: '-1.5' })).toEqual({ myNumberArg: -1.5 });
  });

  it.each([[''], [' '], ['abc'], ['Infinity']])('throws for an invalid number %j', async (raw) => {
    const { parseMyCommandArguments } = await importParser(battle, format);
    expect(() => parseMyCommandArguments({ myNumberArg: raw })).toThrow('Invalid number: myCommand.myNumberArg');
  });

  it('applies whole-value and field-level defaults for structs', async () => {
    const { parsePluginParameters, parseSpawnArguments } = await importParser(enemy, format);
    expect(parsePluginParameters({})).toEqual({
      boss: { label: 'ボス', hp: 500 },
      enemies: [{ label: 'スライム', hp: 100 }],
    });
    expect(parsePluginParameters({ boss: '{"label":"別の敵"}', enemies: '[]' })).toEqual({
      boss: { label: '別の敵', hp: 100 },
      enemies: [],
    });
    expect(parsePluginParameters({ boss: '{}' }).boss).toEqual({ label: '', hp: 100 });
    expect(parseSpawnArguments({ enemy: '{"label":"A","hp":"7"}' })).toEqual({ enemy: { label: 'A', hp: 7 } });
  });

  it('does not reinterpret string fields as JSON', async () => {
    const { parsePluginParameters } = await importParser(enemy, format);
    expect(parsePluginParameters({ boss: '{"label":"{\\"a\\":1}"}' }).boss.label).toBe('{"a":1}');
  });

  it.each([
    [{ boss: '' }, 'Invalid JSON: boss'],
    [{ boss: '{' }, 'Invalid JSON: boss'],
    [{ boss: 'null' }, 'Invalid object: boss'],
    [{ boss: '[]' }, 'Invalid object: boss'],
    [{ boss: '{"hp":100}' }, 'Invalid value: boss.hp'],
    [{ boss: '{"hp":"x"}' }, 'Invalid number: boss.hp'],
    [{ enemies: '{}' }, 'Invalid array: enemies'],
    [{ enemies: '[{}]' }, 'Invalid value: enemies[0]'],
    [{ enemies: '["{}","{\\"hp\\":\\"\\"}"]' }, 'Invalid number: enemies[1].hp'],
  ])('throws with the location of invalid input %j', async (input, message) => {
    const { parsePluginParameters } = await importParser(enemy, format);
    expect(() => parsePluginParameters(input)).toThrow(message);
  });

  it('reads only own properties, so prototype-named fields get their defaults', async () => {
    const { parsePluginParameters } = await importParser(unusualNames, format);
    expect(parsePluginParameters({})).toEqual({
      'hit.rate': 'r',
      constructor: 'c',
      toString: 't',
      hit: { 'hit.rate': 'y', constructor: 'd' },
    });
    expect(parsePluginParameters({ constructor: 'C', hit: '{"hit.rate":"z"}' })).toMatchObject({
      constructor: 'C',
      hit: { 'hit.rate': 'z', constructor: 'c' },
    });
  });

  it('includes the command name in argument error locations', async () => {
    const { parseSpawnArguments } = await importParser(enemy, format);
    expect(() => parseSpawnArguments({ enemy: '{"hp":"?"}' })).toThrow('Invalid number: spawn.enemy.hp');
  });

  it('returns new default objects on each call', async () => {
    const { parsePluginParameters } = await importParser(enemy, format);
    const first = parsePluginParameters({});
    first.boss.hp = 1;
    first.enemies.push({ label: '', hp: 0 });
    first.enemies[0].hp = 2;
    expect(parsePluginParameters({})).toEqual({
      boss: { label: 'ボス', hp: 500 },
      enemies: [{ label: 'スライム', hp: 100 }],
    });
  });

  it('decodes every supported type', async () => {
    const { parsePluginParameters, parseShowMessageArguments, parseResetArguments } = await importParser(
      allTypes,
      format,
    );
    expect(parsePluginParameters({})).toEqual({
      group: '',
      message: 'Hello',
      note: 'a\nb',
      rate: 1.5,
      enabled: true,
      mode: 'fast',
      font: 'Arial',
      image: 'Logo',
      actor: 1,
      events: [1, 2],
      map: 1,
      switch: 0,
      variable: 3,
      stage: {
        title: 'First',
        reward: { item: 3, counts: [4] },
        bonuses: [{ item: 5, counts: [] }],
        start: { mapId: 2, x: 0, y: 0 },
      },
      rewards: [{ item: 6, counts: [7, 8] }],
    });

    const parsed = parsePluginParameters({
      note: '"x\\ny"',
      enabled: 'false',
      events: '["3"]',
      stage: JSON.stringify({
        reward: JSON.stringify({ counts: JSON.stringify(['9']) }),
        bonuses: JSON.stringify([JSON.stringify({ item: '4' })]),
        start: JSON.stringify({ mapId: '5', x: 6, y: '7' }),
      }),
    });
    expect(parsed.note).toBe('x\ny');
    expect(parsed.enabled).toBe(false);
    expect(parsed.events).toEqual([3]);
    expect(parsed.stage).toEqual({
      title: 'Stage',
      reward: { item: 1, counts: [9] },
      bonuses: [{ item: 4, counts: [1, 2] }],
      start: { mapId: 5, x: 6, y: 7 },
    });

    expect(() => parsePluginParameters({ enabled: 'yes' })).toThrow('Invalid boolean: enabled');
    expect(() => parsePluginParameters({ note: 'plain' })).toThrow('Invalid JSON: note');
    expect(() => parsePluginParameters({ stage: '{"start":"{\\"mapId\\":\\"1\\"}"}' })).toThrow(
      'Invalid number: stage.start.x',
    );

    expect(parseShowMessageArguments({ lines: '["x"]', at: '{"mapId":"1","x":"2","y":"3"}' })).toEqual({
      lines: ['x'],
      wait: false,
      at: { mapId: 1, x: 2, y: 3 },
    });
    expect(parseResetArguments({})).toEqual({});
  });
});

describe('generated parser for an empty plugin', () => {
  it('returns an empty object', async () => {
    const plugin = definePlugin({
      id: 'Empty',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Empty',
      parameters: [],
    });
    const { parsePluginParameters } = await importParser(plugin, 'ts');
    expect(parsePluginParameters({ extra: 'ignored' })).toEqual({});
    expect(generateParser(plugin)).toContain('export type EmptyParameters = Record<string, never>;');
  });

  it('quotes property names that are not identifiers', () => {
    const plugin = definePlugin({
      id: 'Quoted',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Quoted',
      parameters: [defineStringParameter({ name: 'my-value', default: '' })],
    });
    expect(generateParser(plugin)).toContain('  "my-value": string;');
  });
});
