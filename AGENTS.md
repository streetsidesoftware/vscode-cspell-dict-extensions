# Agent Instructions

Guidance for AI coding agents (Claude Code, Copilot, and others) working in this repository. `CLAUDE.md` and
`.github/copilot-instructions.md` point here.

This repo is **vscode-cspell-dict-extensions**: an npm + lerna-lite monorepo of VS Code extensions that add cspell
dictionaries and parsers to
[Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker). Each
extension in `extensions/` includes published `@cspell/dict-*` packages from
[cspell-dicts](https://github.com/streetsidesoftware/cspell-dicts) or `@cspell/parser-*` packages from
[cspell-parsers](https://github.com/streetsidesoftware/cspell-parsers).

## Commands

A fresh clone has no `node_modules`. After pulling `main`, run `npm ci` and `npm run setup` again: a script that fails
with `ERR_MODULE_NOT_FOUND` usually needs a dependency that `main` added. npm only: pnpm and yarn are blocked. Node.js
version: `.tool-versions`.

```sh
npm ci                                # installs the root
npm run setup                         # installs every package: npm ci in each
npm run list:packages -- <word>...    # the published dictionaries and parsers, and the extension that includes each
npm run list:packages -- --missing    # the packages no extension includes yet
npm run create:extension -- <name> --package <@cspell/package> --yes   # create an extension
npm run check:extension -- <name>     # an extension's build, sample, extension-tools check, Prettier and spell checks; --vscode adds the VS Code test
npm run extension-tools -- info -e <folder>   # one extension's packages, commands and samples; --json for JSON
npm run extension-tools -- --help     # add/remove command, add/remove sample, set, remove extension
npm run lint                          # cspell over the repo
npm run check-types                   # type-check test-runner, extension-runtime and extension-tools
npm run lint:code                     # oxlint, type-aware; warnings fail
npm run prettier:lint                 # Prettier check; prettier:fix writes
```

One extension, in `extensions/<name>/`:

```sh
npm run build          # tsdown, into extension.js (committed; a workflow rebuilds it on every PR)
npm run test:cspell    # spell check samples/ with the extension's dictionaries
npm run test:vscode    # VS Code integration test; downloads VS Code into .vscode-test/ the first time
```

Tooling packages (`scripts/`, `extension-runtime/`, `extension-tools/`) run `npm test` in their own directory.

Before finishing a change outside `extensions/`, run `npm run lint`, `npm run check-types` and `npm run lint:code` at
the root, as CI does, and `npm run prettier:lint`. For each extension you created or changed, run
`npm run check:extension -- <name>`.

## Where things are

Read the doc before changing that area. These are written for people too; [`CONTRIBUTING.md`](CONTRIBUTING.md) lists
them.

- [`docs/guides/new-extension.md`](docs/guides/new-extension.md): creating an extension.
- [`docs/extension-anatomy.md`](docs/extension-anatomy.md): how the extensions are maintained centrally, and the files
  the sync writes.
- [`docs/releasing.md`](docs/releasing.md): release-please, pre-release mode, runtime releases and publishing.
- [`docs/style.md`](docs/style.md): where docs go, their audiences, wording and shared text.
- [`extension-tools/README.md`](extension-tools/README.md): the tools, their API, and the generator's options.
- [`extension-runtime/README.md`](extension-runtime/README.md): the runtime's code.

## Rules

- **Synced extensions:** an extension with an `extension.config.json` is maintained centrally. Change that file with
  `npm run extension-tools -- add|remove|set …`, which checks it and runs the sync, rather than by hand. Or edit the
  shared files in `extension-runtime/`, `extension-tools/templates/sync/` and `static/`, and commit only those: a
  workflow updates the extensions after the PR merges. Never edit the files the sync writes;
  [Files the sync writes](docs/extension-anatomy.md#files-the-sync-writes) lists them. `avro`, `hunspell-syntax` and
  `timestamp-hover` are maintained by hand, except the shared `package.json` fields, which the sync writes.
- **Copied files:** an extension with a `sync:remote-files` script holds files copied from another repository. The
  script names them, such as `avro.tmLanguage.json` in `extensions/avro/syntaxes/`. Never edit them here (see
  [Files copied from other repositories](docs/extension-anatomy.md#files-copied-from-other-repositories)).
- **New extensions:** create them with the generator, never by copying an extension, by following the `new-extension`
  skill: [`.claude/skills/new-extension/SKILL.md`](.claude/skills/new-extension/SKILL.md). A new dictionary is added to
  cspell-dicts first.
- **Words:** words a dictionary lacks belong upstream in cspell-dicts (see
  [Adding words](CONTRIBUTING.md#adding-words-to-a-language-dictionary)). For a sample's unknown words, add a line at
  the end of the sample: `words` for real words, `ignore` for names and other non-words. Leave `samples/cspell.json` as
  the generator wrote it.
- **Generated after merge:** never edit or regenerate the root README lists, `static/generated/`,
  `dict-extensions.code-workspace`, `release-please-config.json` or the `extension` options in `.github/workflows/`. A
  workflow runs `gen:readme`, `gen:release-please` and `gen:workflow` after a PR merges.
- **Shared text:** `gen:readme` also injects the templates in `docs/templates/` into `CONTRIBUTING.md`, `docs/` and the
  extension-tools README after merge. Edit the template, never the injected text between its `@@inject` markers.
- **Releases:** never edit `.release-please-manifest.json`; release-please adds new packages to it.
- **Licenses:** an extension includes its packages unchanged, and each keeps its own license. The extension's license
  covers its own code (see [Files you edit](docs/extension-anatomy.md#files-you-edit)). Create a new extension with the
  default, `GPL-3.0-or-later`. If the user wants another license, they change it themselves.
- **Docs:** before editing a doc in `docs/` or `CONTRIBUTING.md`, read the audience header under its title and write for
  that reader. A new doc gets a header. See [Writing docs](docs/style.md).
- **Docs for people** never point to `AGENTS.md` or `CLAUDE.md`. If a guide needs something that's only here, move it
  into a doc under `docs/` and link to it from both.
- **Wording:** the Wording rules in `docs/style.md` hold for all prose: docs, code comments, test names, skills,
  workflow comments and PR descriptions.
- **Line breaks in Markdown:** don't wrap prose by hand. Write each paragraph or list item on one line, then run
  `npm run prettier:fix`. Prettier wraps it at 120 characters and never splits inline code.
- **Scripts:** write them in TypeScript (`.mts`, run directly by Node), not shell, `jq` or `.mjs`.

### Commits and pull requests

Commit messages and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/); release-please
releases each extension from them.

- `feat:` and `fix:` release the extensions they touch: use them for what users get, such as `feat: add Thai extension`.
- Work on tooling, CI, docs or agent setup is `chore:`, `ci:` or `docs:`.
- After pushing more commits to an open PR, check that its description still matches.
