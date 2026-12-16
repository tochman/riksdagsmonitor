/**
 * @module scripts/newsroom/review/weekly/job
 * @description The weekly review (US-0209: FR8.2 to FR8.7, NFR2): reads a
 * week's published articles, makes one Claude call under its own ceiling, and
 * shows the report with its cost. It changes nothing in the repository. Every
 * end is written to `weekly-review.json`, and a week that was not reviewed
 * never looks like one without findings.
 */

import fs from 'node:fs';
import path from 'node:path';

import { markdownCell } from '../../analyse/summary.js';
import { BudgetGuard } from '../../budget/budget-guard.js';
import type { ClaudeGateway } from '../../claude/gateway.js';
import { JOB_DEADLINE_MS, WEEKLY_CEILING_MICROS } from '../../claude/limits.js';
import { loadPriceTable } from '../../claude/prices.js';
import { foldJournal, openJournal } from '../../run-log/journal.js';
import { safeConsole } from '../../run-log/redact.js';
import { deriveTotals } from '../../run-log/run-log.js';
import type { Clock } from '../../shared/clock.js';
import { originOf, type Origin } from '../../shared/origin.js';
import type { CostTotal, StopReason } from '../../shared/types.js';
import { readWeeklyGuide } from '../guides.js';
import { callFailure } from '../report.js';
import { readWeekArticles, type WeekArticles } from './articles.js';
import { buildWeeklyRequest, readWeeklyReport, type WeeklyKind, type WeeklyReport } from './report.js';
import { WeekError, weekDates } from './week.js';

/** The report's file name in the run folder. */
export const WEEKLY_REPORT_FILE = 'weekly-review.json';

/** One article alone has nothing to be compared with. */
const MIN_ARTICLES = 2;

/** What a gateway is built from. */
interface GatewayParts {
  guard: BudgetGuard;
  clock: Clock;
  stopReason: () => StopReason;
}

/** What the job needs. */
export interface WeeklyReviewOptions {
  /** The checkout with the published articles. */
  root: string;
  runDir: string;
  /** Such as 2026-W51; anything else ends the job before it costs something. */
  week: string;
  clock: Clock;
  /** Called only when there is something to read; the real one carries `origin: 'live'`. */
  createGateway: ((parts: GatewayParts) => Pick<ClaudeGateway, 'callClaude'>) & { origin?: 'live' };
  /** Takes the job's log lines. */
  info?: (line: string) => void;
}

/** How the job ended. */
export interface WeeklyReviewResult {
  exitCode: 0 | 1;
  /** Markdown for the run's page. */
  summary: string;
}

/** How the review of the week went. */
type Ending =
  | { status: 'reported'; report: WeeklyReport }
  | { status: 'too-few-articles' | 'failed'; reason: string };

/** Makes the one call. A week that is too large is refused whole by the gateway, and never cut (FR8.6). */
async function readWeek({ articles }: WeekArticles, { runDir, week, clock, createGateway }: WeeklyReviewOptions): Promise<Ending> {
  if (articles.length < MIN_ARTICLES) {
    return { status: 'too-few-articles', reason: `The week has ${articles.length} ${articles.length === 1 ? 'article' : 'articles'}, and at least two are needed for a comparison. No call was made to Claude.` };
  }
  const request = buildWeeklyRequest(readWeeklyGuide(), week, articles);
  const prices = loadPriceTable();
  const journal = openJournal(runDir);
  try {
    let stop: StopReason = 'none';
    const guard = new BudgetGuard({
      prices, journal, clock, deadline: clock.now() + JOB_DEADLINE_MS, ceilingMicros: WEEKLY_CEILING_MICROS, onStop: (reason) => { stop = reason; },
    });
    const result = await createGateway({ guard, clock, stopReason: () => stop }).callClaude('weekly-review', 'weekly-reader', undefined, request);
    if (!result.ok) return { status: 'failed', reason: callFailure(result.outcome) };
    const read = readWeeklyReport(result.text, articles);
    return read.ok ? { status: 'reported', report: read.report } : { status: 'failed', reason: `the answer cannot be used: ${read.detail}` };
  } finally {
    journal.close();
  }
}

const KIND_TITLES: Readonly<Record<WeeklyKind, string>> = {
  'repeated-phrasing': 'Repeated phrasing', 'tone-drift': 'Drift in tone', 'party-balance': 'Balance between the parties',
};

