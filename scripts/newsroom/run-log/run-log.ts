/**
 * @module scripts/newsroom/run-log/run-log
 * @description `run-log.json`, carried through collect, analyse and publish
 * (BR3.1 to BR3.6, NFR8.1). Collect creates it; analyse and publish read it,
 * check its version, fold in any journal left by an earlier job, add their
 * own part and write it back, on normal and thrown exits alike. A stop reason
 * is set once and blocks every later AI call (BR3.3).
 */

import fs from 'node:fs';
import path from 'node:path';

import { JOB_DEADLINE_MS } from '../claude/limits.js';
import { microsToUsd } from '../claude/prices.js';
import { type Clock, isoNow } from '../shared/clock.js';
import type {
  CallRecord,
  CostTotal,
  JobEntry,
  JobName,
  RunLogRecord,
  RunMode,
  RunTotals,
  StopReason,
} from '../shared/types.js';
import { checkRunLogRecord } from './guards.js';
import { foldJournal } from './journal.js';
import { redact, redactString } from './redact.js';

/** The run log's file name in the run folder. */
export const RUN_LOG_FILE = 'run-log.json';

/** Written beside an unreadable run log, which is left untouched (BR3.1). */
export const RUN_LOG_ERROR_FILE = 'run-log.error.json';

/** Fields only U1 writes; other units add theirs through `setFields`. */
const OWNED_FIELDS = new Set(['schemaVersion', 'runId', 'mode', 'stopReason', 'callRecords', 'articles', 'jobs', 'notes', 'totals']);

/** The run log has a schemaVersion other than 1. */
export class RunLogVersionError extends Error {
  override name = 'RunLogVersionError';
}

/** The run log is missing, not JSON, or fails its type guard. */
export class RunLogFormatError extends Error {
  override name = 'RunLogFormatError';
}

/** What a job passes to {@link openRunLog}. */
export interface OpenRunLogOptions {
  runDir: string;
  job: JobName;
  clock: Clock;
  /** Required for collect, which creates the log. */
  runId?: string;
  /** Required for collect, which creates the log. */
  mode?: RunMode;
  /** GITHUB_RUN_ATTEMPT; analyse refuses AI calls above 1 (BR3.6). */
  runAttempt?: number;
}

/** The content of `run-log.error.json`. */
export interface RunLogErrorRecord {
  job: JobName;
  at: string;
  errorType: string;
}

