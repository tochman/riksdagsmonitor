/**
 * @module Infrastructure/BuildDashboardSummaries
 * @description Entry point for the dashboard summaries step (prebuild, U5,
 * Step 17a): `npx tsx scripts/build-dashboard-summaries.ts` writes
 * `cia-data/summaries/{government-alignment,close-votes,attendance}.csv`, the
 * small CSVs those three dashboards load instead of the 14 MB ballot export,
 * and (Step 17b) `committee-workload.csv` and `attendance-members.csv`, which
 * replace the 11 MB committee decisions and the 60-column member export.
 * The implementation lives in `scripts/build-dashboard-summaries/`; this shim
 * only runs the CLI and re-exports its public surface.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { main } from './build-dashboard-summaries/cli.js';

export * from './build-dashboard-summaries/index.js';

const isEntryPoint = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  process.exitCode = main();
}
