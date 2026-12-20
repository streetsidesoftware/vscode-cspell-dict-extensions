# Changing the tooling

<!--
audience: developer
kind: reference
level: reads and writes the runtime, the generator and the scripts
-->

> [!NOTE]
>
> For developers changing the code that creates, builds, tests and releases the extensions.

## Packages

- **`extension-runtime/`:** the code and data format shared by every extension that has an `extension.config.json`. See
  its [README](../extension-runtime/README.md).
- **`extension-tools/`:** the generator, and the tools that maintain the extensions. See its
  [README](../extension-tools/README.md).
- **`scripts/`:** the other scripts that the root npm scripts and the workflows run.
- **`test-runner/`:** runs an extension's VS Code test.

Workflows bring a change to the shared files into the extensions. Commit only the shared files:

- **The runtime:** on the same pull request, which can release the extensions. See
  [Releasing a runtime change](./releasing.md#releasing-a-runtime-change).
- **The tool configs and `static/`:** after the pull request merges. See
  [Releasing a change to shared files](./releasing.md#releasing-a-change-to-shared-files).

## Checks

Run the checks for what you changed:

- **`scripts/`:** `npm test` in `scripts/`.
- **`extension-tools/` or `extension-runtime/`:** `npm test` in `extension-tools/` and in `scripts/`. The scripts use
  the tools, and the tools use the runtime. The runtime has no tests of its own.
- **TypeScript code, its configs or its dependencies:** `npm run check-types` and `npm run lint:code`, in the root. The
  type check leaves out `scripts/`, because `npm test` there includes it.
- **Every change:** `npm run lint`, which checks spelling, and `npm run prettier:lint`, in the root.

CI runs them too, except `prettier:lint`. Instead, the `autofix.ci` workflow formats the pull request, but not the files
in `.github/`. Run `prettier:lint` before you push a workflow change.

## Scripts

Write scripts in TypeScript: `.mts` files, which Node.js runs directly. Don't use shell, `jq` or `.mjs`.
