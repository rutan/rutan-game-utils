import {
  defineCommand,
  defineNumberParameter,
  definePlugin,
  defineStringParameter,
  defineStruct,
  defineStructArgument,
  defineStructArrayParameter,
  defineStructParameter,
} from '../../src';

export const EnemySetting = defineStruct({
  name: 'EnemySetting',
  parameters: [
    defineStringParameter({
      name: 'label',
      text: '表示名',
      default: '',
    }),
    defineNumberParameter({
      name: 'hp',
      text: 'HP',
      default: 100,
    }),
  ],
});

export default definePlugin({
  id: 'EnemyPlugin',
  defaultLang: 'ja',
  target: ['MV', 'MZ'],
  name: '敵設定プラグイン',
  author: 'あなたの名前',
  help: '敵の設定を定義します。',
  parameters: [
    defineStructParameter({
      name: 'boss',
      text: 'ボス設定',
      struct: EnemySetting,
      default: { label: 'ボス', hp: 500 },
    }),
    defineStructArrayParameter({
      name: 'enemies',
      text: '敵の一覧',
      struct: EnemySetting,
      default: [{ label: 'スライム', hp: 100 }],
    }),
  ],
  commands: [
    defineCommand({
      name: 'spawn',
      text: '敵を出現させる',
      arguments: [
        defineStructArgument({
          name: 'enemy',
          text: '敵の設定',
          struct: EnemySetting,
          default: { label: 'スライム', hp: 100 },
        }),
      ],
    }),
  ],
});
