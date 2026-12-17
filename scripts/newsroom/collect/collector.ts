/**
 * @module scripts/newsroom/collect/collector
 * @description The collect job (US-0207 and US-0208, U2: FR1.1 to FR1.7,
 * FR9.2; functional-spec "Workflow: the collect job"). In order:
 *
 * 1. stop at once, touching nothing, when `bundle.json` already exists;
 * 2. read the run request, open the run log and work out the window;
 * 3. wake the MCP server, or stop with `mcp-unavailable`;
 * 4. fetch the window's votes, then search the four types in the fixed order;
 * 5. fetch details, then, on an election run, the election parts;
 * 6. stop with `no-new-documents` when nothing new was found;
 * 7. otherwise fetch the context;
 * 8. write the run folder, `bundle.json` last;
 * 9. in `finally`, put the collect report in the run log and close it.
 *
 * Collect makes no Claude call and reads no Supabase data. Every outside
 * call goes through {@link CollectClients} and the phase budgets.
 */

import { emptyCollectReport, type CollectReport } from '../bundle/collect-report.js';
import {
  CONTEXT_FILE_NAMES,
  DOCUMENT_TYPES,
  type ContextFile,
  type ContextFileName,
  type ContextSource,
  type RunWindow,
} from '../bundle/types.js';
import { openRunLog, writeRunLogError, type RunLog } from '../run-log/run-log.js';
import { isoNow, type Clock } from '../shared/clock.js';
import { originOf } from '../shared/origin.js';
import type { RunMode } from '../shared/types.js';
import type { CollectClients } from './clients.js';
import { CONTEXT_PHASE_SOURCES, contextOutput, errorTypeOf, fetchContext, votesContext, type ContextResult } from './context.js';
import {
  TypeSearchFailed,
  billRefsOf,
  emptyDetails,
  errorNameOf,
  fetchDetails,
  fillRows,
  retryOnce,
  searchType,
  type DetailsState,
  type ScoreContext,
  type TypeSearch,
} from './documents.js';
import { collectElection, electionOutput, emptyElection, type ElectionState } from './election.js';
import { VALSE_URLS } from './election-sources.js';
import { buildDocumentSet } from './fill.js';
import { PHASE_BUDGETS_MS, currentPhaseSignal, runOptionalPhase, runPhase, type PhaseContext } from './phases.js';
import {
  InvalidRunRequest,
  basisDateOf,
  computeWindow,
  parseRunRequest,
  runModeOf,
  stockholmDate,
  type RunRequest,
} from './run-request.js';
import { reasonLine, renderCollectSummary } from './summary.js';
import type { VoteFact } from './votes.js';
import { BundleCheckError, BundleExistsError, assertNoBundle, nodeWriteOps, writeBundleFolder, type ElectionFiles, type WriteOps } from './write.js';

/** What the entry point passes to {@link runCollectJob}. */
export interface CollectJobOptions {
  runDir: string;
  runId: string;
  /** The workflow inputs: NEWSROOM_TRIGGER, NEWSROOM_DATE, NEWSROOM_DAYS, NEWSROOM_ELECTION. */
  env: Readonly<Record<string, string | undefined>>;
  clock: Clock;
  clients: CollectClients;
  /** `live` when `clients` come from the factory of the real ones; a test leaves it out. */
  origin?: string;
  /** The val.se files of an election run; the configured ones by default. */
  valseUrls?: readonly string[];
  writeOps?: WriteOps;
}

/** How the job ended. */
export interface CollectJobResult {
  report: CollectReport;
  exitCode: 0 | 1;
  /** The Markdown for `GITHUB_STEP_SUMMARY`. */
  summary: string;
}

interface CollectContext {
  options: CollectJobOptions;
  request: RunRequest;
  log: RunLog;
  report: CollectReport;
}

/** The one-line reason of a failed job. */
function reasonFor(error: unknown): string {
  if (error instanceof InvalidRunRequest) return reasonLine('invalid-request', error.message);
  if (error instanceof TypeSearchFailed) return reasonLine('search-failed', `${error.documentType} ${error.causeName}`);
  if (error instanceof BundleExistsError) return reasonLine('bundle-exists', error.message);
  if (error instanceof BundleCheckError) return reasonLine('bundle-check', error.message);
  return reasonLine('collect-failed', errorNameOf(error));
}

