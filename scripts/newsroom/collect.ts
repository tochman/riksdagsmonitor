/**
 * @module scripts/newsroom/collect
 * @description Entry point of the newsroom's collect job (US-0207, U2:
 * FR1.1, NFR4.1, NFR4.6, NFR8.4), run by the workflow as
 * `npx tsx scripts/newsroom/collect.ts`. Before anything else it installs
 * U1's process guard and the guarded fetch, so every client built after it
 * reaches only the allowed hosts. It then runs the collect job, appends the
 * job summary to `GITHUB_STEP_SUMMARY` and ends with the job's exit code.
 *
 * The run folder is `NEWSROOM_RUN_DIR`, or `analysis/daily/<run date>` by
 * default; the run id is `GITHUB_RUN_ID`, or a local id when run by hand.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { createCollectClients } from './collect/clients.js';
import { runCollectJob } from './collect/collector.js';
import { installGuardedFetch } from './collect/guarded-fetch.js';
import { stockholmDate } from './collect/run-request.js';
import { installProcessGuard } from './run-log/process-guard.js';
import { safeConsole } from './run-log/redact.js';
import { writeRunLogError } from './run-log/run-log.js';
import { isoNow, systemClock } from './shared/clock.js';

/** Runs the job for this process and returns its exit code. */
export async function main(env: Readonly<Record<string, string | undefined>> = process.env): Promise<number> {
  const clock = systemClock;
  const runDir = env.NEWSROOM_RUN_DIR !== undefined && env.NEWSROOM_RUN_DIR !== ''
    ? env.NEWSROOM_RUN_DIR
    : path.join('analysis', 'daily', stockholmDate(clock.now()));
  installProcessGuard({
    onFatal: (errorType) => writeRunLogError(runDir, { job: 'collect', at: isoNow(clock), errorType }),
  });
  installGuardedFetch();
  fs.mkdirSync(runDir, { recursive: true });

  const result = await runCollectJob({
    runDir,
    runId: env.GITHUB_RUN_ID !== undefined && env.GITHUB_RUN_ID !== '' ? env.GITHUB_RUN_ID : `local-${clock.now()}`,
    env,
    clock,
    clients: createCollectClients(),
    origin: createCollectClients.origin,
  });
  if (env.GITHUB_STEP_SUMMARY !== undefined && env.GITHUB_STEP_SUMMARY !== '') fs.appendFileSync(env.GITHUB_STEP_SUMMARY, result.summary);
  safeConsole.info(`newsroom collect: ${result.report.outcome}${result.report.reason === undefined ? '' : ` (${result.report.reason})`}`);
  return result.exitCode;
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(path.resolve(entry)).href;
}

if (isDirectExecution()) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      safeConsole.error(`newsroom collect failed: ${error instanceof Error ? error.name : 'non-error'}`);
      process.exit(1);
    },
  );
}
