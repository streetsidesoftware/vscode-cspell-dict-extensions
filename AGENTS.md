# Agent Instructions

Guidance for AI coding agents (Claude Code, Copilot, and others) working in this repository. `CLAUDE.md` and
`.github/copilot-instructions.md` point here.

This repo is **vscode-cspell-dict-extensions**: the VS Code extensions that Street Side Software publishes, in one npm +
lerna-lite monorepo. They share its tooling and its publishing setup, so they don't each need a repository.

There are two kinds of extensions in `extensions/`:

- **Data-driven:** has an `extension.config.json`. Most are this kind. It adds dictionaries or parsers to
  [Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker):
  published `@cspell/dict-*` packages from [cspell-dicts](https://github.com/streetsidesoftware/cspell-dicts), or
  `@cspell/parser-*` packages from [cspell-parsers](https://github.com/streetsidesoftware/cspell-parsers). Its code is
  the shared runtime, and its files are generated from its config.
- **Handmade:** has no `extension.config.json`. Each is unique, such as syntax highlighting for a file format, and is
  maintained by hand.

Find your task below. Read the doc it names before you start.

## Every change

A fresh clone has no `node_modules`. After pulling `main`, run `npm ci` and `npm run setup` again: a script that fails
with `ERR_MODULE_NOT_FOUND` usually needs a dependency that `main` added. npm only: pnpm and yarn are blocked. Node.js
version: `.tool-versions`.

```sh
npm ci                  # installs the root
npm run setup           # installs every package: npm ci in each
npm run lint            # cspell over the repo
npm run prettier:lint   # Prettier check; prettier:fix writes
```

Before finishing a change outside `extensions/`, run `npm run lint` and `npm run prettier:lint`. For each extension you
created or changed, run `npm run check:extension -- <name>`. A change to both needs both.

- **Generated after merge:** never edit or regenerate the root README lists, `static/generated/`,
  `dict-extensions.code-workspace`, `release-please-config.json` or the extension lists in `.github/workflows/`. A
  workflow runs `gen:readme`, `gen:release-please` and `gen:workflow` after a PR merges.
- **Releases:** never edit `.release-please-manifest.json`; release-please adds new packages to it.
- **Wording:** the Wording rules in [`docs/style.md`](docs/style.md) hold for all prose: docs, code comments, test
  names, skills, workflow comments and PR descriptions.

### Commits and pull requests

Commit messages and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/); release-please
releases each extension from them.

- `feat:` and `fix:` release the extensions they touch: use them for what users get, such as `feat: add Thai extension`.
- Work on tooling, CI, docs or agent setup is `chore:`, `ci:` or `docs:`.
- After pushing more commits to an open PR, check that its description still matches.

## Create an extension

**Data-driven:** use the generator. Never copy an extension.

- **For a dictionary,** follow the `new-extension` skill:
  [`.claude/skills/new-extension/SKILL.md`](.claude/skills/new-extension/SKILL.md). A new dictionary is added to
  cspell-dicts first.
- **For a parser,** follow [`docs/guides/new-extension.md`](docs/guides/new-extension.md).

```sh
npm run list:packages -- <word>...    # the published dictionaries and parsers, and the extension that includes each
npm run list:packages -- --missing    # the packages no extension includes yet
npm run create:extension -- <name> --package <@cspell/package> --yes   # create an extension
```

**Handmade:** the generator can't create one. Start from the existing extension most like it: `caret-annotations` for a
grammar, `timestamp-hover` for code. Add a grammar that comes from another repository to `.prettierignore`.

**License:** an extension includes its packages unchanged, and each keeps its own license. The extension's license
covers its own code (see [Files you edit](docs/extension-anatomy.md#files-you-edit)). Extensions can have different
licenses, such as GPL or MIT. The generator uses `GPL-3.0-or-later` unless you pass `--license`.

## Change an extension

Read [`docs/extension-anatomy.md`](docs/extension-anatomy.md): the files you edit, the generated files, and the
extensions maintained by hand.

```sh
npm run check:extension -- <name>   # its build, sample, extension-tools check, Prettier and spell checks; --vscode adds the VS Code test
```

For a data-driven extension:

```sh
npm run extension-tools -- info -e <folder>   # its packages, commands and samples; --json for JSON
npm run extension-tools -- --help             # add/remove command, add/remove sample, set, remove extension
```

In its folder, `extensions/<name>/`:

```sh
npm run build          # into extension.js (committed; a workflow rebuilds it on every PR)
npm run test:cspell    # spell check samples/ with the extension's dictionaries
npm run test:vscode    # VS Code integration test; downloads VS Code into .vscode-test/ the first time
```

- **Data-driven:** change `extension.config.json` with `npm run extension-tools -- add|remove|set …`, which checks it
  and updates the extension's files, rather than by hand. Never edit an extension's
  [generated files](docs/extension-anatomy.md#generated-files).
- **All the data-driven extensions at once:** edit the shared files in `extension-runtime/`,
  `extension-tools/templates/tool-configs/` and `static/`, and commit only those. Workflows update the extensions: each
  `extension.js` on the same PR, and the other generated files after it merges.
- **Handmade:** edit its files directly, except for
  [what not to edit](docs/extension-anatomy.md#extensions-maintained-by-hand).
- **Words:** words a dictionary lacks belong upstream in cspell-dicts (see
  [Adding words](CONTRIBUTING.md#adding-words-to-a-language-dictionary)). For a sample's unknown words, add a line at
  the end of the sample: `words` for real words, `ignore` for names and other non-words. Leave `samples/cspell.json` as
  the generator wrote it.

## Change the tooling or a workflow

This covers `extension-runtime/`, `extension-tools/`, `scripts/`, `test-runner/` and `.github/workflows/`.

- [`docs/tooling.md`](docs/tooling.md): the packages, their tests and code checks, and how to write scripts.
- [`docs/releasing.md`](docs/releasing.md): release-please, pre-release mode, runtime releases and publishing.

## Write docs

Read [`docs/style.md`](docs/style.md): where docs go, their audiences, wording and shared text.
[`CONTRIBUTING.md`](CONTRIBUTING.md) lists the docs.

- **Audience:** before editing a doc in `docs/` or `CONTRIBUTING.md`, read the audience header under its title and write
  for that reader. A new doc gets a header.
- **Docs for people** never point to `AGENTS.md` or `CLAUDE.md`. If a guide needs something that's only here, move it
  into a doc under `docs/` and link to it from both.
- **Shared text:** `gen:readme` also injects the templates in `docs/templates/` into `CONTRIBUTING.md`, `docs/` and the
  extension-tools README after merge. Edit the template, never the injected text between its `@@inject` markers.
- **Line breaks in Markdown:** don't wrap prose by hand. Write each paragraph or list item on one line, then run
  `npm run prettier:fix`. Prettier wraps it at 120 characters and never splits inline code.
