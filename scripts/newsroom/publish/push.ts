/**
 * @module scripts/newsroom/publish/push
 * @description Second step of the newsroom's publish job (US-0207, U5: BR3.1
 * to BR3.5, NFR3.3, NFR4.3), run by the workflow as
 * `npx tsx scripts/newsroom/publish/push.ts`. It commits what the first step
 * prepared, pushes it to the date's branch, and opens or updates the date's
 * one pull request, as a draft when a review asks for it (US-0209). It holds the token, so it loads no package and none of
 * the code that handles an article's text. Started again after a failure, it
 * ends in the same place.
 */

import { readArticleOutcomes, type ArticleType } from '../analyse/outcome.js';
import { needsDraft } from '../review/outcome.js';
import { setRedactionSecret } from '../run-log/redact.js';
import type { Clock } from '../shared/clock.js';
import type { RunLogRecord } from '../shared/types.js';
import type { RunCommand } from './command.js';
import { logLine } from './console.js';
import { SIGNED_OFF_BY, authorizationHeader, createGit, encodedToken, keepArticles } from './git.js';
import { createGitHub, type GitHub, type OpenPullRequest, type PullRequestText } from './github.js';
import { isAllowedPath } from './paths.js';
import { readPlan, readyArticles, type PublishPlan } from './plan.js';
import { composeBody, draftState, pullRequestTitle, renderRunSection, type RunFacts } from './pull-request-text.js';
import { PublishError, makeReport, type PublishReport } from './report.js';
import { runStep, runWhenStarted, startStep, type StepEnvironment, type StepResult } from './step.js';

export interface PushRunOptions {
  runDir: string;
  /** The checkout with the prepared articles; a test names a temporary folder. */
  root: string;
  clock: Clock;
  /** `owner/name`. */
  repository: string;
  token: string;
  run?: RunCommand;
}

/** The first step's plan, when it belongs to this run and names only articles that analyse finished. */
function checkedPlan(runDir: string, record: Readonly<RunLogRecord>): PublishPlan {
  const plan = readPlan(runDir);
  const ready = new Map(readyArticles(record).map(({ documentType, articleId }) => [documentType, articleId]));
  if (plan.runId !== record.runId
    || plan.articles.some(({ documentType, articleId }) => ready.get(documentType) !== articleId)
    || plan.articles.every(({ status }) => status === 'left-out')) throw new PublishError('plan-file');
  return plan;
}

/** Only types, the date and the run: no text from outside reaches the history of the repository. */
const commitMessage = (date: string, types: readonly ArticleType[], runId: string): string => (
  `Newsroom articles of ${date}: ${types.join(', ')}\n\nRun ${runId}\n\n${SIGNED_OFF_BY}\n`
);

/** What is to be saved, and whether the reviews ask for a draft. */
interface Saving {
  date: string;
  runId: string;
  before: OpenPullRequest | undefined;
  wantsDraft: boolean;
  /** The text below what the pull request already says, with how the draft went. */
  textFor: (existing: string, draft: RunFacts['draft']) => PullRequestText;
}

/** True when an article that this run puts in the pull request has an A finding or lacks a review (US-0209: FR5.1, FR5.2). */
function wantsDraft(record: Readonly<RunLogRecord>, { articles }: PublishPlan): boolean {
  const prepared = new Set(articles.filter(({ status }) => status === 'prepared').map(({ articleId }) => articleId));
  return readArticleOutcomes(record).some(({ articleId, reviews }) => prepared.has(articleId) && needsDraft(reviews));
}

const isRefusedDraft = (error: unknown): boolean => error instanceof PublishError && error.code === 'pull-request-draft';

/** Opens the pull request. A draft that GitHub refuses is opened as an ordinary one with a warning, and fails the job (FR5.5). */
async function openNew(github: GitHub, { date, wantsDraft: draft, textFor }: Saving): Promise<number> {
  if (!draft) return (await github.openPullRequest(date, textFor('', undefined))).number;
  let opened: { number: number; draft: boolean };
  try {
    opened = await github.openPullRequest(date, { ...textFor('', 'asked'), draft });
  } catch (error) {
    if (isRefusedDraft(error)) await github.openPullRequest(date, textFor('', 'refused'));
    throw error;
  }
  if (opened.draft) return opened.number;
  await github.updatePullRequest(opened.number, textFor('', 'refused'));
  throw new PublishError('pull-request-draft');
}