function writeJsonFile(file: string, value: unknown): void {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(redact(value), null, 2)}\n`);
  fs.renameSync(temporary, file);
}

/** Writes `run-log.error.json` with only the job, time and error type. */
export function writeRunLogError(runDir: string, error: RunLogErrorRecord): void {
  writeJsonFile(path.join(runDir, RUN_LOG_ERROR_FILE), error);
}

function emptyTotal(): CostTotal {
  return { calls: 0, inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, costMicros: 0, estimatedCostUsd: 0 };
}

function addTo(total: CostTotal, record: CallRecord): void {
  total.calls += 1;
  total.inputTokens += record.inputTokens;
  total.outputTokens += record.outputTokens;
  total.cacheWriteTokens += record.cacheWriteTokens;
  total.cacheReadTokens += record.cacheReadTokens;
  total.costMicros += record.costMicros;
  total.estimatedCostUsd = microsToUsd(total.costMicros);
}

/** Totals per agent and per run, derived from the call records (BR3.5). */
export function deriveTotals(records: readonly CallRecord[]): RunTotals {
  const totals: RunTotals = { label: 'list-price estimate', byAgent: {}, run: emptyTotal() };
  for (const record of records) {
    totals.byAgent[record.agent] ??= emptyTotal();
    addTo(totals.byAgent[record.agent], record);
    addTo(totals.run, record);
  }
  return totals;
}

function readExisting(options: OpenRunLogOptions, at: string): RunLogRecord {
  const file = path.join(options.runDir, RUN_LOG_FILE);
  const fail = (errorType: string, ErrorClass: typeof RunLogFormatError): never => {
    writeRunLogError(options.runDir, { job: options.job, at, errorType });
    throw new ErrorClass(`${RUN_LOG_FILE}: ${errorType}`);
  };
  if (!fs.existsSync(file)) return fail('run log missing', RunLogFormatError);
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  } catch {
    return fail('run log not JSON', RunLogFormatError);
  }
  const result = checkRunLogRecord(parsed);
  if (result.ok) return result.value;
  return result.field === 'schemaVersion'
    ? fail('version mismatch', RunLogVersionError)
    : fail(`invalid run log: ${result.field}`, RunLogFormatError);
}

function createRecord(options: OpenRunLogOptions): RunLogRecord {
  if (!options.runId || !options.mode) throw new Error('openRunLog: collect needs runId and mode');
  return {
    schemaVersion: 1,
    runId: options.runId,
    mode: options.mode,
    stopReason: 'none',
    callRecords: [],
    articles: [],
    jobs: [],
    notes: [],
  };
}

/** One job's handle on the run log. */
export class RunLog {
  readonly job: JobName;
  readonly jobStart: number;
  /** The job's start plus 55 minutes (BR2.10). */
  readonly deadline: number;
  private readonly runDir: string;
  private readonly clock: Clock;
  private readonly data: RunLogRecord;
  private readonly entry: JobEntry;
  private closed = false;

  constructor(options: OpenRunLogOptions, data: RunLogRecord) {
    this.job = options.job;
    this.runDir = options.runDir;
    this.clock = options.clock;
    this.jobStart = options.clock.now();
    this.deadline = this.jobStart + JOB_DEADLINE_MS;
    this.data = data;
    this.entry = { name: options.job, started: isoNow(options.clock) };
    this.foldJournal();
  }

  /** The log as it stands; read-only for callers. */
  get record(): Readonly<RunLogRecord> {
    return this.data;
  }

  get stopReason(): StopReason {
    return this.data.stopReason;
  }

  /** False once any stop reason is set (BR3.3). */
  mayCallClaude(): boolean {
    return this.data.stopReason === 'none';
  }

  /** Sets the stop reason if none is set yet; returns whether it changed. */
  setStopReason(reason: StopReason): boolean {
    if (reason === 'none' || this.data.stopReason !== 'none') return false;
    this.data.stopReason = reason;
    return true;
  }

  /** Stores U4's article outcomes; their shape is owned by U4. */
  recordArticles(outcomes: readonly unknown[]): void {
    this.data.articles = [...outcomes];
  }

  /** Adds fields owned by other units, such as collect's window. */
  setFields(fields: Readonly<Record<string, unknown>>): void {
    const owned = Object.keys(fields).find((key) => OWNED_FIELDS.has(key));
    if (owned) throw new Error(`setFields: ${owned} is written by the run log itself`);
    Object.assign(this.data, fields);
  }

  /** Adds a one-line note, such as `journal-torn-line`. */
  addNote(note: string): void {
    this.data.notes.push(note);
  }

  /**
   * Folds the journal in, adds this job's entry, derives the totals and
   * writes `run-log.json` (W4). Pass an error type when the job failed.
   */
  close(exit: { errorType?: string } = {}): RunLogRecord {
    if (this.closed) throw new Error('closeRunLog: run log already closed');
    this.closed = true;
    this.foldJournal();
    this.entry.finished = isoNow(this.clock);
    this.entry.exit = exit.errorType === undefined ? 'ok' : 'error';
    if (exit.errorType !== undefined) this.entry.errorType = exit.errorType;
    this.data.jobs.push(this.entry);
    this.data.totals = deriveTotals(this.data.callRecords);
    writeJsonFile(path.join(this.runDir, RUN_LOG_FILE), this.data);
    return this.data;
  }

  private foldJournal(): void {
    const { added, tornLastLine } = foldJournal(this.runDir, this.data.callRecords);
    this.data.callRecords.push(...added);
    if (tornLastLine && !this.data.notes.includes('journal-torn-line')) this.data.notes.push('journal-torn-line');
  }
}

/**
 * Opens the run log for a job (W1). Collect creates it; analyse and publish
 * read and check it, and a version or format failure writes
 * `run-log.error.json` and throws. Analyse on run attempt 2 or later sets
 * stop reason `rerun-refused` (BR3.6).
 */
export function openRunLog(options: OpenRunLogOptions): RunLog {
  const at = isoNow(options.clock);
  const data = options.job === 'collect' ? createRecord(options) : readExisting(options, at);
  const log = new RunLog(options, data);
  if (options.job === 'analyse' && (options.runAttempt ?? 1) > 1) log.setStopReason('rerun-refused');
  return log;
}

/** Runs a job body with the run log open, closing it on every exit. */
export async function withRunLog<T>(options: OpenRunLogOptions, body: (log: RunLog) => T | Promise<T>): Promise<T> {
  const log = openRunLog(options);
  let result: T;
  try {
    result = await body(log);
  } catch (error) {
    log.close({ errorType: redactString(error instanceof Error ? error.name : 'non-error-thrown') });
    throw error;
  }
  log.close();
  return result;
}
