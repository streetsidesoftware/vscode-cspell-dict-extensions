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

- **`extension-runtime/`:** the code and data format that the data-driven extensions share. See its
  [README](../extension-runtime/README.md).
- **`extension-tools/`:** the generator, and the tools that maintain the extensions. See its
  [README](../extension-tools/README.md).
- **`scripts/`:** the other scripts that the root npm scripts and the workflows run.
- **`test-runner/`:** runs an extension's VS Code test.

A change to the files the extensions share reaches them after the pull request merges.
[Anatomy of an extension](./extension-anatomy.md) says which files those are and what to commit.

## Checks

Run the checks for what you changed:

- **Code in `scripts/` or `extension-tools/`:** `npm test`, in that folder. The other two packages have no tests of
  their own.
- **Any TypeScript code:** `npm run check-types` and `npm run lint:code`, in the root. The type check leaves out
  `scripts/`, because `npm test` there includes it.
- **Every change:** `npm run lint`, which checks spelling, and `npm run prettier:lint`, in the root.

CI runs them too.

## Scripts

Write scripts in TypeScript: `.mts` files, which Node.js runs directly. Don't use shell, `jq` or `.mjs`.
