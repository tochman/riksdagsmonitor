/**
 * @module scripts/newsroom/publish/step
 * @description What both steps of the publish job share (US-0207, U5: NFR8.2,
 * NFR8.5): the run log is open while a step works, how the job ended is
 * written down on every exit, and the job summary is made from it.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { installProcessGuard } from '../run-log/process-guard.js';
import { safeConsole } from '../run-log/redact.js';
import { RunLogFormatError, RunLogVersionError, withRunLog, writeRunLogError } from '../run-log/run-log.js';
import { isoNow, systemClock, type Clock } from '../shared/clock.js';
import { logLine } from './console.js';
import { renderJobSummary, type RunFacts } from './pull-request-text.js';
import { PublishError, errorText, failedReport, type PublishReport } from './report.js';

/** A step's environment; the push step removes the token from it. */
export type StepEnvironment = Record<string, string | undefined>;

export interface StepOptions {
  runDir: string;
  clock: Clock;
  /** `owner/name`. */
  repository?: string;
}

/** How a step ended. */
export interface StepResult {
  exitCode: 0 | 1;
  /** Markdown for the job summary; missing when the next step goes on. */
  summary?: string;
}

/** The run log's own errors, in words for the maintainer. */
function readable(error: unknown): unknown {
  return error instanceof RunLogFormatError || error instanceof RunLogVersionError ? new PublishError('run-log', error.message) : error;
}

/**
 * Runs a step with the run log open. The body adds to the facts what it
 * learns, and returns how the job ended, or nothing when the next step goes
 * on. An error is written down like any other end.
 */
export async function runStep({ runDir, clock, repository }: StepOptions, body: (facts: RunFacts) => Promise<PublishReport | undefined>): Promise<StepResult> {
  const known: { facts?: RunFacts } = {};
  const failure = (error: unknown): PublishReport => failedReport(error, known.facts?.plan?.articles ?? []);
  try {
    const report = await withRunLog({ runDir, job: 'publish', clock }, async (log) => {
      const facts: RunFacts = { record: log.record, repository };
      known.facts = facts;
      try {
        const ended = await body(facts);
        if (ended !== undefined) log.setFields({ publish: ended });
        return ended;
      } catch (error) {
        log.setFields({ publish: failure(error) });
        throw error;
      }
    });
    return report === undefined ? { exitCode: 0 } : { exitCode: 0, summary: renderJobSummary(known.facts, report) };
  } catch (caught) {
    const error = readable(caught);
    logLine(errorText(error));
    return { exitCode: 1, summary: renderJobSummary(known.facts, failure(error), error) };
  }
}

/** Appends to a file that GitHub's runner reads; outside of it there is none. */
export function tellRunner(file: string | undefined, text: string): void {
  if (file !== undefined && file !== '') fs.appendFileSync(file, text);
}

/** Runs a step for this process: the folder must be named, and the summary is handed over. */
export async function startStep<T extends StepResult>(env: StepEnvironment, step: (place: { runDir: string; clock: Clock }) => Promise<T>): Promise<T> {
  const clock = systemClock;
  const runDir = env.NEWSROOM_RUN_DIR ?? '';
  // No default, so a run by hand cannot publish by accident.
  if (runDir === '') throw new Error('NEWSROOM_RUN_DIR is not set');
  installProcessGuard({
    onFatal: (errorType) => writeRunLogError(runDir, { job: 'publish', at: isoNow(clock), errorType }),
  });
  const result = await step({ runDir, clock });
  if (result.summary !== undefined) tellRunner(env.GITHUB_STEP_SUMMARY, result.summary);
  return result;
}

/** Runs `main` when the module at `url` is what Node was started with. */
export function runWhenStarted(url: string, main: () => Promise<number>): void {
  const entry = process.argv[1];
  if (entry === undefined || url !== pathToFileURL(path.resolve(entry)).href) return;
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      safeConsole.error(`newsroom publish failed: ${error instanceof Error ? error.message : 'non-error'}`);
      process.exit(1);
    },
  );
}
