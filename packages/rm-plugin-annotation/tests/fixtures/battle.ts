import { defineCommand, defineNumberArgument, definePlugin, defineStringParameter } from '../../src';

export default definePlugin({
  id: 'MyBattlePlugin',
  defaultLang: 'en',
  target: ['MV', 'MZ'],
  name: {
    en: 'My Battle Plugin',
    ja: '自作戦闘プラグイン',
  },
  author: {
    en: 'Your Name',
    ja: 'あなたの名前',
  },
  help: {
    en: 'Configure the message used by this battle plugin.',
    ja: 'この戦闘プラグインで使用するメッセージを設定します。',
  },
  parameters: [
    defineStringParameter({
      name: 'MyStringParameter',
      text: {
        en: 'My String Parameter',
        ja: '文字列パラメータ',
      },
      description: {
        en: 'This is a string parameter.',
        ja: 'これは文字列パラメータです。',
      },
      default: 'default value',
    }),
  ],
  commands: [
    defineCommand({
      name: 'myCommand',
      text: {
        en: 'My Command',
        ja: '自作コマンド',
      },
      description: {
        en: 'This is a command.',
        ja: 'これはコマンドです。',
      },
      arguments: [
        defineNumberArgument({
          name: 'myNumberArg',
          text: {
            en: 'My Number Argument',
            ja: '数値引数',
          },
          description: {
            en: 'This is a number argument.',
            ja: 'これは数値引数です。',
          },
          default: 0,
        }),
      ],
    }),
  ],
});
