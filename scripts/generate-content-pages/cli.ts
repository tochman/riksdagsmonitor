/**
 * @module Infrastructure/GenerateContentPages/Cli
 * @description Command-line runner for the content-page generator: writes
 * `privacy.html`, `privacy_sv.html` and `open-data/index.html` (U4), and
 * `subscribe/index.html` and `account/index.html` (U6), and the five
 * `members/**\/index.html` pages and `sign-in/index.html` (U8), and one
 * profile page per current member and minister under `profiles/` (US-0106
 * U2, from the profile index the dashboard data builder writes), at the
 * repository root. Exits 1 with the reason when `cia-data/` or the profile
 * index is missing, or a profile record cannot be rendered.
 *
 * The open-data page shows the build date as each file's "Last updated"
 * (US-0405 U8, Refined Mockups Q2): the runner passes the day of the build,
 * from `SOURCE_DATE_EPOCH` when it is set (reproducible builds) and
 * otherwise today, in UTC.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { join } from 'node:path';

import { generateBillingPages } from './account.js';
import { generateMembersPages } from './members.js';
import { generateContentPages, type GenerateContentPagesOptions } from './privacy.js';
import { generateProfilePages } from './profiles.js';

const ROOT = join(import.meta.dirname, '..', '..');

/**
 * Where the runner reads and writes; the build date is passed on its own.
 * `profilesDir` holds the profile index and roles (US-0106 U2);
 * `<dataDir>/summaries` by default, where the dashboard data builder writes them.
 */
export type ContentPagesPaths = Omit<GenerateContentPagesOptions, 'buildDate'> & { readonly profilesDir?: string };

/** Default paths: the repository root and its `cia-data/`. */
export const CONTENT_PAGES_PATHS: ContentPagesPaths = { outDir: ROOT, dataDir: join(ROOT, 'cia-data') };

/**
 * The build's date as `YYYY-MM-DD` in UTC: from `SOURCE_DATE_EPOCH`
 * (seconds) when it is a whole number, otherwise from `now`.
 */
export function buildDateFor(env: Readonly<Record<string, string | undefined>>, now: Date = new Date()): string {
  const epoch = env['SOURCE_DATE_EPOCH'];
  const when = epoch !== undefined && /^\d+$/.test(epoch) ? new Date(Number(epoch) * 1000) : now;
  return when.toISOString().slice(0, 10);
}

/** Run the generator and return the exit code. */
export function runGenerateContentPages(
  paths: ContentPagesPaths = CONTENT_PAGES_PATHS,
  buildDate: string = buildDateFor(process.env),
): number {
  try {
    const written = [
      ...generateContentPages({ outDir: paths.outDir, dataDir: paths.dataDir, buildDate }),
      ...generateBillingPages(paths.outDir),
      ...generateMembersPages(paths.outDir),
      ...generateProfilePages({ outDir: paths.outDir, profilesDir: paths.profilesDir ?? join(paths.dataDir, 'summaries') }),
    ];
    console.log(`generate-content-pages: wrote ${written.length} pages`);
    return 0;
  } catch (error: unknown) {
    console.error(`generate-content-pages: ${(error as Error).message}`);
    return 1;
  }
}
