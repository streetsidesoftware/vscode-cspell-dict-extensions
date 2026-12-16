// cspell:ignore elisp

/**
 * Normalize one extension: write the files derived from its `extension.config.json`, the shared files and the installed
 * dictionaries.
 *
 * It writes:
 * - the tool configs, copied from `extension-tools/templates/tool-configs/`;
 * - `static/cspell-ext.json`, `static/commands.json` and `static/dictionaries.json`, generated from the config and
 *   the installed dictionaries;
 * - `package.json`: the fields every extension shares, and the fields derived from the config, sorted. It keeps every
 *   other value;
 * - the `@@inject` sections of `README.md`.
 *
 * An extension without an `extension.config.json` only gets the shared `package.json` fields; see
 * `normalizeExtensionPackageJson`.
 *
 * It removes a generated file the extension no longer has. It creates `cspell.config.yaml` when it's missing; after
 * that, the file belongs to the extension. It leaves every other file alone.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

import type { CSpellSettings, LanguageSetting, OverrideSettings } from 'cspell-lib';
import { injectMarkdown } from 'inject-markdown';

import type { CommandConfig, CSpellExtPath, ExtensionConfig } from './extension-runtime-api.mts';
import {
    canonicalLocale,
    exists,
    extensionRepoPath,
    format,
    injectProblems,
    writeIfChanged,
} from './helpers/index.mts';
import { readImports, readSources, splitList } from './dictionaries.mts';
import { readExtensionPackageJson, withSharedFields, writeExtensionPackageJson } from './extension/index.mts';
import type { ExtensionPackageJson } from './extension/index.mts';
import type { ExtensionConfigValidator } from './config/index.mts';
import { configFileName, readConfig, writeConfig } from './config/index.mts';

const cspellExtPath: CSpellExtPath = 'static/cspell-ext.json';
const templateDir = path.join(import.meta.dirname, '../templates/tool-configs');

/** Template files whose names can't be used in `templates/tool-configs/`. */
const renamedTemplateFiles: Record<string, string> = {
    gitignore: '.gitignore',
};

/** Files created when they're missing. After that, they belong to the extension. */
const starterFiles: Record<string, string> = {
    // Lint checks the extension's own files with its dictionaries.
    'cspell.config.yaml': 'import:\n  - ./static/cspell-ext.json\n',
};

/** Files vsce packages when the extension has them. vsce fails on a `files` pattern that matches nothing. */
const optionalPackagedFiles = ['COPYING'];

export interface NormalizeExtensionOptions {
    /** Only report the files that would change. */
    check?: boolean;
    /** The `engines.vscode` of the runtime's package.json. */
    vscodeEngine: string;
    /** Checks `extension.config.json` against the generated schema. */
    validate: ExtensionConfigValidator;
}

export interface FileChange {
    /** The path relative to the extension. */
    file: string;
    action: 'create' | 'update' | 'remove';
}

/**
 * Normalize one extension.
 * @param extensionDir - the extension's directory, as an absolute path.
 * @returns the files that changed (or would change with `check`).
 */
export async function normalizeExtension(
    extensionDir: string,
    options: NormalizeExtensionOptions,
): Promise<FileChange[]> {
    const config = await readConfig(extensionDir, options.validate);
    const hasCustom = await exists(path.join(extensionDir, 'src/custom.ts'));
    const files = await extensionFiles(extensionDir, config, hasCustom);
    const pkg = await readExtensionPackageJson(extensionDir);
    const optional = await existingFiles(extensionDir, optionalPackagedFiles);
    const derived = derivedPackageJson(config, pkg, hasCustom, optional);
    const changes = [
        ...((await writeConfig(extensionDir, config, options))
            ? [{ file: configFileName, action: 'update' as const }]
            : []),
        ...(await writeNormalizedPackageJson(extensionDir, { ...pkg, ...derived }, options)),
        ...(await writeFiles(extensionDir, files, options.check)),
        ...(await createMissingFiles(extensionDir, options.check)),
        ...(await removeUnusedFiles(extensionDir, files, options.check)),
    ];
    // The README is filled from the files in `static/`. With `check`, they aren't written, so when they're out of
    // date the README can't be checked yet; the check fails on them anyway.
    if (!(options.check && changes.length)) changes.push(...(await normalizeReadme(extensionDir, options.check)));
    return changes;
}

