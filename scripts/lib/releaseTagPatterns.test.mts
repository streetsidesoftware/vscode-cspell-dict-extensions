import assert from 'node:assert/strict';
import { test } from 'node:test';

import { releaseTagPatterns } from './releaseTagPatterns.mts';

test('one pattern covers the extensions with the shared prefix', () => {
    assert.deepEqual(releaseTagPatterns(['code-spell-checker-thai', 'code-spell-checker-swedish']), [
        'code-spell-checker-*@*',
    ]);
});

test('each other extension gets a pattern of its own', () => {
    assert.deepEqual(releaseTagPatterns(['avro', 'code-spell-checker-thai', 'hunspell']), [
        'avro@*',
        'code-spell-checker-*@*',
        'hunspell@*',
    ]);
});