function fallbackMode(env: CollectJobOptions['env']): RunMode {
  return env.NEWSROOM_TRIGGER === 'manual' ? 'manual' : 'scheduled';
}

function runLogFields(report: CollectReport): Record<string, unknown> {
  return {
    collect: report,
    window: report.window,
    documentCounts: Object.fromEntries(report.types.map((type) => [type.documentType, type.foundCount])),
    failedSources: report.failedSources,
  };
}

async function fetchVotes(ctx: CollectContext, phases: PhaseContext, window: RunWindow): Promise<ContextResult & { facts?: VoteFact[] }> {
  const { clients, clock } = ctx.options;
  try {
    const outcome = await runPhase(phases, 'votes', PHASE_BUDGETS_MS.votes, () => retryOnce(() => clients.searchVotes({ from_date: window.start, to_date: window.end }), clock));
    if (outcome.status === 'budget') return { status: 'failed', errorType: 'phase-budget' };
    return { status: 'ok', value: votesContext(outcome.value), facts: outcome.value };
  } catch (error) {
    return { status: 'failed', errorType: errorTypeOf(error) };
  }
}

async function searchAll(ctx: CollectContext, phases: PhaseContext, window: RunWindow): Promise<TypeSearch[]> {
  const searches: TypeSearch[] = [];
  for (const documentType of DOCUMENT_TYPES) {
    const outcome = await runPhase(phases, `search:${documentType}`, PHASE_BUDGETS_MS.search, () => searchType(ctx.options.clients, documentType, window, ctx.options.clock));
    if (outcome.status === 'budget') throw new TypeSearchFailed(documentType, 'PhaseBudget');
    searches.push(outcome.value);
    for (const note of outcome.value.notes) ctx.log.addNote(note);
    if (outcome.value.dateFilterIgnored) {
      ctx.report.dateFilterIgnored = true;
      ctx.log.addNote(`date-filter-ignored:${documentType}`);
    }
  }
  return searches;
}

async function collectContextFiles(ctx: CollectContext, phases: PhaseContext, window: RunWindow, votes: ContextResult, fetchedAt: string): Promise<{ files: ContextFile[]; sources: ContextSource[] }> {
  const results = new Map<ContextFileName, ContextResult>([['votes', votes]]);
  const outcome = await runOptionalPhase(phases, ctx.log.deadline, 'context', PHASE_BUDGETS_MS.context, () => fetchContext(ctx.options.clients, window, ctx.options.clock, results));
  if (outcome.status === 'skipped') {
    for (const name of CONTEXT_PHASE_SOURCES) results.set(name, { status: 'skipped' });
  }
  return contextOutput(results, fetchedAt);
}

