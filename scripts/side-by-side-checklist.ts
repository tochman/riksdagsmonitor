/**
 * @module side-by-side-checklist-cli
 * @description Entry point for the side-by-side checklist
 * (`npm run side-by-side`). The implementation lives in
 * `scripts/side-by-side-checklist/`; this shim only runs the CLI and sets
 * the exit code.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from './side-by-side-checklist/index.js';

export { runCli } from './side-by-side-checklist/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = runCli(process.argv.slice(2));
}
