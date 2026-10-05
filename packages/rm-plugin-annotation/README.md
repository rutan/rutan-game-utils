# @rutan/rm-plugin-annotation

A tool for generating plugin annotations for RPG Maker.

Generates plugin annotations and parsers from definition files.

## Supported RPG Maker Versions

- RPG Maker MV (v.1.5 or later)
- RPG Maker MZ
- RPG Maker U2U (experimental, annotation only)

## Usage

### 1. Create a definition file

Create a plugin definition file using `definePlugin`.

```typescript
// plugin.def.ts
import { definePlugin, defineStringParameter, defineCommand, defineNumberArgument } from '@rutan/rm-plugin-annotation';

export default definePlugin({
  id: 'MyPlugin',
  defaultLang: 'en',
  target: ['MV', 'MZ'],
  name: {
    en: 'My Plugin',
    ja: '自作プラグイン',
  },
  author: 'Your Name',
  parameters: [
    defineStringParameter({
      name: 'message',
      text: {
        en: 'Message',
        ja: 'メッセージ',
      },
      default: 'Hello',
    }),
  ],
  commands: [
    defineCommand({
      name: 'wait',
      arguments: [defineNumberArgument({ name: 'frames', min: 0, default: 60 })],
    }),
  ],
});
```

### 2. Run the CLI

Run the CLI to generate annotations and parsers from the definition file.

```sh
npx rm-plugin-annotation plugin.def.ts \
  --annotation src/annotation.js \
  --parser src/parameters.ts
```

- `--annotation`
  - Generates a file containing annotation comments.
  - The format is inferred from the file extension: `.js` / `.mjs` / `.cjs` generates JavaScript comments (`/*: ... */`) for RPG Maker MV / MZ, and `.luau` / `.lua` generates Luau comments (`--[[: ... ]]`) for RPG Maker U2U. Use `--annotation-format js|luau` for other extensions.
  - The Luau format requires `'U2U'` in `target`, and the JavaScript format requires `'MV'` or `'MZ'`.
- `--parser`
  - Generates a file containing types and parsers for plugin parameters and command arguments.
  - The generated file is written in TypeScript or JavaScript with JSDoc.
  - The format is inferred from the file extension: `.ts` / `.mts` or `.js` / `.mjs`. Use `--parser-format ts|js` for other extensions.

## RPG Maker U2U (experimental)

> [!WARNING]
> The Luau format is based on the information published before the release of RPG Maker U2U and may change. ( [ref](https://store.steampowered.com/news/app/4856440/view/676259427855108014) )  
> Struct blocks are written as `--[[~struct~Name:` by analogy with MZ, which has not been confirmed yet.  
> Parser generation for Luau is not supported yet.

Add `'U2U'` to `target` and write the annotation to a `.luau` file.

```sh
npx rm-plugin-annotation plugin.def.ts --annotation src/annotation.luau
```

## License

This project is licensed under the MIT No Attribution License. See the [LICENSE](LICENSE) file for details.
