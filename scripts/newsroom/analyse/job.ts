/**
 * @module scripts/newsroom/analyse/job
 * @description The analyse job: plans the articles, makes them one after
 * another inside the run log, and stops when the money or the time is used up
 * (US-0207, U4: BR4.3 to BR4.8, NFR3.4, NFR8.4). Finished articles are kept
 * whatever happens later.
 */

import { loadBannedPhrases } from '../../validators/article/index.js';
import { BudgetGuard } from '../budget/budget-guard.js';
import type { ClaudeGateway } from '../claude/gateway.js';
import { loadPriceTable } from '../claude/prices.js';
import { readReviewGuides } from '../review/guides.js';
import { openJournal } from '../run-log/journal.js';
import { safeConsole } from '../run-log/redact.js';
import { withRunLog, type RunLog } from '../run-log/run-log.js';
import type { Clock } from '../shared/clock.js';
import { originOf } from '../shared/origin.js';
import type { RunLogRecord, StopReason } from '../shared/types.js';
import { produceArticle, type ArticleDeps } from './article.js';
import type { FileOps } from './files.js';
import type { ArticleOutcome, SkipReason } from './outcome.js';
import { planArticles, type PlannedArticle } from './plan.js';
import { readGuides } from './roles.js';
import { renderAnalyseSummary } from './summary.js';
import { writerInstructions } from './writer.js';

/** What a gateway is built from. */
export interface GatewayParts {
  guard: BudgetGuard;
  clock: Clock;
  stopReason: () => StopReason;
}

/** Builds the gateway; the real one carries `origin: 'live'`, and a test's carries none. */
export type GatewayFactory = ((parts: GatewayParts) => Pick<ClaudeGateway, 'callClaude'>) & { origin?: 'live' };

/** What the job needs. */
export interface AnalyseJobOptions {
  runDir: string;
  clock: Clock;
  /** GITHUB_RUN_ATTEMPT; above 1 the run log allows no Claude call. */
  runAttempt?: number;
  /** Called only when there is something to write. */
  createGateway: GatewayFactory;
  /** Where the published articles are. */
  repoRoot?: string;
  ops?: FileOps;
  /** Takes the job's log lines. */
  info?: (line: string) => void;
}

/** How the job ended. */
export interface AnalyseJobResult {
  exitCode: 0 | 1;
  /** Markdown for the job summary. */
  summary: string;
}

const PREFIX = 'newsroom analyse:';

/** Why an article is skipped after a stop (BR4.5). */
function skipReasonOf(stop: StopReason): SkipReason {
  return stop === 'monthly-limit' || stop === 'time-limit' ? stop : 'cost';
}

function endLine(outcome: ArticleOutcome, seconds: number): string {
  const { documentType, status, reason, words = 0 } = outcome;
  if (status === 'ready') return `${PREFIX} ${documentType} ready (${words.toLocaleString('en-US')} words, ${seconds} s)`;
  return status === 'skipped' ? `${PREFIX} ${documentType} skipped, ${reason}` : `${PREFIX} ${documentType} dropped, ${reason} (${seconds} s)`;
}

/** Decides what may start, and records every outcome as soon as it is known. */
async function makeArticles(articles: readonly PlannedArticle[], log: RunLog, guard: BudgetGuard, deps: ArticleDeps, options: AnalyseJobOptions): Promise<void> {
  const { clock, info = safeConsole.info } = options;
  const outcomes: ArticleOutcome[] = [];
  let started = false;
  let tooExpensive = false;

  /** Why this article may not start, or undefined when it may (BR4.3, BR4.5). */
  const skipReason = ({ nothingToRead, roles }: PlannedArticle): SkipReason | undefined => {
    if (nothingToRead) return 'nothing-to-read';
    if (log.stopReason !== 'none') return skipReasonOf(log.stopReason);
    tooExpensive ||= !guard.articleFits(roles.length);
    if (!tooExpensive) return undefined;
    if (!started) log.setStopReason('budget-too-small');
    return 'cost';
  };

  for (const article of articles) {
    const { articleId, documentType, foundCount } = article;
    const reason = skipReason(article);
    const start = clock.now();
    if (reason === undefined) {
      started = true;
      info(`${PREFIX} ${documentType} started (${foundCount} documents)`);
    }
    const outcome: ArticleOutcome = reason === undefined
      ? await produceArticle(article, deps)
      : { articleId, documentType, status: 'skipped', reason, specialists: [], gate: [] };
    outcomes.push(outcome);
    // The run log replaces its whole list, so it always gets every outcome so far.
    log.recordArticles(outcomes);
    info(endLine(outcome, Math.round((clock.now() - start) / 1000)));
  }
}

async function analyse(log: RunLog, options: AnalyseJobOptions): Promise<void> {
  const { runDir, clock, createGateway, repoRoot, ops, info = safeConsole.info } = options;
  if (!log.mayCallClaude()) {
    info(`${PREFIX} no article, ${log.stopReason}`);
    return;
  }
  // Everything that can be wrong before the first call is read first, so that it costs nothing.
  const articles = planArticles(runDir);
  if (articles.length === 0) return;
  const guides = readGuides();
  const reviewGuides = readReviewGuides();
  const bannedPhrases = loadBannedPhrases();
  if (bannedPhrases === null) throw new Error('the list of banned phrases cannot be read');
  writerInstructions(bannedPhrases);
  const prices = loadPriceTable();

  const journal = openJournal(runDir);
  try {
    const guard = new BudgetGuard({
      prices, journal, clock, deadline: log.deadline, priorRecords: log.record.callRecords, onStop: (reason) => log.setStopReason(reason),
    });
    const gateway = createGateway({ guard, clock, stopReason: () => log.stopReason });
    await makeArticles(articles, log, guard, { gateway, runDir, guides, reviewGuides, bannedPhrases, repoRoot, ops }, options);
  } finally {
    journal.close();
  }
}

/** Runs the job; an error ends it with exit code 1 and the outcomes so far in the run log (BR4.8). */
export async function runAnalyseJob(options: AnalyseJobOptions): Promise<AnalyseJobResult> {
  const { runDir, clock, runAttempt = 1, info = safeConsole.info } = options;
  let record: RunLogRecord | undefined;
  try {
    await withRunLog({ runDir, job: 'analyse', clock, runAttempt }, (log) => {
      // The log is closed, and its calls folded in, when withRunLog returns or throws.
      record = log.record;
      // Before anything can stop the job: publish refuses a ready article without this mark.
      log.setFields({ claudeFrom: originOf(options.createGateway.origin) });
      return analyse(log, options);
    });
    return { exitCode: 0, summary: renderAnalyseSummary(record) };
  } catch (error) {
    info(`${PREFIX} failed, ${error instanceof Error ? error.name : 'non-error'}`);
    return { exitCode: 1, summary: renderAnalyseSummary(record, { failed: true }) };
  }
}
