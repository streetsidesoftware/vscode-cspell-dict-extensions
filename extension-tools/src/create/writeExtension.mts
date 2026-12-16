import { constants } from 'node:fs';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
    comment,
    document,
    emphasis,
    heading,
    inlineCode,
    link,
    paragraph,
    strong,
} from '@streetsidesoftware/markdown-toolkit';
import type { MDParagraph } from '@streetsidesoftware/markdown-toolkit';

import type { CommandConfig, ExtensionConfig } from '../extension-runtime-api.mts';
import {
    actions,
    commandSet,
    configFileName,
    idSuffix,
    localeSuffix,
    scopes,
    standardCommand,
    writeConfig,
} from '../config/index.mts';
import type { Target } from '../config/index.mts';
import { writeExtensionPackageJson } from '../extension/index.mts';
import type { ExtensionPackageJson } from '../extension/index.mts';
import { defaultLicense } from './questions.mts';
import type { Answers, Language } from './questions.mts';
import type { Sample } from './sample.mts';

export const templateDir: string = path.join(import.meta.dirname, '../../templates/create');

/** Files copied as is from `templates/create/`. `LICENSE` holds the text of the default license. */
const copies = ['images/SpellCheck.png'];

export interface WriteOptions {
    /** Defaults to `templates/create/`. */
    templateDir?: string;
    log?: (message: string) => void;
}

/**
 * Write the files a person owns into `destDir`: `extension.config.json`, a starter `package.json`, `README.md`,
 * `LICENSE` and the samples, and an empty `CHANGELOG.md` for release-please to fill. Normalizing the extension
 * writes the rest. Existing files are never overwritten.
 * @param samples - the first is the `sample` in `extension.config.json`, which the VS Code test opens.
 * @returns the files written, relative to `destDir`.
 */
export async function writeExtension(
    destDir: string,
    answers: Answers,
    samples: readonly [Sample, ...Sample[]],
    options: WriteOptions = {},
): Promise<string[]> {
    const srcDir = options.templateDir ?? templateDir;
    const log = options.log ?? (() => undefined);
    const written: string[] = [];

    async function create(file: string, write: (dest: string) => Promise<unknown>): Promise<void> {
        const dest = path.join(destDir, file);
        await mkdir(path.dirname(dest), { recursive: true });
        await write(dest);
        log(`create ${file}`);
        written.push(file);
    }

    await create(configFileName, () => writeConfig(destDir, extensionConfig(answers, samples[0].file)));
    await create('package.json', () => writeExtensionPackageJson(destDir, packageJson(answers)));
    const files: [string, string][] = [
        ['README.md', readme(answers)],
        ...samples.map((sample): [string, string] => [sample.file, sample.text]),
        ['samples/cspell.json', json(sampleConfig(answers))],
        // Empty: release-please keeps any text that comes before the first version heading.
        ['CHANGELOG.md', ''],
    ];
    for (const [file, content] of files) {
        await create(file, (dest) => writeFile(dest, content, { flag: 'wx' }));
    }
    const licenseText = answers.license === defaultLicense ? ['LICENSE'] : [];
    if (!licenseText.length) log(`Add the text of the ${answers.license} license to LICENSE.`);
    for (const file of [...licenseText, ...copies]) {
        await create(file, (dest) => copyFile(path.join(srcDir, file), dest, constants.COPYFILE_EXCL));
    }
    return written;
}

export function json(value: unknown): string {
    return JSON.stringify(value, null, 4) + '\n';
}

/**
 * The extension's `extension.config.json`, with its fields in the order the existing ones use. `nativeName` is only
 * written when it is given.
 */
export function extensionConfig(answers: Answers, sample: string): ExtensionConfig {
    const { kind, packages } = answers;
    const head = { $schema: '../../extension-runtime/extension.config.schema.json', name: answers.name };
    const names = {
        friendlyName: answers.friendlyName,
        displayName: displayName(answers),
        description: answers.description || standardDescription(answers),
    };
    const tail = {
        sample,
        cspell: {
            import: packages.map((pkg) => (kind === 'parser' ? `${pkg}/recommended` : `${pkg}/cspell-ext.json`)),
        },
    };
    switch (kind) {
        case 'language':
            return {
                ...head,
                kind,
                ...names,
                ...(answers.nativeName ? { nativeName: answers.nativeName } : {}),
                locale: answers.locale,
                ...tail,
                commands: localeCommands(answers),
            };
        case 'wordList':
        case 'parser':
            return { ...head, kind, ...names, ...tail, commands: [] };
    }
}

/** The Marketplace name: the one given, or `<friendlyName> - Code Spell Checker`. */
export function displayName(answers: Pick<Answers, 'displayName' | 'friendlyName'>): string {
    return answers.displayName || `${answers.friendlyName} - Code Spell Checker`;
}

/**
 * The standard Marketplace description: `Adds Swedish (svenska) spell checking to Code Spell Checker.` for a language,
 * `Adds the Medical Terms dictionary to Code Spell Checker.` for a word list. A parser's is always given.
 */
function standardDescription(answers: Answers): string {
    const { friendlyName, nativeName } = answers;
    if (answers.kind !== 'language') return `Adds the ${friendlyName} dictionary to Code Spell Checker.`;
    return `Adds ${nativeName ? `${friendlyName} (${nativeName})` : friendlyName} spell checking to Code Spell Checker.`;
}

/**
 * Enable the locale, and disable every locale the packages declare, globally and in the workspace: `sv-SE` is enabled
 * with `sv-SE` and disabled with `sv,sv-SE`. With several languages, each also gets its own commands.
 */