/**
 * Normalize the `package.json` of an extension that has no `extension.config.json`, such as one maintained by hand: only
 * the fields every extension shares.
 * @returns the files that changed (or would change with `check`).
 */
export async function normalizeExtensionPackageJson(
    extensionDir: string,
    options: Pick<NormalizeExtensionOptions, 'check' | 'vscodeEngine'>,
): Promise<FileChange[]> {
    return writeNormalizedPackageJson(extensionDir, await readExtensionPackageJson(extensionDir), options);
}

/**
 * The files `normalizeExtension` copies or generates, by their path relative to the extension.
 */
async function extensionFiles(
    extensionDir: string,
    config: ExtensionConfig,
    hasCustom: boolean,
): Promise<Map<string, string>> {
    const files = new Map<string, string>(await readTemplateFiles());
    files.set(cspellExtPath, JSON.stringify(await cspellExt(extensionDir, config), null, 4) + '\n');
    const commands = commandsTable(config);
    if (commands) files.set('static/commands.json', commands);
    const dictionaries = await generateDictionariesTable(extensionDir, config);
    if (dictionaries) files.set('static/dictionaries.json', dictionaries);
    // `tsconfig.json` only type-checks `src/custom.ts`; without it, tsc and VS Code report "No inputs were found".
    if (!hasCustom) files.delete('tsconfig.json');
    return files;
}

/** Write the extension's `package.json` with the shared fields. */
async function writeNormalizedPackageJson(
    extensionDir: string,
    pkg: ExtensionPackageJson,
    options: Pick<NormalizeExtensionOptions, 'check' | 'vscodeEngine'>,
): Promise<FileChange[]> {
    const normalized = withSharedFields(extensionRepoPath(extensionDir), pkg, options.vscodeEngine);
    return (await writeExtensionPackageJson(extensionDir, normalized, options))
        ? [{ file: 'package.json', action: 'update' }]
        : [];
}

async function existingFiles(extensionDir: string, files: string[]): Promise<string[]> {
    const found: string[] = [];
    for (const file of files) {
        if (await exists(path.join(extensionDir, file))) found.push(file);
    }
    return found;
}

async function writeFiles(
    extensionDir: string,
    files: Map<string, string>,
    check: boolean | undefined,
): Promise<FileChange[]> {
    const changes: FileChange[] = [];
    for (const [file, content] of files) {
        const formatted = await format(path.join(extensionDir, file), content);
        if (await writeIfChanged(path.join(extensionDir, file), formatted, check)) {
            changes.push({ file, action: 'update' });
        }
    }
    return changes;
}

async function createMissingFiles(extensionDir: string, check: boolean | undefined): Promise<FileChange[]> {
    const changes: FileChange[] = [];
    for (const [file, content] of Object.entries(starterFiles)) {
        const target = path.join(extensionDir, file);
        if (await exists(target)) continue;
        changes.push({ file, action: 'create' });
        if (!check) await fs.writeFile(target, content);
    }
    return changes;
}

/** Removes a generated file the extension no longer has. */
async function removeUnusedFiles(
    extensionDir: string,
    files: Map<string, string>,
    check: boolean | undefined,
): Promise<FileChange[]> {
    const unused = ['static/commands.json', 'static/dictionaries.json', 'tsconfig.json'].filter(
        (file) => !files.has(file),
    );
    const changes: FileChange[] = [];
    for (const file of unused) {
        const target = path.join(extensionDir, file);
        if (!(await exists(target))) continue;
        changes.push({ file, action: 'remove' });
        if (!check) await fs.rm(target);
    }
    return changes;
}

