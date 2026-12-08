/**
 * @module Scripts/SendAlerts
 * @description Nightly saved-search alerts (unit U7, US8.12), run by
 * `.github/workflows/nightly-alerts.yml` at 05:00 UTC. Shim over
 * `scripts/send-alerts/`: the job is in `index.ts`, the command line in
 * `cli.ts`.
 *
 * Run: `npx tsx scripts/send-alerts.ts [--index data/search-index.json]`
 * with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
 * `EMAIL_FROM` and `SITE_ORIGIN` set. Exit status: 0 all sent, 2 some
 * deliveries failed (logged), 1 not run.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nodeIo, runSendAlertsCli } from './send-alerts/cli.js';

export * from './send-alerts/index.js';
export * from './send-alerts/cli.js';

if (process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  process.exitCode = await runSendAlertsCli(process.argv.slice(2), nodeIo());
}
