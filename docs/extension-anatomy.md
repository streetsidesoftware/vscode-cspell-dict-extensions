# Anatomy of an extension

<!--
audience: developer
kind: reference
level: reads and writes the runtime, the scripts and the configs
-->

> [!NOTE]
>
> For developers changing an extension, the shared runtime or the templates.

Most extensions have an `extension.config.json` and are maintained centrally. You edit only their data, README text,
samples and the other [files listed below](#files-you-edit). The rest is generated from shared code and templates, so a
change in one place reaches all of them. An extension without an `extension.config.json` is
[maintained by hand](#extensions-maintained-by-hand).

To change one centrally maintained extension, edit its `extension.config.json` with `npm run extension-tools`, which
also writes that extension's files. Commit them. To change all of them, edit the shared files in `extension-runtime/`,
`extension-tools/templates/tool-configs/` and `static/`, and commit only those. After the pull request merges, a
workflow opens a pull request with the updated extensions.

## Files you edit

- `extension.config.json`: the extension's data. It's checked against
  [the schema](../extension-runtime/extension.config.schema.json), which the runtime's build generates from the
  `ExtensionConfig` type in [`src/config.ts`](../extension-runtime/src/config.ts).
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
- **`static/cspell-ext.json`:** generated from the `cspell` settings in `extension.config.json` and the installed
  dictionaries. The extension registers it with Code Spell Checker.
- **`static/commands.json` and `static/dictionaries.json`:** the rows of the README's tables.
- **`package.json` fields:** the fields set in
  [`normalizeExtension.mts`](../extension-tools/src/normalizeExtension.mts), and the fields every extension shares, set
  in [`packageJson.mts`](../extension-tools/src/extension/packageJson.mts).

  One of them, `files`, lists what vsce packages. Don't add a `.vscodeignore`: vsce refuses an extension that has both,
  so CI's packaging step fails.

  The packaged `node_modules` holds only the dictionaries or parsers the extension includes, with their own `@cspell/*`
  dependencies. They can't be bundled into `extension.js` like the extension's code. `static/cspell-ext.json` imports
  them by package name, such as `@cspell/dict-th-th/cspell-ext.json`, and Code Spell Checker loads them from
  `node_modules` when the extension runs.

- **README sections** between `@@inject` markers, filled by
  [inject-markdown](https://github.com/streetsidesoftware/inject-markdown) from the shared templates in
  [`static/`](../static) and the extension's own files.

## Checks

`npm run check:extensions` changes nothing, and CI runs it on every pull request. It reports what a person has to fix,
not generated files that are out of date, because a workflow updates those after the merge. It fails when an extension's
files can't be generated, such as from an invalid config or a dictionary setting the tools don't support. It also fails
when a config names a dictionary or a locale that isn't defined in the installed packages or in the config's own
`cspell`. [`drift.mts`](../extension-tools/src/drift.mts) has the rules.

`npm run check:extension -- <folder>` runs it for one extension, along with the build, the sample spell check, Prettier
and the repo's spell check. `--vscode` adds the VS Code test.

## The built file

`extension.js` is the extension's code: the runtime, bundled by `npm run build` with the extension's
`extension.config.json`. It's committed, so a change that alters it releases the extension. On every pull request, a
workflow rebuilds it and pushes any change. Don't edit it.

## Extensions maintained by hand

An extension without an `extension.config.json` is maintained by hand. Its shared `package.json` fields and the README
sections between `@@inject` markers are still generated.

Don't edit a grammar that comes from another repository. The `sync:remote-files` script in the extension's
`package.json` names that repository. Change the grammar there: a weekly pull request updates the copy here.
