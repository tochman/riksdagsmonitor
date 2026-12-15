/**
 * @module scripts/newsroom/publish/prepare
 * @description First step of the newsroom's publish job (US-0207, U5: BR1.1,
 * BR1.5, BR1.6, NFR4.3), run by the workflow as
 * `npx tsx scripts/newsroom/publish/prepare.ts`. It puts the run's articles
 * and their pages into the checkout. It runs the site's code on the articles'
 * text, so it gets no token; the push step, which has it, runs after this one
 * and only when this one has something to push.
 */

import { readBundle } from '../bundle/readers.js';
import type { Clock } from '../shared/clock.js';
import type { RunLogRecord } from '../shared/types.js';
import { prepareArticle } from './article.js';
import type { RunCommand } from './command.js';
import { logLine } from './console.js';
import { createGit } from './git.js';
import { isAllowedPath } from './paths.js';
import { isRunId, readRunDate, readyArticles, writePlan, type PublishArticle } from './plan.js';
import type { RunFacts } from './pull-request-text.js';
import { PublishError, makeReport, type PublishReport } from './report.js';
import { runStep, runWhenStarted, startStep, tellRunner, type StepEnvironment, type StepResult } from './step.js';

export interface PrepareRunOptions {
  runDir: string;
  /** The checkout. Files below it are written and removed, so a test names a temporary folder. */
  root: string;
  clock: Clock;
  repository?: string;
  run?: RunCommand;
}

/** How the step ended, and whether there is something to push. */
export interface PrepareResult extends StepResult {
  ready: boolean;
}

/** The output of a test double must never reach the site, so both jobs must have said that they used the real services. */
function checkOrigin({ sourcesFrom, claudeFrom }: Readonly<RunLogRecord>): void {
  if (sourcesFrom !== 'live' || claudeFrom !== 'live') throw new PublishError('stand-in');
}

/** The run date, which every path is built from. */
function runDateOf(runDir: string): string {
  let runDate: string;
  try {
    ({ runDate } = readBundle(runDir));
  } catch (error) {
    throw new PublishError('bundle', error instanceof Error ? error.name : '');
  }
  return readRunDate(runDate);
}

async function prepare(facts: RunFacts, { runDir, root, clock, run }: PrepareRunOptions): Promise<PublishReport | undefined> {
  const { record } = facts;
  const ready = readyArticles(record);
  if (ready.length === 0) {
    // A run without news is no failure, and it may have no bundle.
    const reason = record.stopReason === 'none' ? 'no article was ready' : record.stopReason;
    logLine(`nothing to publish, ${reason}`);
    return makeReport('nothing-to-publish', [], { reason });
  }
  checkOrigin(record);
  const { runId } = record;
  if (!isRunId(runId)) throw new PublishError('run-log', 'The run id is not a number.');
  const runDate = runDateOf(runDir);

  const git = createGit({ root, run, clock });
  const articles: PublishArticle[] = [];
  facts.plan = { planVersion: 1, runId, runDate, articles };
  for (const article of ready) {
    const result = await prepareArticle(article, { runDir, root, date: runDate, git });
    articles.push(result);
    logLine(`${result.documentType} ${result.status === 'prepared' ? 'prepared' : `left out, ${result.leftOutReason}`}`);
  }
  if (articles.every(({ status }) => status === 'left-out')) throw new PublishError('every-article-left-out');

  const foreign = (await git.changedFiles()).find((file) => !isAllowedPath(runDate, file));
  if (foreign !== undefined) throw new PublishError('path-not-allowed', foreign);
  writePlan(runDir, facts.plan);
  return undefined;
}

/** Runs the step on the run folder that analyse filled. */
export async function prepareRun(options: PrepareRunOptions): Promise<PrepareResult> {
  const result = await runStep(options, (facts) => prepare(facts, options));
  return { ...result, ready: result.exitCode === 0 && result.summary === undefined };
}

/** Runs the step for this process and returns its exit code. */
export async function main(env: StepEnvironment = process.env): Promise<number> {
  const { exitCode, ready } = await startStep(env, (place) => prepareRun({ ...place, root: process.cwd(), repository: env.GITHUB_REPOSITORY }));
  tellRunner(env.GITHUB_OUTPUT, `ready=${ready}\n`);
  return exitCode;
}

runWhenStarted(import.meta.url, main);
