/**
 * @module Scripts/BuildMembersContent
 * @description Nightly members' content (unit U8, US8.6, US8.11), run by
 * `.github/workflows/nightly-members-content.yml` at 04:30 UTC. Shim over
 * `scripts/build-members-content/`: the job is in `index.ts`, the command
 * line in `cli.ts`.
 *
 * Run: `npx tsx scripts/build-members-content.ts [--cia-dir cia-data]` with
 * `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set. Exit status: 0 all
 * uploaded, 2 some members or uploads failed (named), 1 not run.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nodeIo, runBuildMembersContentCli } from './build-members-content/cli.js';

export * from './build-members-content/index.js';
export * from './build-members-content/cli.js';

if (process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  process.exitCode = await runBuildMembersContentCli(process.argv.slice(2), nodeIo());
}
