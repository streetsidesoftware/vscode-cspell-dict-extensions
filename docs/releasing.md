# Releasing

<!--
audience: maintainer
kind: reference
level: has write access; releases and publishes the extensions
-->

> [!WARNING]
>
> For maintainers. Contributors don't need it: maintainers release merged pull requests.

release-please opens a release PR from the Conventional Commits on `main`, one release per extension. Merging it
publishes the released extensions to the VS Code Marketplace and Open VSX.

A `feat:` or `fix:` commit releases the extensions it changes. A `chore:`, `ci:` or `docs:` commit releases nothing.

## A new extension

After a new extension's pull request merges, the " 🔗 Update Extension Lists" workflow opens a
`ci: Update README, Extension Lists and Config Schema` PR. It adds the extension to the README lists and to
`release-please-config.json`. It also adds the extension to the choices for running the Publish and Set Prerelease
workflows manually. That PR releases nothing. Once it merges, release-please includes the extension in its next release
PR, with the extension's first `feat:` commit. Merging that release PR publishes the first release.

Before you merge that release PR, give the extension an icon of its own. The generator adds the icon that most of the
extensions share. The VS Code Marketplace has rejected new extensions with that icon, because it's too similar to an
existing one. Replace `extensions/<name>/images/SpellCheck.png`, and keep the file name. For examples, see the
[Bengali](../extensions/bengali/images/SpellCheck.png) and
[Medical Terms](../extensions/medical-terms/images/SpellCheck.png) icons.

An extension whose package name doesn't start with `code-spell-checker-` also needs a tag pattern in the Publish
workflow. Check that its pull request adds one, as
[Extensions made by hand](extension-anatomy.md#extensions-made-by-hand) describes.

## Pre-release mode

While an extension's `package.json` has `"vsce": { "preRelease": true }`, every release of it is published as a
pre-release. The " 👀 Set Prerelease" workflow opens a PR that enables or disables the mode for one extension. Enabling
it is a `chore:` commit, so it releases nothing. The extension's next `feat:` or `fix:` release is then a pre-release.
Disabling it is a `fix:` commit, so the next release is a stable version above the pre-releases.

## Releasing a runtime change

Every synced extension bundles the runtime into its `extension.js`, which is committed. `avro`, `hunspell-syntax` and
`timestamp-hover` don't use it. On every pull request, the `autofix.ci` workflow rebuilds each `extension.js` and pushes
any change to the pull request. So a runtime change that alters what an extension ships changes that extension's files
in the same commit. A `fix:` or `feat:` commit then releases each of those extensions with that commit's bump and
changelog line. A change that leaves every `extension.js` the same releases no extension. A `chore:` commit releases
nothing. The changed `extension.js` files show the reviewer which extensions a pull request releases.

## Releasing a change to shared files

After a pull request merges, the " 🔄 Sync Extensions" workflow opens a
`chore: update the extensions from shared files and packages` PR when the sync changes any file. A change to `static/`
or the templates reaches the extensions in that PR, not in the pull request that made it. Its `chore:` title releases
nothing, and the changes ship with each extension's next release. To release them now, retitle it `fix:` before merging.
That releases every extension in its file list.

## Releasing a change to copied files

Each week, the " 🔗 Sync Remote Files" workflow opens a `chore: sync remote files` PR when a
[file copied from another repository](extension-anatomy.md#files-copied-from-other-repositories) changed. Its `chore:`
title releases nothing, and the changes ship with each extension's next release. To release them now, retitle it `fix:`
before merging.

## The release PR

Two workflows run release-please after every merge to `main`:

- **`release-please PR`:** keeps the release PR up to date. It never creates a release, so you can run it again at any
  time to rebuild the PR.
- **`release-please`:** creates the releases and tags once the release PR is merged.

Both start at the same time. So right after a release, a new release PR can open that repeats the extensions just
released. Don't merge it. The next `feat:` or `fix:` merge corrects it.

## Publishing

Merging the release PR pushes a tag for each released extension, such as `code-spell-checker-thai@1.0.0`. Each tag
starts its own run of the " 📢 Publish" workflow. The run publishes only that extension to the VS Code Marketplace and
Open VSX, with the extension's pre-release setting.

To publish by hand, run the " 📢 Publish" workflow on `main` from the Actions tab. Choose one extension, or `all` for
every released extension. Each one is published from the tag of its current version, so newer changes on `main` aren't
included. The stores skip the versions they already have. An extension can't be published before its first release.

If an extension fails to publish, the others continue. What to do depends on the cause:

- **A store, its access, or the workflow:** fix it, then publish the extension by hand. A manual run on `main` uses the
  fixed workflow.
- **The extension, or the packages and scripts that build it:** merge a `fix:` that changes the extension, then release
  it. The tag keeps the old files and tools, so the same version would fail again.

## Store access

Both stores trust the workflow file `publish.yml`. Don't rename it or call it from another workflow.

- **VS Code Marketplace:** the workflow publishes through
  [Trusted Publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace),
  with no stored token. The `streetsidesoftware` publisher has a Trusted Publishing policy for this repository that
  names `publish.yml`.
- **Open VSX:** the workflow also uses
  [Trusted Publishing](https://github.com/eclipse-openvsx/openvsx/wiki/Trusted-Publishing). Here, each extension has its
  own registration. If Trusted Publishing fails, the run shows a warning and publishes with the `OVSX_TOKEN` secret
  instead. When that [access token](https://open-vsx.org/user-settings/tokens) expires, create a new one and update the
  secret.

### Register a new extension on Open VSX

Open VSX can't register an extension before its first release, so that release is published with the token. After it, an
owner of the `streetsidesoftware` namespace registers the extension on the
[Trusted Publishers](https://open-vsx.org/user-settings/trusted-publishers) page:

- **Publisher:** GitHub
- **Organization:** `streetsidesoftware`
- **Repository:** `vscode-cspell-dict-extensions`
- **Workflow:** `publish.yml`
- **Environment:** leave it empty
