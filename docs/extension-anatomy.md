# Anatomy of an extension

<!--
audience: developer
kind: reference
level: reads and writes the runtime, the scripts and the configs
-->

> [!NOTE]
>
> For developers changing an extension, the shared runtime or the templates.

An extension holds only its data, its README text and its samples. The rest is generated from shared code and templates,
so a change in one place reaches every extension.

To change one extension, edit its `extension.config.json` with `npm run extension-tools`, which also writes that
extension's files. Commit them. To change every extension, edit the shared files in `extension-runtime/`,
`extension-tools/templates/tool-configs/` and `static/`, and commit only those. After the pull request merges, a
workflow opens a pull request with the updated extensions.

## Files you edit

- `extension.config.json`: the extension's data. It's checked against
  [the schema](../extension-runtime/extension.config.schema.json), which the runtime's build generates from the
  `ExtensionConfig` type in [`src/config.ts`](../extension-runtime/src/config.ts). The tools write each locale in it as
  a BCP 47 tag, such as `de-AT` for `de-at` or `de_AT`.
- `README.md`, except the sections between `@@inject` markers.
- `samples/` and `images/`.
- `LICENSE`: the license of the extension's own code, `GPL-3.0-or-later` unless the generator's `--license` set another.
  The extension includes its dictionaries or parsers unchanged, and each keeps its own license in its package.
- `cspell.config.yaml`: imports `./static/cspell-ext.json`, so the extension's dictionaries work when you open its
  folder. Add `words`, `language` or other settings there.
- `src/custom.ts`, optional: code only this extension needs.
- The other fields of `package.json`, such as `dependencies`.

release-please writes `CHANGELOG.md` and the `version` in `package.json`. The generator creates `CHANGELOG.md` empty:
release-please keeps any text it finds before the first version heading.

## Generated files

Don't edit these. `npm run normalize:extensions` overwrites them.

- **Tool configs:** `tsdown.config.ts`, `.vscode/*` and `.gitignore`, copied from
  [`templates/tool-configs/`](../extension-tools/templates/tool-configs). Also `tsconfig.json`, but only when the
  extension has a `src/custom.ts`.
- **`static/cspell-ext.json`:** the `cspell` settings from `extension.config.json`, which the extension registers with
  Code Spell Checker.
- **`static/commands.json`:** the commands, for the README's table: each command's title, what it changes (`locale` or
  `dictionary`), its value, and its scope. Removed when there are none.
- **`static/dictionaries.json`:** for the README's table, one row for each dictionary a setting names, with its
  `enabled` value and the setting's `locale`, `languageId` and `glob`. `enabled` is `yes` with no conditions, and
  `conditional` with any. A dictionary no setting names gets one row with `enabled` set to `no`. A comma list, such as
  `c,cpp`, shows each item, and each locale shows as a BCP 47 tag. A `locale` or `languageId` of `*` shows as an empty
  cell, since cspell treats it like no value. Identical rows appear once. The settings are the top-level `dictionaries`,
  the language settings and the overrides, read from the installed dictionaries and the extension's `cspell`. Removed
  when there are no dictionaries, and never written for a bundle.
- **`package.json` fields:** `name`, `displayName`, `description`, `type`, `main`, `files`, `contributes.commands` and
  `scripts`.
- **`package.json` `files`:** what vsce packages, besides `package.json` and `README.md`. It lists `LICENSE`,
  `CHANGELOG.md`, `extension.js`, the `icon`, `static/cspell-ext.json` and `node_modules/**`. It also lists `COPYING`
  when the extension has one. vsce only takes the production dependencies from `node_modules`. vsce refuses an extension
  that also has a `.vscodeignore`, so CI's packaging step fails on one.
- **Why `node_modules` is packaged:** it holds only the dictionaries or parsers the extension includes, and their own
  `@cspell/*` dependencies. `static/cspell-ext.json` imports them by package name, such as
  `@cspell/dict-th-th/cspell-ext.json`. Code Spell Checker loads them from `node_modules` when the extension runs, so
  they can't be bundled into `extension.js`. The extension's own code is bundled there, so it needs nothing else from
  `node_modules`.
- **README sections** between `@@inject` markers, filled by
  [inject-markdown](https://github.com/streetsidesoftware/inject-markdown) from the shared templates in
  [`static/`](../static) and the extension's own `static/` files:
  - `<!--- @@inject: ../../static/requirements.md#values-file=:../../static/engines.json&values-file=:./static/cspell-ext.json --->`
  - `<!--- @@inject-table: ./static/commands.json --->`
  - `<!--- @@inject-table: ./static/dictionaries.json#markdown --->`
  - `<!--- @@inject: ../../static/dictionaries-columns.md --->`, after the table, which explains its columns.
  - `<!--- @@inject: ../../static/manual-settings.language.md#values-file=:./extension.config.json --->`, the Manual
    Settings of a language extension, filled from its `locale` and `friendlyName`. English variants use
    `manual-settings.english.md` instead, which advises replacing `en`.

The `package.json` fields that every extension shares are generated too. They're set in
[`packageJson.mts`](../extension-tools/src/extension/packageJson.mts).

The tools read the extension's cspell configuration with
[cspell-lib](https://github.com/streetsidesoftware/cspell/tree/main/packages/cspell-lib), the way Code Spell Checker
does: the config's `cspell` in memory, every file it imports, and the files those import.

## Checks

`npm run check:extensions` changes nothing, and CI runs it on every pull request. It reports what a person has to fix,
not generated files that are out of date, because a workflow updates those after the merge. It fails when an extension's
files can't be generated, such as from an invalid config or a dictionary setting the tools don't support. It also fails
when a config says something its packages no longer back up. "Its packages" means the installed packages and the
config's own `cspell`:

- A command enables or disables a dictionary that none of them defines. cspell's built-in dictionaries don't count: an
  extension enables the dictionaries it brings.
- A command, or `locale`, names a locale that no language setting declares. Locales compare as in cspell: `sv_SE` is
  `sv-SE`.

`npm run check:extension -- <folder>` runs it for one extension, along with the build, the sample spell check, Prettier
and the repo's spell check. `--vscode` adds the VS Code test.

## The built file

`extension.js` is the extension's code: the runtime, bundled by `npm run build` with the extension's
`extension.config.json`. It's committed, so a change that alters it releases the extension. On every pull request, a
workflow rebuilds it and pushes any change. Don't edit it.

## Engines

`static/cspell-ext.json` gets the `engines` the imported dictionaries declare. `cspell.engines` in
`extension.config.json` overrides them. The README's Requirements table shows these versions, and falls back to
[`static/engines.json`](../static/engines.json) for an engine neither one sets.

## Extensions maintained by hand

An extension without an `extension.config.json` is maintained by hand. Its shared `package.json` fields and the README
sections between `@@inject` markers are still generated.

Don't edit a grammar that comes from another repository. The `sync:remote-files` script in the extension's
`package.json` names that repository. Change the grammar there: a weekly pull request updates the copy here.