export function localeCommands(
    answers: Pick<Answers, 'name' | 'friendlyName' | 'locale' | 'locales' | 'languages'>,
): CommandConfig[] {
    const { name, friendlyName } = answers;
    const value: Record<CommandConfig['action'], string> = {
        enable: answers.locale,
        disable: answers.locales.join(','),
    };
    const target: Target = { name, label: friendlyName, suffix: '', toggle: 'locale' };
    const main = scopes.flatMap((scope) =>
        actions.map((action) => standardCommand(target, value[action], action, scope)),
    );
    return [...main, ...answers.languages.flatMap((language) => languageCommands(name, language))];
}

/**
 * The commands of one language, e.g. `cSpellExt_serbian.enableCyrl` titled `Enable Serbian (Cyrillic) Spell Checker
 * Dictionary`. The ID ends with the locale's subtags after the language, or the language when there are none.
 */
export function languageCommands(name: string, language: Language): CommandConfig[] {
    return commandSet(
        { name, label: language.name, suffix: localeSuffix(language.locale), toggle: 'locale' },
        language.locale,
    );
}

/**
 * Enable and disable a word list's dictionaries, globally and in the workspace. One dictionary gets the plain IDs and
 * titles; with several, each gets its own, e.g. `cSpellExt_vim.enableVimScript` and `Enable vim-script Spell Checker
 * Dictionary`.
 * @param dictionaries - the dictionary names, e.g. `['vim']`.
 */
export function dictionaryCommands(
    config: Pick<ExtensionConfig, 'name' | 'friendlyName'>,
    dictionaries: readonly string[],
): CommandConfig[] {
    return dictionaries.flatMap((dictionary) => {
        const single = dictionaries.length === 1;
        const label = single ? config.friendlyName : dictionary;
        const suffix = single ? '' : idSuffix(dictionary);
        return commandSet({ name: config.name, label, suffix, toggle: 'dictionary' }, dictionary);
    });
}

/**
 * The fields of `package.json` a person owns. `npm install` adds the dependency, and normalizing the extension fills
 * in the rest.
 */
export function packageJson(answers: Answers): Partial<ExtensionPackageJson> {
    return {
        name: `code-spell-checker-${answers.name}`,
        version: '0.0.1',
        license: answers.license,
        icon: 'images/SpellCheck.png',
        sponsor: { url: 'https://github.com/sponsors/streetsidesoftware' },
        extensionKind: ['workspace'],
        categories: ['Linters', 'Other'],
        keywords: [answers.friendlyName, 'VS Code Extension', 'Spelling Checker', 'dictionary', 'spelling'],
        activationEvents: ['onStartupFinished'],
        qna: 'marketplace',
        capabilities: { virtualWorkspaces: true, untrustedWorkspaces: { supported: true } },
        extensionDependencies: ['streetsidesoftware.code-spell-checker'],
    };
}

const codeSpellChecker = link(
    'Code Spell Checker',
    'https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker',
);

/**
 * An `@@inject` directive, which normalizing the extension fills in. It's a paragraph of its own, because
 * inject-markdown reads only one directive from a line, and comments in the same array are written on one line.
 */
function inject(marker: string, kind: 'inject' | 'inject-table' = 'inject'): MDParagraph {
    return paragraph(comment(`@@${kind}: ${marker}`));
}

/** The starter README, with the `@@inject` sections that normalizing the extension fills in. */
export function readme(answers: Answers): string {
    const title = heading(1, displayName(answers));
    const requirements = inject(
        '../../static/requirements.md#values-file=:../../static/engines.json&values-file=:./static/cspell-ext.json',
    );
    const dictionaries = [
        heading(2, 'Dictionaries'),
        inject('./static/dictionaries.json#markdown', 'inject-table'),
        inject('../../static/dictionaries-columns.md'),
    ];
    const footer = inject('../../static/footer.md');
    const commands = [
        paragraph('Run these commands with ', inlineCode('F1'), ' or ', emphasis('View -> Command Palette...'), ':'),
        inject('./static/commands.json', 'inject-table'),
    ];
    switch (answers.kind) {
        case 'language':
            return document(
                title,
                paragraph(`Adds the ${answers.friendlyName} dictionary to `, codeSpellChecker, '.'),
                heading(2, 'Installation'),
                paragraph('After this extension is installed, it is necessary to tell the spell checker to use it.'),
                heading(3, 'Enable or Disable the Dictionary'),
                commands,
                inject('../../static/manual-settings.language.md#values-file=:./extension.config.json'),
                dictionaries,
                requirements,
                footer,
            ).toString();
        case 'wordList':
            return document(
                title,
                paragraph(`Adds the ${answers.friendlyName} dictionary to `, codeSpellChecker, '.'),
                heading(2, 'Installation'),
                heading(3, 'Enable or Disable the Dictionary'),
                commands,
                dictionaries,
                requirements,
                footer,
            ).toString();
        case 'parser':
            return document(
                title,
                paragraph(answers.description),
                heading(2, 'Installation'),
                paragraph(
                    'The parser is enabled while this extension is enabled. To disable it, use ',
                    strong('Disable'),
                    ' or ',
                    strong('Disable (Workspace)'),
                    ' on this extension in the Extensions view.',
                ),
                requirements,
                footer,
            ).toString();
    }
}

/**
 * The cspell config of the samples. For a language, it enables the locale, so the tests check the sample in the
 * language. (In an inline locale comment, text after the locales on the same line, such as an HTML comment's end, is
 * read as a locale, which breaks languages that use word segmentation, such as Thai.)
 */
export function sampleConfig(answers: Answers): Record<string, unknown> {
    return answers.kind === 'language' ? { language: `${answers.locale},en` } : {};
}