async function normalizeReadme(extensionDir: string, check: boolean | undefined): Promise<FileChange[]> {
    const readme = path.join(extensionDir, 'README.md');
    if (!(await exists(readme))) return [];
    const injected = await format(readme, await injectReadme(readme));
    return (await writeIfChanged(readme, injected, check)) ? [{ file: 'README.md', action: 'update' }] : [];
}

async function readTemplateFiles(): Promise<[string, string][]> {
    const entries = await fs.readdir(templateDir, { recursive: true, withFileTypes: true });
    const files: [string, string][] = [];
    for (const entry of entries) {
        if (!entry.isFile()) continue;
        const source = path.join(entry.parentPath, entry.name);
        const relative = path.relative(templateDir, source).split(path.sep).join('/');
        const target = path.posix.join(path.posix.dirname(relative), renamedTemplateFiles[entry.name] ?? entry.name);
        files.push([target, await fs.readFile(source, 'utf8')]);
    }
    return files.sort(([a], [b]) => a.localeCompare(b));
}

/**
 * The content of `static/cspell-ext.json`: `cspell` from the config, with the `engines` the imported dictionaries
 * declare. An engine set in `cspell.engines` wins over the dictionaries.
 */
async function cspellExt(extensionDir: string, config: ExtensionConfig): Promise<Record<string, unknown>> {
    const { engines, ...cspell } = config.cspell as { engines?: Record<string, string> };
    const derived = await dictionaryEngines(extensionDir, config);
    const merged = { ...derived, ...engines };
    return Object.keys(merged).length ? { ...cspell, engines: merged } : cspell;
}

/** The `engines` declared by the files the config imports, and the files they import. */
async function dictionaryEngines(extensionDir: string, config: ExtensionConfig): Promise<Record<string, string>> {
    const engines: Record<string, string> = {};
    for (const { ext } of await readImports(extensionDir, config)) {
        for (const [engine, range] of Object.entries(ext.engines ?? {})) {
            if (range === undefined) continue;
            if (engines[engine] !== undefined && engines[engine] !== range) {
                throw new Error(
                    `${extensionRepoPath(extensionDir)}: the dictionaries need different ${engine} versions ` +
                        `("${engines[engine]}" and "${range}"). Set it in cspell.engines.`,
                );
            }
            engines[engine] = range;
        }
    }
    return engines;
}

/**
 * The extension's dictionaries, as table rows, injected into the README with
 * `<!--- @@inject-table: ./static/dictionaries.json --->`. One row for each dictionary a setting names: the top-level
 * `dictionaries`, each language setting and each override, in every file cspell reads for the extension (the imported
 * files, with their own imports) and in the extension's `cspell`. Then one row for each dictionary no setting names.
 * Each locale, file type and glob is shown as code; an empty cell is a field the setting doesn't set, or sets to `*`.
 * Identical rows are shown once.
 * @returns `undefined` for a bundle, or when the extension has no dictionaries.
 */
export async function generateDictionariesTable(
    extensionDir: string,
    config: ExtensionConfig,
): Promise<string | undefined> {
    if (config.kind === 'bundle') return undefined;
    const states = await dictionaryStates(extensionDir, config);
    const disabled = [...states].filter(([, state]) => state === 'disabled');
    const allRows = [
        ...(await allSettingRows(extensionDir, config)),
        ...disabled.map(([name]) => ({ ...row(name, {}), enabled: 'no' })),
    ];
    // Two settings can enable a dictionary in the same way, such as a package's `dictionaries` and the extension's.
    const rows = [...new Map(allRows.map((row) => [JSON.stringify(row), row])).values()];
    return rows.length ? JSON.stringify(rows, null, 4) + '\n' : undefined;
}

