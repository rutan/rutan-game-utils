import {
  defineBooleanArgument,
  defineBooleanParameter,
  defineComboParameter,
  defineCommand,
  defineDatabaseArrayParameter,
  defineDatabaseParameter,
  defineFileParameter,
  defineLocationArgument,
  defineLocationParameter,
  defineMapParameter,
  defineMultilineStringParameter,
  defineNoteParameter,
  defineNumberArrayParameter,
  defineNumberParameter,
  definePlugin,
  defineSelectParameter,
  defineStringArrayArgument,
  defineStringParameter,
  defineStruct,
  defineStructArrayParameter,
  defineStructParameter,
  defineSwitchParameter,
  defineVariableParameter,
} from '../../src';

export const Reward = defineStruct({
  name: 'Reward',
  parameters: [
    defineDatabaseParameter({ name: 'item', text: { en: 'Item', ja: 'アイテム' }, database: 'item', default: 1 }),
    defineNumberArrayParameter({ name: 'counts', text: 'Counts', default: [1, 2] }),
  ],
});

export const Stage = defineStruct({
  name: 'Stage',
  parameters: [
    defineStringParameter({ name: 'title', text: { en: 'Title', ja: 'タイトル' }, default: 'Stage' }),
    defineStructParameter({ name: 'reward', struct: Reward, default: { item: 2, counts: [] } }),
    defineStructArrayParameter({ name: 'bonuses', struct: Reward, default: [] }),
    defineLocationParameter({ name: 'start', default: { mapId: 1, x: 2, y: 3 } }),
  ],
});

// Not referenced from the plugin, so it must not be generated.
export const Unused = defineStruct({
  name: 'Unused',
  parameters: [defineStringParameter({ name: 'value', default: '' })],
});

export default definePlugin({
  id: 'AllTypes',
  defaultLang: 'en',
  target: ['MZ'],
  name: { en: 'All Types', ja: '全種類' },
  author: 'rutan',
  url: 'https://example.com/',
  base: ['PluginCommonBase'],
  orderAfter: ['PluginCommonBase'],
  orderBefore: ['OtherPlugin'],
  requiredAssets: ['img/pictures/Logo'],
  noteParams: [{ name: 'portrait', dir: 'img/pictures/', data: 'actors', require: true }],
  help: { en: 'Line 1\n\n  Line 3', ja: '1行目' },
  parameters: [
    defineStringParameter({ name: 'group', text: 'Group', default: '' }),
    defineMultilineStringParameter({ name: 'message', parent: 'group', default: 'Hello' }),
    defineNoteParameter({ name: 'note', default: 'a\nb' }),
    defineNumberParameter({ name: 'rate', min: -1, max: 10, decimals: 2, default: 1.5 }),
    defineBooleanParameter({
      name: 'enabled',
      on: { en: 'Enable', ja: '有効' },
      off: { en: 'Disable', ja: '無効' },
      default: true,
    }),
    defineSelectParameter({
      name: 'mode',
      options: [
        { text: { en: 'Fast', ja: '速い' }, value: 'fast' },
        { text: 'Slow', value: 'slow' },
      ],
      default: 'fast',
    }),
    defineComboParameter({ name: 'font', options: ['Arial', 'Serif'], default: 'Arial' }),
    defineFileParameter({ name: 'image', dir: 'img/pictures/', require: true, default: 'Logo' }),
    defineDatabaseParameter({ name: 'actor', database: 'actor', default: 1 }),
    defineDatabaseArrayParameter({ name: 'events', database: 'common_event', default: [1, 2] }),
    defineMapParameter({ name: 'map', default: 1 }),
    defineSwitchParameter({ name: 'switch', default: 0 }),
    defineVariableParameter({ name: 'variable', default: 3 }),
    defineStructParameter({
      name: 'stage',
      struct: Stage,
      default: {
        title: 'First',
        reward: { item: 3, counts: [4] },
        bonuses: [{ item: 5, counts: [] }],
        start: { mapId: 2, x: 0, y: 0 },
      },
    }),
    defineStructArrayParameter({ name: 'rewards', struct: Reward, default: [{ item: 6, counts: [7, 8] }] }),
  ],
  commands: [
    defineCommand({
      name: 'show-message',
      text: { en: 'Show Message', ja: 'メッセージ表示' },
      arguments: [
        defineStringArrayArgument({ name: 'lines', default: ['a', 'b'] }),
        defineBooleanArgument({ name: 'wait', default: false }),
        defineLocationArgument({ name: 'at', default: { mapId: 0, x: 0, y: 0 } }),
      ],
    }),
    defineCommand({ name: 'reset' }),
  ],
});
