/**
 * @module lighthouse-batch-cli
 * @description Entry point for the Lighthouse batch
 * (`npm run lighthouse:batch -- --sample | --all [--baseline] [--strict]`).
 * The implementation lives in `scripts/lighthouse-batch/`; this shim only
 * runs the CLI and sets the exit code.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from './lighthouse-batch/index.js';

export { runCli } from './lighthouse-batch/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  runCli(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    },
  );
}
