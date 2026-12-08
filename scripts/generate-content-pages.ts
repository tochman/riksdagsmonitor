/**
 * @module Infrastructure/GenerateContentPages
 * @description Entry point for the content-page generator (ContentPages, U4):
 * `npx tsx scripts/generate-content-pages.ts` writes the privacy page in
 * English and Swedish (`privacy.html`, `privacy_sv.html`) and the open-data
 * page (`open-data/index.html`). The implementation lives in
 * `scripts/generate-content-pages/`; this shim only runs the CLI and
 * re-exports its public surface.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runGenerateContentPages } from './generate-content-pages/cli.js';

export * from './generate-content-pages/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = runGenerateContentPages();
}