/** Steps 3 to 8; fills `ctx.report` as it goes. */
async function runCollect(ctx: CollectContext): Promise<void> {
  const { options, request, log, report } = ctx;
  const { clients, clock } = options;
  const window = computeWindow(basisDateOf(request, clock), request.days);
  report.window = window;
  report.electionMode = request.election;
  const phases: PhaseContext = { clock, budgetsHit: report.phaseBudgetsHit };

  const wake = await clients.wake();
  report.wakeTries = wake.tries;
  if (!wake.ok) {
    log.setStopReason('mcp-unavailable');
    report.outcome = 'stopped';
    report.reason = reasonLine('mcp-unavailable', `no tools list after ${wake.tries} tries`);
    return;
  }

  const votes = await fetchVotes(ctx, phases, window);
  const searches = await searchAll(ctx, phases, window);
  const scoreContext: ScoreContext = {
    window,
    billRefs: billRefsOf(searches.flatMap((search) => search.rows)),
    votes: new Map((votes.facts ?? []).map((fact) => [`${fact.rm}:${fact.beteckning}`, fact])),
  };
  const nothingNew = searches.every((search) => search.rows.length === 0);

  const details: DetailsState[] = searches.map(() => emptyDetails());
  if (!nothingNew) {
    await runOptionalPhase(phases, log.deadline, 'details', PHASE_BUDGETS_MS.details, async () => {
      const signal = currentPhaseSignal();
      for (const [index, search] of searches.entries()) {
        await fetchDetails(clients, search.rows, scoreContext, details[index], signal === undefined ? {} : { signal });
      }
    });
  }

  let election: ElectionState | undefined;
  if (request.election) {
    const state = emptyElection();
    election = state;
    await runOptionalPhase(phases, log.deadline, 'election', PHASE_BUDGETS_MS.election, () => {
      const signal = currentPhaseSignal();
      return collectElection({
        clients,
        window,
        valseUrls: options.valseUrls ?? VALSE_URLS,
        scoreContext,
        now: () => isoNow(clock),
        ...(signal === undefined ? {} : { signal }),
      }, state);
    });
  }

  const stopped = nothingNew && (election === undefined || (election.rows.length === 0 && election.formation.length === 0));
  const fetchedAt = isoNow(clock);
  let context: { files: ContextFile[]; sources: ContextSource[] };
  if (stopped) {
    log.setStopReason('no-new-documents');
    report.outcome = 'stopped';
    report.reason = reasonLine('no-new-documents', `nothing new from ${window.start} to ${window.end}`);
    context = { files: [], sources: CONTEXT_FILE_NAMES.map((name) => ({ name, status: 'skipped', fetchedAt })) };
  } else {
    context = await collectContextFiles(ctx, phases, window, votes, fetchedAt);
  }

  let electionFiles: ElectionFiles | undefined;
  if (election !== undefined) {
    const output = electionOutput(election, scoreContext, fetchedAt);
    electionFiles = output.files;
    context.sources.push(...output.sources);
  }

  const sets = searches.map((search, index) => ({
    set: buildDocumentSet(search.documentType, fillRows(search.rows, details[index], scoreContext)),
    truncated: search.truncated,
  }));
  report.types = sets.map(({ set, truncated }, index) => ({
    documentType: set.documentType,
    foundCount: set.foundCount,
    includedCount: set.included.length,
    leftOutCount: set.leftOut.length,
    truncated,
    detailsCalls: details[index].calls,
  }));
  report.failedSources = context.sources.filter((source) => source.status === 'failed').map((source) => source.name);

  const written = writeBundleFolder(options.runDir, {
    header: { bundleId: options.runId, runDate: stockholmDate(clock.now()), window, electionMode: request.election, createdAt: isoNow(clock) },
    sets,
    contextFiles: context.files,
    contextSources: context.sources,
    ...(electionFiles === undefined ? {} : { election: electionFiles }),
  }, options.writeOps ?? nodeWriteOps);
  for (const note of written.notes) log.addNote(note);
}

/**
 * Runs the collect job and returns its report, exit code and job summary.
 * Exit code 0 covers a complete run and the planned stops; 1 a failure.
 */
export async function runCollectJob(options: CollectJobOptions): Promise<CollectJobResult> {
  const { clock, runDir } = options;
  const started = clock.now();
  const report = emptyCollectReport(false);
  const finish = (exitCode: 0 | 1): CollectJobResult => ({ report, exitCode, summary: renderCollectSummary(report) });

  try {
    assertNoBundle(runDir);
  } catch (error) {
    report.outcome = 'failed';
    report.reason = reasonFor(error);
    return finish(1);
  }

  let request: RunRequest | undefined;
  let requestError: Error | undefined;
  try {
    request = parseRunRequest(options.env, clock);
  } catch (error) {
    requestError = error instanceof Error ? error : new InvalidRunRequest('invalid request');
  }

  const log = openRunLog({ runDir, job: 'collect', clock, runId: options.runId, mode: request === undefined ? fallbackMode(options.env) : runModeOf(request) });
  // Before anything can stop the job: publish refuses a ready article without this mark.
  log.setFields({ sourcesFrom: originOf(options.origin) });
  let errorType: string | undefined;
  try {
    if (request === undefined) throw requestError ?? new InvalidRunRequest('invalid request');
    await runCollect({ options, request, log, report });
  } catch (error) {
    errorType = errorNameOf(error);
    report.outcome = 'failed';
    report.reason = reasonFor(error);
  } finally {
    report.seconds = Math.round((clock.now() - started) / 1000);
    if (report.outcome === 'running') report.outcome = 'complete';
    log.setFields(runLogFields(report));
    log.close(errorType === undefined ? {} : { errorType });
    if (errorType !== undefined) writeRunLogError(runDir, { job: 'collect', at: isoNow(clock), errorType });
  }
  return finish(errorType === undefined ? 0 : 1);
}
