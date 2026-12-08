/**
 * @module check-interface-text
 * @description Entry point for the interface-text checks
 * (`npm run check:interface-text [-- --release]`). The implementation
 * lives in `scripts/interface-text/`; this shim only runs the CLI and sets
 * the exit code.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from './interface-text/cli.js';

export { runCli } from './interface-text/cli.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = runCli(process.argv.slice(2));
}
