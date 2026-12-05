/**
 * @module Infrastructure/GenerateHomepage
 * @description Entry point for the homepage generator (HomePage, U4):
 * `npx tsx scripts/generate-homepage.ts` writes the Direction A `<main>` of
 * `index.html` between its two markers. The implementation lives in
 * `scripts/generate-homepage/`; this shim only runs the CLI and re-exports
 * its public surface.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runGenerateHomepage } from './generate-homepage/cli.js';

export * from './generate-homepage/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = runGenerateHomepage();
}
