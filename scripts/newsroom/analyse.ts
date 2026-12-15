/**
 * @module scripts/newsroom/analyse
 * @description Entry point of the newsroom's analyse job (US-0207, U4:
 * NFR3.4, NFR4.5, NFR8.5), run by the workflow as
 * `npx tsx scripts/newsroom/analyse.ts`. It installs U1's process guard, runs
 * the job on the run folder that collect filled, appends the job summary to
 * `GITHUB_STEP_SUMMARY` and ends with the job's exit code.
 *
 * `NEWSROOM_RUN_DIR` is required. There is no default, so a run by hand
 * cannot write into the published articles by accident.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { runAnalyseJob } from './analyse/job.js';
import { createGateway } from './claude/client.js';
import { installProcessGuard } from './run-log/process-guard.js';
import { safeConsole } from './run-log/redact.js';
import { writeRunLogError } from './run-log/run-log.js';
import { isoNow, systemClock } from './shared/clock.js';

/** The workflow's run attempt; a value that is no number must not pass for a first attempt. */
function runAttemptOf(value: string | undefined): number {
  if (value === undefined || value === '') return 1;
  const attempt = Number(value);
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error('GITHUB_RUN_ATTEMPT is not a number from 1');
  return attempt;
}

/** Runs the job for this process and returns its exit code. */
export async function main(env: Readonly<Record<string, string | undefined>> = process.env): Promise<number> {
  const clock = systemClock;
  const runDir = env.NEWSROOM_RUN_DIR ?? '';
  if (runDir === '') throw new Error('NEWSROOM_RUN_DIR is not set');
  const runAttempt = runAttemptOf(env.GITHUB_RUN_ATTEMPT);
  installProcessGuard({
    onFatal: (errorType) => writeRunLogError(runDir, { job: 'analyse', at: isoNow(clock), errorType }),
  });
  const result = await runAnalyseJob({ runDir, clock, runAttempt, createGateway });
  if (env.GITHUB_STEP_SUMMARY !== undefined && env.GITHUB_STEP_SUMMARY !== '') fs.appendFileSync(env.GITHUB_STEP_SUMMARY, result.summary);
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
      safeConsole.error(`newsroom analyse failed: ${error instanceof Error ? error.message : 'non-error'}`);
      process.exit(1);
    },
  );
}
