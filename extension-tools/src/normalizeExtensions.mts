/**
 * Normalize or check the extensions in `extensions/`, picked by folder.
 */

import path from 'node:path';

import { findDrift } from './drift.mts';
import { configFileName, hasConfig, readConfig, readExtensionConfigValidator } from './config/index.mts';
import type { ExtensionConfigValidator } from './config/index.mts';
import { listExtensionRepoPaths } from './extension/index.mts';
import { extensionsDir, readVscodeEngine } from './helpers/index.mts';
import { normalizeExtension, normalizeExtensionPackageJson } from './normalizeExtension.mts';
import type { FileChange } from './normalizeExtension.mts';

export interface Finding {
    /** A repo path, e.g. `extensions/swedish/README.md`. */
    file: string;
    message: string;
}

export interface NormalizeExtensionsResult {
    /** The files that changed, or with `check`, would change. */
    changes: (FileChange & { folder: string })[];
    /** With `check`: the drift between the configs and the installed packages. */
    drift: Finding[];
    /** The number of folders normalized, or with `check`, checked. */
    count: number;
}

/**
 * Normalize the extensions: write the files that are maintained centrally. An extension with an `extension.config.json`
 * gets all of them; one without gets only the `package.json` fields every extension shares.
 * @param folders - folders in `extensions/`. Default: all of them.
 * @param check - change nothing: report the files that would change, and the drift.
 */
export async function normalizeExtensions(
    folders: string[],
    { check }: { check: boolean },
): Promise<NormalizeExtensionsResult> {
    const all = (await listExtensionRepoPaths()).map((repoPath) => path.basename(repoPath));
    for (const folder of folders) {
        if (!all.includes(folder)) throw new Error(`extensions/${folder}/package.json not found.`);
    }
    const validate = await readExtensionConfigValidator();
    await assertUniqueNames(all, validate);

    const vscodeEngine = await readVscodeEngine();
    const result: NormalizeExtensionsResult = { changes: [], drift: [], count: 0 };
    for (const folder of folders.length ? new Set(folders) : all) {
        const extensionDir = path.join(extensionsDir, folder);
        const configured = await hasConfig(extensionDir);
        const changes = configured
            ? await normalizeExtension(extensionDir, { check, vscodeEngine, validate })
            : await normalizeExtensionPackageJson(extensionDir, { check, vscodeEngine });
        result.changes.push(...changes.map((change) => ({ ...change, folder })));
        if (check && configured) {
            const file = `extensions/${folder}/${configFileName}`;
            const config = await readConfig(extensionDir, validate);
            result.drift.push(...(await findDrift(extensionDir, config)).map((message) => ({ file, message })));
        }
        ++result.count;
    }
    return result;
}

/** Two configs with the same `name` would publish two packages called `code-spell-checker-<name>`. */
async function assertUniqueNames(folders: string[], validate: ExtensionConfigValidator): Promise<void> {
    const byName = new Map<string, string[]>();
    for (const folder of folders) {
        const extensionDir = path.join(extensionsDir, folder);
        if (!(await hasConfig(extensionDir))) continue;
        const { name } = await readConfig(extensionDir, validate);
        byName.set(name, [...(byName.get(name) ?? []), folder]);
    }
    const duplicates = [...byName].filter(([, named]) => named.length > 1);
    if (duplicates.length) {
        const lines = duplicates.map(
            ([name, named]) => `  "${name}": ${named.map((f) => `extensions/${f}`).join(', ')}`,
        );
        throw new Error(`These extensions have the same "name" in ${configFileName}:\n${lines.join('\n')}`);
    }
}
