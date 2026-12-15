/**
 * @module scripts/newsroom/bundle/collect-report
 * @description Collect's part of the run log, written once with
 * `log.setFields({ collect: report })` in a `finally` block, so a failed job
 * still records how far it got (NFR8.2, BR5.2). U4 and U5 read it back with
 * {@link readCollectReport}, which runs the guard.
 */

import type { RunLogRecord } from '../shared/types.js';
import { isCount, isRecord, isRunWindow } from './guards.js';
import { CONTEXT_SOURCE_NAMES, DOCUMENT_TYPES, type ContextSourceName, type DocumentType, type RunWindow } from './types.js';

/** The longest one-line reason (NFR8.3). */
export const REASON_MAX_CHARS = 200;

/** How collect ended; `running` until it does. */
export const COLLECT_OUTCOMES = ['running', 'complete', 'stopped', 'failed'] as const;
export type CollectOutcome = (typeof COLLECT_OUTCOMES)[number];

/** One type's counts. */
export interface CollectTypeReport {
  documentType: DocumentType;
  foundCount: number;
  includedCount: number;
  leftOutCount: number;
  truncated: boolean;
  /** Details calls made for the type, at most 50 (NFR2.8). */
  detailsCalls: number;
}

/** The `collect` key of `run-log.json`. */
export interface CollectReport {
  reportVersion: 1;
  /** Null when the request failed before a window was known. */
  window: RunWindow | null;
  electionMode: boolean;
  outcome: CollectOutcome;
  types: CollectTypeReport[];
  failedSources: ContextSourceName[];
  /** Phases cut at their budget, or skipped near the deadline. */
  phaseBudgetsHit: string[];
  /** The server returned rows outside the window (NFR3.6). */
  dateFilterIgnored: boolean;
  wakeTries: number;
  seconds: number;
  /** One-line reason for a stop or failure (NFR8.3). */
  reason?: string;
}

/** A report before collect has done anything. */
export function emptyCollectReport(electionMode: boolean): CollectReport {
  return {
    reportVersion: 1,
    window: null,
    electionMode,
    outcome: 'running',
    types: [],
    failedSources: [],
    phaseBudgetsHit: [],
    dateFilterIgnored: false,
    wakeTries: 0,
    seconds: 0,
  };
}

function isTypeReport(value: unknown): value is CollectTypeReport {
  return isRecord(value)
    && typeof value.documentType === 'string' && (DOCUMENT_TYPES as readonly string[]).includes(value.documentType)
    && isCount(value.foundCount)
    && isCount(value.includedCount)
    && isCount(value.leftOutCount)
    && typeof value.truncated === 'boolean'
    && isCount(value.detailsCalls);
}

export function isCollectReport(value: unknown): value is CollectReport {
  if (!isRecord(value)) return false;
  const { failedSources, phaseBudgetsHit, reason } = value;
  return value.reportVersion === 1
    && (value.window === null || isRunWindow(value.window))
    && typeof value.electionMode === 'boolean'
    && typeof value.outcome === 'string' && (COLLECT_OUTCOMES as readonly string[]).includes(value.outcome)
    && Array.isArray(value.types) && value.types.every(isTypeReport)
    && Array.isArray(failedSources)
    && failedSources.every((name) => typeof name === 'string' && (CONTEXT_SOURCE_NAMES as readonly string[]).includes(name))
    && Array.isArray(phaseBudgetsHit) && phaseBudgetsHit.every((name) => typeof name === 'string')
    && typeof value.dateFilterIgnored === 'boolean'
    && isCount(value.wakeTries)
    && typeof value.seconds === 'number' && value.seconds >= 0
    && (reason === undefined || (typeof reason === 'string' && reason.length <= REASON_MAX_CHARS));
}

/** The report is present but fails its guard. */
export class CollectReportError extends Error {
  override name = 'CollectReportError';
}

/**
 * Reads collect's report from a run log record. Returns undefined when
 * collect wrote none, and throws when the one written fails its guard.
 */
export function readCollectReport(record: Readonly<RunLogRecord>): CollectReport | undefined {
  const report = record.collect;
  if (report === undefined) return undefined;
  if (!isCollectReport(report)) throw new CollectReportError('collect report check failed');
  return report;
}
