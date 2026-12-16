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
extension's files. Commit them. To change every extension, edit the shared files in `extension-runtime/` and `static/`,
and commit only those. After the pull request merges, a workflow runs the sync and opens a pull request with the updated
extensions.

## Files you edit

- `extension.config.json`: the extension's data. It's checked against
  [the schema](../extension-runtime/extension.config.schema.json), which the runtime's build generates from the
  `ExtensionConfig` type in [`src/config.ts`](../extension-runtime/src/config.ts). The tools write each locale in it as
  a BCP 47 tag, such as `de-AT` for `de-at` or `de_AT`.
- `README.md`, except the sections between `@@inject` markers.
- `samples/` and `images/`.
- `LICENSE`: the license of the extension's own code, `GPL-3.0-or-later` unless the generator's `--license` set another.
  The extension includes its dictionaries or parsers unchanged, and each keeps its own license in its package.
- `cspell.config.yaml`. The sync creates it when it's missing, importing `./static/cspell-ext.json`, so the extension's
  dictionaries work when you open its folder. After that, it's yours: add `words`, `language` or other settings there.
- `src/custom.ts`, optional: code only this extension needs.
- The other fields of `package.json`, such as `dependencies`.

release-please writes `CHANGELOG.md` and the `version` in `package.json`. The generator creates `CHANGELOG.md` empty:
release-please keeps any text it finds before the first version heading.

## Files the sync writes

Don't edit these; the sync overwrites them.

- **Tool configs:** `tsdown.config.ts`, `.vscode/*` and `.gitignore`, copied from
  [`templates/sync/`](../extension-tools/templates/sync). Also `tsconfig.json`, but only when the extension has a
  `src/custom.ts`; otherwise the sync removes it.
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

The sync also sets the `package.json` fields every extension shares: `private`, `repository`, `publisher`, `author`,
`contributors`, `bugs`, `engines.vscode` (copied from
[`extension-runtime/package.json`](../extension-runtime/package.json)) and the `vsce` base URLs. It keeps every other
value, and sorts the fields.

The sync checks every `extension.config.json` against the runtime's schema first.

The tools read the extension's cspell configuration with
[cspell-lib](https://github.com/streetsidesoftware/cspell/tree/main/packages/cspell-lib), the way Code Spell Checker
does: the config's `cspell` in memory, every file it imports, and the files those import.

The sync stops with an error on a dictionary setting that the README's table would show wrongly:

- A `!name`, which disables a dictionary.
- An override that names dictionaries and sets `language` or `languageId`. These set the locale and file type of the
  files it matches. They don't select the files.

## Checks

`npm run check:extensions` changes nothing, and CI runs it on every pull request. It reports what a person has to fix,
not the files the sync would change, because the workflow updates those after the merge. It fails on a config the sync
rejects, and when a config says something its packages no longer back up. "Its packages" means the installed packages
and the config's own `cspell`:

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

## Extensions made by hand

`avro`, `hunspell-syntax` and `timestamp-hover` have no `extension.config.json`. The sync gives them only the shared
`package.json` fields.

A release tag starts the Publish workflow only when it matches a pattern in `on.push.tags` in
[`publish.yml`](../.github/workflows/publish.yml). The patterns cover names that start with `code-spell-checker-`. If
the `name` in the extension's `package.json` doesn't, add a pattern for it in the pull request that adds the extension,
such as `avro@*`. No workflow adds it. Without it, a maintainer has to publish each release manually.

## Files copied from other repositories

An extension made by hand can hold a copy of a file that another repository maintains. Change the file there, not here.
The grammars in `extensions/avro/syntaxes/` and `extensions/hunspell-syntax/syntaxes/`, for example, come from
[Jason3S/avro.tmLanguage](https://github.com/Jason3S/avro.tmLanguage) and
[Jason3S/hunspell.tmLanguage](https://github.com/Jason3S/hunspell.tmLanguage).

Such an extension has a `sync:remote-files` script in its `package.json`, which copies its files with
[copy-github-files](https://www.npmjs.com/package/@streetsidesoftware/copy-github-files). Each week, the " 🔗 Sync
Remote Files" workflow runs `npm run sync:remote-files` at the root, which runs the script of every extension that has
one. The workflow opens a pull request when a file changed.

The files come from the other repository's latest GitHub release, or from its default branch when it has no release.

Add the copied files to `.prettierignore`, so that Prettier doesn't change them.

An extension with an `extension.config.json` can't have a `sync:remote-files` script: the sync replaces all of its
`scripts`.
