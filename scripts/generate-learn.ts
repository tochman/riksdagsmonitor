/**
 * @module Infrastructure/GenerateLearn
 * @description Entry point for the Learn generator (LearnSection, U4):
 * `npx tsx scripts/generate-learn.ts` validates the lessons in
 * `content/learn/{en,sv}.json` against the ballot data and writes
 * `learn/index.html` and one page per lesson and language. The
 * implementation lives in `scripts/generate-learn/`; this shim only runs the
 * CLI and re-exports its public surface.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runGenerateLearn } from './generate-learn/cli.js';

export * from './generate-learn/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = runGenerateLearn();
}