/** The rows of the settings in every file cspell reads for the extension. */
async function allSettingRows(extensionDir: string, config: ExtensionConfig): Promise<Row[]> {
    const where = extensionRepoPath(extensionDir);
    const sources = await readSources(extensionDir, config);
    return sources.flatMap(({ name, ext }) => settingRows(`${where}: ${name}`, ext));
}

/**
 * The rows of the settings in one `cspell-ext.json`.
 * @param where - names the file in an error.
 */
function settingRows(where: string, ext: CSpellSettings): Row[] {
    return [
        ...dictionariesRows(where, ext.dictionaries),
        ...(ext.languageSettings ?? []).flatMap((setting) => languageSettingRows(where, setting)),
        ...(ext.overrides ?? []).flatMap((override) => overrideRows(where, override)),
    ];
}

/** The top-level `dictionaries` are enabled for every file. */
function dictionariesRows(where: string, dictionaries: string[] | undefined): Row[] {
    return names(where, dictionaries).map((name) => row(name, {}));
}

/** A language setting enables its dictionaries for its locales and file types. */
function languageSettingRows(where: string, setting: LanguageSetting): Row[] {
    return names(where, setting.dictionaries).map((name) => row(name, setting));
}

/**
 * An override enables its dictionaries for the files its `filename` matches. Its `language` and `languageId` set the
 * locale and file type of those files; they don't select them, so they have no column.
 */
function overrideRows(where: string, override: OverrideSettings): Row[] {
    const dictionaries = names(where, override.dictionaries);
    if (dictionaries.length && (override.language !== undefined || override.languageId !== undefined)) {
        throw new Error(
            `${where}: an override that names dictionaries and sets "language" or "languageId" isn't supported.`,
        );
    }
    // cspell-lib reads each pattern into an object with the folder it's relative to; the column shows the pattern.
    const globs = [override.filename].flat().map((glob) => (typeof glob === 'string' ? glob : glob.glob));
    return dictionaries.map((name) => row(name, { glob: globs }));
}

/** The dictionaries a setting names. A `!name` disables a dictionary, which the table can't show. */
function names(where: string, dictionaries: string[] | undefined): string[] {
    const negated = (dictionaries ?? []).filter((name) => name.startsWith('!'));
    if (negated.length) throw new Error(`${where}: disabling a dictionary (${negated.join(', ')}) isn't supported.`);
    return dictionaries ?? [];
}

type Row = Record<'Dictionary' | 'enabled' | 'locale' | 'languageId' | 'glob', string>;

interface Cells {
    locale?: string | string[] | undefined;
    languageId?: string | string[] | undefined;
    glob?: string | string[] | undefined;
}

function row(name: string, cells: Cells): Row {
    // cspell matches locales without regard to case or separator, so `de_AT` and `de-at` are both shown as `de-AT`.
    const locale = codes([...new Set(condition(cells.locale).map(canonicalLocale))]);
    const languageId = codes(condition(cells.languageId));
    // Not split: a glob can have commas, as in `*.{adb,ads}`.
    const glob = codes([cells.glob ?? []].flat());
    const enabled = locale || languageId || glob ? 'conditional' : 'yes';
    return { Dictionary: code(name), enabled, locale, languageId, glob };
}

/** A locale or file type condition. cspell-lib treats `*` like no value: every locale or file type. */
function condition(value: string | string[] | undefined): string[] {
    return value === '*' ? [] : splitList(value);
}

/** Each item as code, such as `` `c`, `cpp` ``. */
function codes(items: string[]): string {
    return items.map(code).join(', ');
}

/** The names of the dictionaries the extension's configs define. */
export async function dictionaryNames(extensionDir: string, config: ExtensionConfig): Promise<string[]> {
    const sources = await readSources(extensionDir, config);
    return sources.flatMap(({ ext }) => ext.dictionaryDefinitions ?? []).map(({ name }) => name);
}

export type DictionaryState = 'enabled' | 'conditional' | 'disabled';