/**
 * Updates the open pull request, as a draft when the reviews ask for one.
 * When its text already has this run, the job is being repeated and the
 * maintainer may have marked it ready, so it is left alone (FR5.4), unless
 * the text says that GitHub still owes the draft.
 */
async function updateOpen(github: GitHub, now: OpenPullRequest, { runId, wantsDraft: draft, textFor }: Saving): Promise<number> {
  let refusal: unknown;
  if (draft && !now.draft && draftState(now.body, runId) !== 'settled') {
    try {
      await github.convertToDraft(now.nodeId);
    } catch (error) {
      refusal = error;
    }
  }
  const asked = refusal === undefined ? 'asked' : 'refused';
  await github.updatePullRequest(now.number, textFor(now.body, draft ? asked : undefined));
  if (refusal !== undefined) throw refusal;
  return now.number;
}

/**
 * Opens the pull request or updates it. It is looked up again, because the
 * maintainer may have edited its text or closed it since the step began.
 */
async function savePullRequest(github: GitHub, saving: Saving): Promise<{ outcome: 'opened' | 'updated'; pullRequest: number }> {
  const { date, before } = saving;
  let now: OpenPullRequest | undefined;
  try {
    now = await github.findPullRequest(date);
  } catch (error) {
    // The message of a failed read says that nothing was pushed, which is no longer true here.
    if (error instanceof PublishError && error.code !== 'branch-read') throw error;
    throw new PublishError(before === undefined ? 'pull-request-open' : 'pull-request-update', 'GitHub could not be read.');
  }
  if (now === undefined) return { outcome: 'opened', pullRequest: await openNew(github, saving) };
  return { outcome: 'updated', pullRequest: await updateOpen(github, now, saving) };
}

async function push(facts: RunFacts, { runDir, root, clock, repository, token, run }: PushRunOptions): Promise<PublishReport> {
  if (token === '' || repository === '') throw new PublishError('no-token');
  const github = createGitHub({ repository, token, run, clock });
  const git = createGit({ root, token, run, clock });
  const plan = checkedPlan(runDir, facts.record);
  facts.plan = plan;
  const { runDate, runId } = plan;
  const prepared = plan.articles.filter(({ status }) => status === 'prepared').map(({ documentType }) => documentType);

  const tip = await git.remoteTip(runDate);
  const before = await github.findPullRequest(runDate);
  // A branch without an open pull request is a leftover, and is replaced whole.
  if (tip !== undefined && before !== undefined) {
    facts.changes = await keepArticles(git, { date: runDate, prepared, base: await github.commonCommit(tip), tip });
  }
  const files = await git.changedFiles();
  const foreign = files.find((file) => !isAllowedPath(runDate, file));
  if (foreign !== undefined) throw new PublishError('path-not-allowed', foreign);
  await git.commit(files, commitMessage(runDate, prepared, runId));
  await git.push(runDate, tip);

  const kept = facts.changes?.kept.length ?? 0;
  const { outcome, pullRequest } = await savePullRequest(github, {
    date: runDate,
    runId,
    before,
    wantsDraft: wantsDraft(facts.record, plan),
    textFor: (existing, draft) => {
      // Kept in the facts, so that the job summary says the same as the pull request.
      facts.draft = draft;
      return {
        title: pullRequestTitle(runDate, prepared.length + kept),
        body: composeBody(existing, { runId, render: (shorten) => renderRunSection(facts, shorten) }),
      };
    },
  });
  logLine(`pull request ${pullRequest} ${outcome} (${prepared.length} ${prepared.length === 1 ? 'article' : 'articles'}, ${kept} kept)`);
  return makeReport(outcome, plan.articles, { pullRequest });
}

/** Runs the step on what the first one prepared. */
export function pushRun(options: PushRunOptions): Promise<StepResult> {
  const { runDir, clock, repository, token } = options;
  if (token !== '') setRedactionSecret(token, encodedToken(token), authorizationHeader(token));
  return runStep({ runDir, clock, ...(repository === '' ? {} : { repository }) }, (facts) => push(facts, options));
}

/** Runs the step for this process and returns its exit code. */
export async function main(env: StepEnvironment = process.env): Promise<number> {
  const { GH_TOKEN: token = '', GITHUB_REPOSITORY: repository = '' } = env;
  // From here only the commands that talk to GitHub are given the token.
  delete env.GH_TOKEN;
  const { exitCode } = await startStep(env, (place) => pushRun({ ...place, root: process.cwd(), repository, token }));
  return exitCode;
}

runWhenStarted(import.meta.url, main);
