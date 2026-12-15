/**
 * @module scripts/newsroom/run-log/guards
 * @description Hand-written type guards for the files U1 reads: the price
 * file, `run-log.json` and the lines of `call-journal.jsonl` (NFR7.2). Each
 * `check*` function returns the first failing field, so a job can stop with
 * the file and field named; each `is*` function is the matching type guard.
 */

import { MAX_ATTEMPTS } from '../claude/limits.js';
import {
  CALL_KINDS,
  JOB_EXITS,
  JOB_NAMES,
  MODEL_IDS,
  OUTCOMES,
  RUN_MODES,
  STOP_REASONS,
} from '../shared/types.js';
import type { CallRecord, JournalLine, PriceTable, ReservedLine, RunLogRecord } from '../shared/types.js';

/** The result of a check: the value, or the first field that failed. */
export type GuardResult<T> = { ok: true; value: T } | { ok: false; field: string };

type Fields = Record<string, unknown>;

const PRICE_FIELDS = ['inputPerMTok', 'outputPerMTok', 'cacheWritePerMTok', 'cacheReadPerMTok'] as const;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isOneOf(list: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && list.includes(value);
}

/** Returns the first key whose check fails, or undefined. */
function firstFailing(obj: Fields, checks: Record<string, (value: unknown) => boolean>): string | undefined {
  // Keys are checked in declaration order, so the first failing field is stable.
  return Object.keys(checks).find((key) => !checks[key](obj[key]));
}

const optionalText = (value: unknown): boolean => value === undefined || isText(value);

type Checks = Record<string, (value: unknown) => boolean>;

/** Fields every journal line and call record carry about the call. */
const CALL_IDENTITY_CHECKS: Checks = {
  callId: isText,
  requestId: isText,
  articleId: optionalText,
  agent: isText,
  kind: (v) => isOneOf(CALL_KINDS, v),
  model: isText,
  attempt: (v) => isCount(v) && v >= 1 && v <= MAX_ATTEMPTS,
};

const CALL_RECORD_CHECKS: Checks = {
  ...CALL_IDENTITY_CHECKS,
  inputTokens: isCount,
  outputTokens: isCount,
  cacheWriteTokens: isCount,
  cacheReadTokens: isCount,
  reservedMicros: isCount,
  costMicros: isCount,
  estimatedCostUsd: (v) => typeof v === 'number' && v >= 0,
  outcome: (v) => isOneOf(OUTCOMES, v),
  errorType: optionalText,
};

const RESERVED_CHECKS: Checks = {
  ...CALL_IDENTITY_CHECKS,
  reservedMicros: isCount,
};

const JOB_CHECKS: Checks = {
  name: (v) => isOneOf(JOB_NAMES, v),
  started: isText,
  finished: optionalText,
  exit: (v) => v === undefined || isOneOf(JOB_EXITS, v),
  errorType: optionalText,
};

/** Checks one call record. */
export function checkCallRecord(value: unknown): GuardResult<CallRecord> {
  if (!isObject(value)) return { ok: false, field: '(root)' };
  const failing = firstFailing(value, CALL_RECORD_CHECKS);
  return failing ? { ok: false, field: failing } : { ok: true, value: value as unknown as CallRecord };
}

/** Checks the price file; every model in use must be priced (BR2.8). */
export function checkPriceTable(value: unknown, requiredModels: readonly string[] = MODEL_IDS): GuardResult<PriceTable> {
  if (!isObject(value)) return { ok: false, field: '(root)' };
  if (value.currency !== 'USD') return { ok: false, field: 'currency' };
  if (typeof value.checkedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.checkedOn)) {
    return { ok: false, field: 'checkedOn' };
  }
  const models = value.models;
  if (!isObject(models)) return { ok: false, field: 'models' };
  for (const model of requiredModels) {
    const price = models[model];
    if (!isObject(price)) return { ok: false, field: `models.${model}` };
    const bad = PRICE_FIELDS.find((key) => typeof price[key] !== 'number' || !Number.isFinite(price[key]) || (price[key] as number) < 0);
    if (bad) return { ok: false, field: `models.${model}.${bad}` };
  }
  return { ok: true, value: value as unknown as PriceTable };
}

/** Checks `run-log.json`; only schemaVersion 1 is accepted (BR3.1). */
export function checkRunLogRecord(value: unknown): GuardResult<RunLogRecord> {
  if (!isObject(value)) return { ok: false, field: '(root)' };
  const top = firstFailing(value, {
    schemaVersion: (v) => v === 1,
    runId: isText,
    mode: (v) => isOneOf(RUN_MODES, v),
    stopReason: (v) => isOneOf(STOP_REASONS, v),
    callRecords: Array.isArray,
    articles: Array.isArray,
    jobs: Array.isArray,
    notes: (v) => Array.isArray(v) && v.every((note) => typeof note === 'string'),
  });
  if (top) return { ok: false, field: top };
  const records = value.callRecords as unknown[];
  for (const [index, record] of records.entries()) {
    const result = checkCallRecord(record);
    if (!result.ok) return { ok: false, field: `callRecords[${index}].${result.field}` };
  }
  const jobs = value.jobs as unknown[];
  for (const [index, job] of jobs.entries()) {
    const failing = isObject(job) ? firstFailing(job, JOB_CHECKS) : '(root)';
    if (failing) return { ok: false, field: `jobs[${index}].${failing}` };
  }
  return { ok: true, value: value as unknown as RunLogRecord };
}

/** Checks one line of `call-journal.jsonl`. */
export function checkJournalLine(value: unknown): GuardResult<JournalLine> {
  if (!isObject(value)) return { ok: false, field: '(root)' };
  if (value.type === 'reserved') {
    const failing = firstFailing(value, RESERVED_CHECKS);
    return failing ? { ok: false, field: failing } : { ok: true, value: value as unknown as ReservedLine };
  }
  if (value.type === 'settled') {
    const result = checkCallRecord(value);
    return result.ok ? { ok: true, value: { type: 'settled', ...result.value } } : result;
  }
  return { ok: false, field: 'type' };
}

/** Type guard for the price file. */
export function isPriceTable(value: unknown, requiredModels: readonly string[] = MODEL_IDS): value is PriceTable {
  return checkPriceTable(value, requiredModels).ok;
}

/** Type guard for `run-log.json`. */
export function isRunLogRecord(value: unknown): value is RunLogRecord {
  return checkRunLogRecord(value).ok;
}

/** Type guard for one journal line. */
export function isJournalLine(value: unknown): value is JournalLine {
  return checkJournalLine(value).ok;
}
