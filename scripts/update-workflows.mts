#!/usr/bin/env node

/**
 * Update the extension lists in `.github/workflows/`: the choices in `publish.yml` and `set-prerelease.yml`, and the
 * release tags that start `publish.yml`.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import yaml from 'yaml';

import { getExtensionInfo, listExtensionRepoPaths } from '../extension-tools/api.mts';

import { format } from './lib/format.mts';
import { releaseTagPatterns } from './lib/releaseTagPatterns.mts';
import { repoRoot } from './lib/repo.mts';

const workflowsDir = path.join(repoRoot, '.github/workflows');

// Where a workflow lists the choices of its `extension` input.
const extensionOptions = 'on.workflow_dispatch.inputs.extension.options';

// A fixed locale, so the order doesn't depend on the machine.
const intl = new Intl.Collator('en');

async function main(): Promise<void> {
    const repoPaths = (await listExtensionRepoPaths()).sort(intl.compare);

    const extensions = await Promise.all(repoPaths.map((repoPath) => getExtensionInfo(repoPath)));
    const tagPatterns = releaseTagPatterns(extensions.map(({ packageName }) => packageName)).sort(intl.compare);

    await updateWorkflow('publish.yml', (doc) => {
        // Publish takes the repo path, e.g. `extensions/swedish`.
        setList(doc, extensionOptions, ['all', ...repoPaths]);
        setList(doc, 'on.push.tags', tagPatterns, 'QUOTE_DOUBLE');
    });

    await updateWorkflow('set-prerelease.yml', (doc) => {
        // Set Prerelease takes the name, e.g. `swedish`.
        setList(
            doc,
            extensionOptions,
            repoPaths.map((repoPath) => path.posix.basename(repoPath)),
        );
    });
}

/**
 * Change a workflow file, and keep its comments.
 *
 * @param workflowFile - file name in `.github/workflows`
 * @param update - changes the parsed workflow
 */
async function updateWorkflow(workflowFile: string, update: (doc: yaml.Document) => void): Promise<void> {
    const workflow = path.join(workflowsDir, workflowFile);
    const doc = yaml.parseDocument(await fs.readFile(workflow, 'utf8'));
    update(doc);
    await fs.writeFile(workflow, await format(workflow, doc.toString({ lineWidth: 120 })));
}

/**
 * Replace the values of a list in a workflow.
 *
 * @param doc - the workflow
 * @param keyPath - the list's keys, joined with dots
 * @param values - the new values, in order
 * @param quotes - how to write the values
 */
function setList(doc: yaml.Document, keyPath: string, values: string[], quotes: yaml.Scalar.Type = 'PLAIN'): void {
    const list = doc.getIn(keyPath.split('.'));
    assertYAMLSeq(list);

    list.items = values.map((value) => {
        const item = new yaml.Scalar(value);
        item.type = quotes;
        return item;
    });
    list.flow = false;
}

function assertYAMLSeq(value: unknown): asserts value is yaml.YAMLSeq<yaml.Scalar> {
    if (!(value instanceof yaml.YAMLSeq)) {
        throw new Error('Expected a YAMLSeq');
    }
}

await main();
