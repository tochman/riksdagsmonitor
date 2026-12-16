/**
 * @module scripts/newsroom/weekly-review
 * @description Entry point of the weekly review (US-0209: FR8.1, FR8.4), run
 * by its own workflow as `npx tsx scripts/newsroom/weekly-review.ts`. It
 * reads the published articles of the week in `NEWSROOM_WEEK` from the
 * checkout, and writes its report to `NEWSROOM_RUN_DIR` and to the run's page.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { createGateway } from './claude/client.js';
import { runWeeklyReview } from './review/weekly/job.js';
import { installProcessGuard } from './run-log/process-guard.js';
import { safeConsole } from './run-log/redact.js';
import { systemClock } from './shared/clock.js';

/** Runs the job for this process and returns its exit code. */
export async function main(env: Readonly<Record<string, string | undefined>> = process.env): Promise<number> {
  const runDir = env.NEWSROOM_RUN_DIR ?? '';
  // No default, so a run by hand cannot write into the published articles by accident.
  if (runDir === '') throw new Error('NEWSROOM_RUN_DIR is not set');
  installProcessGuard({
    // There is no run log to write to; the guard itself prints the error's type and ends the job.
    onFatal: () => undefined,
  });
  const result = await runWeeklyReview({ root: process.cwd(), runDir, week: env.NEWSROOM_WEEK ?? '', clock: systemClock, createGateway });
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
      safeConsole.error(`newsroom weekly review failed: ${error instanceof Error ? error.message : 'non-error'}`);
      process.exit(1);
    },
  );
}