/** The state of each dictionary the extension defines, from the settings that name it. */
export async function dictionaryStates(
    extensionDir: string,
    config: ExtensionConfig,
): Promise<Map<string, DictionaryState>> {
    const rows = await allSettingRows(extensionDir, config);
    const names = await dictionaryNames(extensionDir, config);
    return new Map(names.map((name) => [name, dictionaryState(rows.filter((row) => row.Dictionary === code(name)))]));
}

/** A dictionary with an unconditional row is enabled, whatever its other rows say: it's used for every file. */
function dictionaryState(rows: Row[]): DictionaryState {
    if (!rows.length) return 'disabled';
    return rows.some((row) => row.enabled === 'yes') ? 'enabled' : 'conditional';
}

function code(text: string): string {
    return `\`${text}\``;
}

/** The commands listed in `package.json`, the Command Palette and the README. */
function contributedCommands(config: ExtensionConfig): CommandConfig[] {
    return config.commands.filter((command) => command.contributes ?? true);
}

/**
 * The commands as table rows, injected into the README with `<!--- @@inject-table: ./static/commands.json --->`: the
 * title, what it changes, the value, and where the setting is written.
 * @returns `undefined` when the extension has no commands.
 */
function commandsTable(config: ExtensionConfig): string | undefined {
    const commands = contributedCommands(config);
    if (!commands.length) return undefined;
    const rows = commands.map((command) => ({
        Command: command.title,
        What: command.toggle,
        Value: command.value,
        Scope: command.scope,
    }));
    return JSON.stringify(rows, null, 4) + '\n';
}

/** The `package.json` fields derived from the config. */
function derivedPackageJson(
    config: ExtensionConfig,
    pkg: ExtensionPackageJson,
    hasCustom: boolean,
    optionalFiles: string[],
): Record<string, unknown> {
    const commands = contributedCommands(config).map(({ id, title }) => ({ command: id, title }));
    const contributes = (pkg as { contributes?: object }).contributes;
    return {
        name: `code-spell-checker-${config.name}`,
        displayName: config.displayName,
        description: config.description,
        type: 'module',
        main: './extension.js',
        // What vsce packages, besides `package.json` and `README.md`. vsce only takes the production dependencies from
        // `node_modules`, wherever npm installed them.
        files: [
            'LICENSE',
            'CHANGELOG.md',
            ...optionalFiles,
            'extension.js',
            ...(pkg.icon ? [pkg.icon] : []),
            cspellExtPath,
            'node_modules/**',
        ],
        contributes: { ...contributes, commands },
        scripts: {
            build: 'tsdown',
            // Only `src/custom.ts` is the extension's own code; the shared code is checked in `extension-runtime/`.
            ...(hasCustom ? { 'check-types': 'tsc -p .' } : {}),
            clean: 'node ../../scripts/clean.mts',
            'clean-build': 'npm run clean && npm run build',
            'pack-extension': 'vsce package',
            'publish-extension': 'vsce publish',
            test: 'npm run test:cspell && npm run test:vscode',
            'test:cspell': `cspell -c ${cspellExtPath} samples`,
            'test:vscode': `node ../../test-runner/bin.mjs . --sample ${config.sample}`,
            'vscode:prepublish': 'npm run build',
            watch: 'tsdown --watch',
        },
    };
}

/**
 * Fill in a README's `@@inject` sections.
 *
 * It runs from the directory above `extensions/` (the repository root), because inject-markdown only reads files
 * inside that root, and READMEs inject the shared templates in `../../static/`.
 * @returns the README with its `@@inject` sections filled in.
 */
async function injectReadme(readme: string): Promise<string> {
    const cwd = path.resolve(path.dirname(readme), '../..');
    const file = path.relative(cwd, readme);
    const result = await injectMarkdown({ file, content: await fs.readFile(readme, 'utf8') }, { cwd });
    const problems = injectProblems(result);
    if (problems.length) throw new Error(`inject-markdown failed:\n${problems.join('\n')}`);
    return result.document.content;
}
