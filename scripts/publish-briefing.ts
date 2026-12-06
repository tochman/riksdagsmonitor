/**
 * @module Scripts/PublishBriefing
 * @description Publish the weekly briefing (unit U7, US8.5), run by the
 * manually dispatched `.github/workflows/publish-briefing.yml`. Shim over
 * `scripts/publish-briefing/`.
 *
 * Run: `npx tsx scripts/publish-briefing.ts --file <markdown> --week <YYYY-Www>`
 * with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
 * `EMAIL_FROM` and `SITE_ORIGIN` set. Exit status: 0 every delivery
 * succeeded, 2 some failed (logged), 1 nothing published.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nodeIo } from './send-alerts/cli.js';
import { runPublishBriefingCli } from './publish-briefing/index.js';

export * from './publish-briefing/index.js';

if (process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  process.exitCode = await runPublishBriefingCli(process.argv.slice(2), nodeIo());
}
