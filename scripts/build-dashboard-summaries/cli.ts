/**
 * @module Scripts/BuildDashboardSummaries/Cli
 * @description The command-line run of the dashboard summaries step (U5,
 * Step 17a): builds and writes the summaries, logs one line per file, and
 * returns the exit code (0 written, 1 failed with the reason and the file
 * named).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDashboardSummaries, type BuildDashboardSummariesOptions } from './build.js';
import { DashboardSummaryBuildError } from './module-api.js';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The repository's own CIA data directory and summary folder. */
export const DEFAULT_OPTIONS: BuildDashboardSummariesOptions = {
  ciaDir: join(REPO_ROOT, 'cia-data'),
  outDir: join(REPO_ROOT, 'cia-data', 'summaries'),
};

/** Run the step; returns the process exit code. */
export function main(options: BuildDashboardSummariesOptions = DEFAULT_OPTIONS): number {
  const log = options.log ?? { info: console.log, error: console.error };
  try {
    for (const written of buildDashboardSummaries(options)) {
      log.info(`[dashboard-summaries] ${written.file}: ${written.rows} rows (${written.bytes} bytes) → ${options.outDir}`);
    }
    return 0;
  } catch (error) {
    if (!(error instanceof DashboardSummaryBuildError)) throw error;
    log.error(`[dashboard-summaries] build failed: ${error.message}`);
    return 1;
  }
}
