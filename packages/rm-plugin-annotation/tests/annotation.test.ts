import { describe, expect, it } from 'vitest';
import {
  defineCommand,
  defineMultilineStringParameter,
  definePlugin,
  defineStringArrayParameter,
  defineStringParameter,
  defineStruct,
  defineStructParameter,
  generateAnnotation,
  PluginDefinitionError,
} from '../src';
import allTypes from './fixtures/all-types';
import battle from './fixtures/battle';
import enemy from './fixtures/enemy';

describe('generateAnnotation', () => {
  it('generates comments for the default and additional languages', () => {
    expect(generateAnnotation(battle)).toBe(`/*:
 * @target MV MZ
 * @plugindesc My Battle Plugin
 * @author Your Name
 *
 * @param MyStringParameter
 * @text My String Parameter
 * @desc This is a string parameter.
 * @type string
 * @default default value
 *
 * @command myCommand
 * @text My Command
 * @desc This is a command.
 *
 * @arg myNumberArg
 * @text My Number Argument
 * @desc This is a number argument.
 * @type number
 * @default 0
 *
 * @help
 * Configure the message used by this battle plugin.
 */

/*:ja
 * @target MV MZ
 * @plugindesc 自作戦闘プラグイン
 * @author あなたの名前
 *
 * @param MyStringParameter
 * @text 文字列パラメータ
 * @desc これは文字列パラメータです。
 * @type string
 * @default default value
 *
 * @command myCommand
 * @text 自作コマンド
 * @desc これはコマンドです。
 *
 * @arg myNumberArg
 * @text 数値引数
 * @desc これは数値引数です。
 * @type number
 * @default 0
 *
 * @help
 * この戦闘プラグインで使用するメッセージを設定します。
 */
`);
  });

  it('outputs a shared struct once with encoded defaults', () => {
    expect(generateAnnotation(enemy)).toBe(`/*:
 * @target MV MZ
 * @plugindesc 敵設定プラグイン
 * @author あなたの名前
 *
 * @param boss
 * @text ボス設定
 * @type struct<EnemySetting>
 * @default {"label":"ボス","hp":"500"}
 *
 * @param enemies
 * @text 敵の一覧
 * @type struct<EnemySetting>[]
 * @default ["{\\"label\\":\\"スライム\\",\\"hp\\":\\"100\\"}"]
 *
 * @command spawn
 * @text 敵を出現させる
 *
 * @arg enemy
 * @text 敵の設定
 * @type struct<EnemySetting>
 * @default {"label":"スライム","hp":"100"}
 *
 * @help
 * 敵の設定を定義します。
 */

/*~struct~EnemySetting:
 * @param label
 * @text 表示名
 * @type string
 * @default
 *
 * @param hp
 * @text HP
 * @type number
 * @default 100
 */
`);
  });

  it('matches the snapshot for every supported type and tag in MZ', () => {
    expect(generateAnnotation(allTypes)).toMatchSnapshot();
  });

  it('matches the snapshot for every supported type and tag in U2U', () => {
    expect(
      generateAnnotation(
        {
          ...allTypes,
          target: ['U2U'],
        },
        { format: 'luau' },
      ),
    ).toMatchSnapshot();
  });

  it('outputs structs per language, falling back to the default language', () => {
    const output = generateAnnotation(allTypes);
    const blocks = output.split('\n\n/*').map((block, index) => (index === 0 ? block : `/*${block}`));
    const openings = blocks.filter((block) => block.startsWith('/*')).map((block) => block.split('\n')[0]);
    expect(openings).toEqual([
      '/*:',
      '/*~struct~Stage:',
      '/*~struct~Reward:',
      '/*:ja',
      '/*~struct~Stage:ja',
      '/*~struct~Reward:ja',
    ]);
    expect(output).not.toContain('Unused');

    const jaReward = blocks.find((block) => block.startsWith('/*~struct~Reward:ja'))!;
    expect(jaReward).toContain(' * @text アイテム');
    expect(jaReward).toContain(' * @text Counts');
  });

  it('writes @target MV when only MV is a target', () => {
    const plugin = definePlugin({ id: 'MvOnly', defaultLang: 'en', target: ['MV'], name: 'MV only' });
    expect(generateAnnotation(plugin)).toBe('/*:\n * @target MV\n * @plugindesc MV only\n */\n');
  });

  it('writes every MV / MZ target in a fixed order', () => {
    const plugin = definePlugin({ id: 'Both', defaultLang: 'en', target: ['U2U', 'MZ', 'MV'], name: 'Both' });
    expect(generateAnnotation(plugin)).toBe('/*:\n * @target MV MZ\n * @plugindesc Both\n */\n');
  });

  it('writes multi-line descriptions as continuation lines', () => {
    const plugin = definePlugin({
      id: 'Desc',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Desc',
      commands: [defineCommand({ name: 'run', description: 'first\nsecond' })],
    });
    expect(generateAnnotation(plugin)).toContain(' * @command run\n * @desc first\n * second\n');
  });

  it.each([
    ['a line break in a single-line value', { name: 'a\nb' }, '@plugindesc cannot contain a line break'],
    ['"*/" in a value', { name: 'a */ b' }, 'cannot contain "*/"'],
    ['a help line starting with "@"', { help: 'ok\n@param x' }, 'cannot start with "@"'],
  ])('rejects %s', (_, options, message) => {
    const plugin = definePlugin({ id: 'Bad', defaultLang: 'en', target: ['MZ'], name: 'Bad', ...options });
    expect(() => generateAnnotation(plugin)).toThrow(PluginDefinitionError);
    expect(() => generateAnnotation(plugin)).toThrow(message);
  });

  it.each([['HP: '], [' HP'], [' ']])('rejects a default with surrounding whitespace %j', (value) => {
    const plugin = definePlugin({
      id: 'Space',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Space',
      parameters: [defineStringParameter({ name: 'label', default: value })],
    });
    expect(() => generateAnnotation(plugin)).toThrow(PluginDefinitionError);
    expect(() => generateAnnotation(plugin)).toThrow('The value of @default cannot start or end with whitespace');
  });

  it('allows surrounding whitespace inside JSON defaults and multi-line text', () => {
    const plugin = definePlugin({
      id: 'Space',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Space',
      help: 'line  \n  indented',
      parameters: [
        defineStringArrayParameter({ name: 'labels', default: ['HP: '] }),
        defineStringParameter({ name: 'label', description: ' first \n  second ', default: 'x' }),
      ],
    });
    const output = generateAnnotation(plugin);
    expect(output).toContain(' * @default ["HP: "]\n');
    expect(output).toContain(' * @desc first\n *   second\n');
    expect(output).toContain(' * @help\n * line\n *   indented\n');
  });

  it('rejects a line break in a top-level default but allows it inside JSON', () => {
    const multiline = definePlugin({
      id: 'Multi',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Multi',
      parameters: [defineMultilineStringParameter({ name: 'text', default: 'a\nb' })],
    });
    expect(() => generateAnnotation(multiline)).toThrow('cannot contain a line break');

    const Text = defineStruct({
      name: 'Text',
      parameters: [defineMultilineStringParameter({ name: 'body', default: '' })],
    });
    const nested = definePlugin({
      id: 'Nested',
      defaultLang: 'en',
      target: ['MZ'],
      name: 'Nested',
      parameters: [
        defineStructParameter({ name: 'text', struct: Text, default: { body: 'a\nb' } }),
        defineStringParameter({ name: 'plain', default: 'x' }),
      ],
    });
    expect(generateAnnotation(nested)).toContain(' * @default {"body":"a\\nb"}\n');
  });

  describe('luau format', () => {
    const u2u = definePlugin({
      id: 'NoGameover',
      defaultLang: 'en',
      target: ['MZ', 'U2U'],
      name: { en: 'No game over', ja: 'ゲームオーバーにしない' },
      parameters: [
        defineStructParameter({
          name: 'setting',
          struct: defineStruct({
            name: 'Setting',
            parameters: [defineStringParameter({ name: 'label', default: '' })],
          }),
          default: { label: 'x' },
        }),
      ],
      help: 'Line 1\nLine 2',
    });

    it('wraps blocks in Luau long comments and writes @target U2U', () => {
      expect(generateAnnotation(u2u, { format: 'luau' })).toBe(`--[[:
 * @target U2U
 * @plugindesc No game over
 *
 * @param setting
 * @type struct<Setting>
 * @default {"label":"x"}
 *
 * @help
 * Line 1
 * Line 2
]]

--[[~struct~Setting:
 * @param label
 * @type string
 * @default
]]

--[[:ja
 * @target U2U
 * @plugindesc ゲームオーバーにしない
 *
 * @param setting
 * @type struct<Setting>
 * @default {"label":"x"}
 *
 * @help
 * Line 1
 * Line 2
]]

--[[~struct~Setting:ja
 * @param label
 * @type string
 * @default
]]
`);
    });

    it('keeps the js format unchanged for a plugin that also targets U2U', () => {
      const output = generateAnnotation(u2u);
      expect(output.startsWith('/*:\n * @target MZ\n')).toBe(true);
      expect(output).not.toContain('U2U');
    });

    it('rejects "]]" but allows "*/"', () => {
      const plugin = (name: string) => definePlugin({ id: 'P', defaultLang: 'en', target: ['U2U'], name });
      expect(() => generateAnnotation(plugin('a[b[1]]'), { format: 'luau' })).toThrow('cannot contain "]]"');
      expect(generateAnnotation(plugin('a */ b'), { format: 'luau' })).toContain(' * @plugindesc a */ b\n');
    });

    it('requires the matching target', () => {
      const mz = definePlugin({ id: 'P', defaultLang: 'en', target: ['MZ'], name: 'P' });
      expect(() => generateAnnotation(mz, { format: 'luau' })).toThrow('requires "U2U"');
      const u2uOnly = definePlugin({ id: 'P', defaultLang: 'en', target: ['U2U'], name: 'P' });
      expect(() => generateAnnotation(u2uOnly)).toThrow('requires "MV" or "MZ"');
    });
  });
});
