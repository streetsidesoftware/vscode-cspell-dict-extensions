#!/usr/bin/env node

/**
 * Print the extension directories as a JSON array on one line, i.e. `["extensions/ancient-greek",...]`.
 */

import { listExtensionRepoPaths } from '../extension-tools/api-node-only.mts';

console.log(JSON.stringify(await listExtensionRepoPaths()));