/** The report as Markdown; every text from the reply is a code span. */
function reportLines({ summary, findings, leftOut, droppedPassages }: WeeklyReport): string[] {
  return [
    markdownCell(summary),
    '',
    ...(findings.length === 0 ? ['The reader has no findings.', ''] : []),
    ...findings.flatMap(({ kind, explanation, passages }, index) => [
      `### ${index + 1}. ${KIND_TITLES[kind]}`,
      '',
      markdownCell(explanation),
      '',
      ...passages.map(({ articleId, quote, quoteFound }) => `- ${articleId}: ${markdownCell(quote)}${quoteFound || quote === '' ? '' : ' (not in the article)'}`),
      ...(passages.length === 0 ? [] : ['']),
    ]),
    ...(leftOut === 0 ? [] : [`${leftOut} more ${leftOut === 1 ? 'finding is' : 'findings are'} not shown.`, '']),
    ...(droppedPassages === 0 ? [] : [`${droppedPassages} ${droppedPassages === 1 ? 'passage named an article outside the week and was' : 'passages named an article outside the week and were'} dropped.`, '']),
  ];
}

interface PageFacts {
  /** Missing when the week is no real one, and then nothing of it is shown. */
  week?: string;
  found?: WeekArticles;
  ending: Ending;
  cost: CostTotal;
}

function renderPage({ week, found, ending, cost }: PageFacts): string {
  const count = (value: number): string => value.toLocaleString('en-US');
  const ids = (articleIds: readonly string[]): string => articleIds.join(', ');
  return [
    `## Newsroom: review of ${week ?? 'a week'}`,
    '',
    ...(ending.status === 'failed' ? [`The review failed: ${ending.reason}`, '', 'No article was reviewed.', ''] : []),
    ...(ending.status === 'too-few-articles' ? [ending.reason, ''] : []),
    ...(found === undefined || found.articles.length === 0 ? [] : [`Articles ${ending.status === 'reported' ? 'read' : 'found'}: ${ids(found.articles.map(({ articleId }) => articleId))}`, '']),
    ...(found === undefined || found.withdrawn.length === 0 ? [] : [`Withdrawn and not read: ${ids(found.withdrawn)}`, '']),
    ...(ending.status === 'reported' ? reportLines(ending.report) : []),
    `Cost: $${(cost.costMicros / 1_000_000).toFixed(2)} for ${count(cost.inputTokens)} tokens in and ${count(cost.outputTokens)} tokens out, estimated from list prices.`,
    '',
  ].join('\n');
}

/** An unexpected error's type, and never its text, which may come from a file. */
function reasonOf(error: unknown): string {
  return error instanceof WeekError ? error.message : `The job ended with an error: ${error instanceof Error ? error.name : 'non-error'}`;
}

/** Reviews one week; a review that could not be made ends with exit code 1 and a reason. */
export async function runWeeklyReview(options: WeeklyReviewOptions): Promise<WeeklyReviewResult> {
  const { root, runDir, week, createGateway, info = safeConsole.info } = options;
  const claudeFrom: Origin = originOf(createGateway.origin);
  let known: string | undefined;
  let found: WeekArticles | undefined;
  let ending: Ending;
  fs.mkdirSync(runDir, { recursive: true });
  try {
    const dates = weekDates(week);
    known = week;
    found = readWeekArticles(root, dates);
    ending = await readWeek(found, options);
  } catch (error) {
    ending = { status: 'failed', reason: reasonOf(error) };
  }
  // The journal has every call, also one that never ended.
  const cost = deriveTotals(foldJournal(runDir, []).added).run;
  const kept = {
    schemaVersion: 1,
    ...(known === undefined ? {} : { week: known }),
    claudeFrom,
    ...ending,
    articles: (found?.articles ?? []).map(({ articleId }) => articleId),
    withdrawn: found?.withdrawn ?? [],
    cost,
  };
  fs.writeFileSync(path.join(runDir, WEEKLY_REPORT_FILE), `${JSON.stringify(kept, null, 2)}\n`);
  info(`newsroom weekly review: ${known ?? 'no week'} ${ending.status} (${kept.articles.length} ${kept.articles.length === 1 ? 'article' : 'articles'})`);
  return { exitCode: ending.status === 'failed' ? 1 : 0, summary: renderPage({ week: known, found, ending, cost }) };
}
