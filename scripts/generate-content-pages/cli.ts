/**
 * @module Infrastructure/GenerateContentPages/Cli
 * @description Command-line runner for the content-page generator: writes
 * `privacy.html`, `privacy_sv.html` and `open-data/index.html` (U4), and
 * `subscribe/index.html` and `account/index.html` (U6), and the five
 * `members/**\/index.html` pages and `sign-in/index.html` (U8), at the
 * repository root. Exits 1 with the reason when `cia-data/` is missing.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { join } from 'node:path';

import { generateBillingPages } from './account.js';
import { generateMembersPages } from './members.js';
import { generateContentPages, type GenerateContentPagesOptions } from './privacy.js';

const ROOT = join(import.meta.dirname, '..', '..');

/** Default paths: the repository root and its `cia-data/`. */
export const CONTENT_PAGES_PATHS: GenerateContentPagesOptions = { outDir: ROOT, dataDir: join(ROOT, 'cia-data') };

/** Run the generator and return the exit code. */
export function runGenerateContentPages(paths: GenerateContentPagesOptions = CONTENT_PAGES_PATHS): number {
  try {
    const written = [...generateContentPages(paths), ...generateBillingPages(paths.outDir), ...generateMembersPages(paths.outDir)];
    console.log(`generate-content-pages: wrote ${written.length} pages`);
    return 0;
  } catch (error: unknown) {
    console.error(`generate-content-pages: ${(error as Error).message}`);
    return 1;
  }
}
