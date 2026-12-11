/**
 * @module DashboardViews/Summaries/AnomalyDetection
 * @description The Anomaly detection dashboard's prepared files (US-0106
 * U16, US15.1). `anomaly-quarters.csv` holds every row of the seasonal
 * anomaly export, the quarters the export marks as notable: the export's own
 * kind (`BALLOT_ANOMALY`, `NO_ANOMALY`, ...), votes, a usual quarter's votes,
 * documents, attendance, the three distances from normal (in standard
 * deviations, signed) and the export's own largest distance.
 * `anomaly-timeline.csv` holds every quarter of the quarterly activity export
 * with the same three distances and the largest of them by size. The
 * builders run at build time over the two CIA exports; the views read the
 * small files with the parsers here.
 *
 * Nothing is recomputed but the timeline's largest distance: the kinds, the
 * usual votes and the distances are the exports' own. A quarter an export
 * has no row for is left out, never invented. Each file is dated with the end
 * of its newest quarter. Distances keep four decimals, so the one decimal the
 * page shows is never rounded twice.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { PRE_ELECTION_EXPORTS } from './pre-election.js';

export { newestQuarterEndOf } from './pre-election.js';

/** The Anomaly detection files under `cia-data/`. */
export const ANOMALY_DETECTION_FILES = {
  quarters: 'summaries/anomaly-quarters.csv',
  timeline: 'summaries/anomaly-timeline.csv',
} as const;

/** The Anomaly detection files as view sources (site-only, so no GitHub fallback). */
export const ANOMALY_DETECTION_SOURCES = {
  quarters: { path: `/cia-data/${ANOMALY_DETECTION_FILES.quarters}` },
  timeline: { path: `/cia-data/${ANOMALY_DETECTION_FILES.timeline}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const ANOMALY_DETECTION_EXPORTS = {
  quarters: 'seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv',
  timeline: PRE_ELECTION_EXPORTS.quarters,
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const ANOMALY_DETECTION_EXPORT_COLUMNS = {
  quarters: [
    'year', 'quarter', 'total_ballots', 'q_baseline_ballots', 'documents_produced', 'attendance_rate',
    'ballot_z_score', 'doc_z_score', 'attendance_z_score', 'max_z_score', 'anomaly_type',
  ],
  timeline: [
    'year', 'quarter', 'total_ballots', 'documents_produced', 'attendance_rate',
    'ballot_z_score', 'doc_z_score', 'attendance_z_score',
  ],
} as const;

/** One quarter's three distances from normal, in standard deviations, signed. `null`: the export has no value. */
export interface Distances {
  readonly votesDistance: number | null;
  readonly documentsDistance: number | null;
  readonly attendanceDistance: number | null;
  /** The largest of the three by size (always 0 or more). */
  readonly largestDistance: number | null;
}

/** One quarter of the quarterly activity export, with its distances. */
export interface TimelineQuarter extends Distances {
  readonly year: number;
  readonly quarter: number;
  readonly votes: number | null;
  readonly documents: number | null;
  /** Members present for votes, 0–100. */
  readonly attendance: number | null;
}

/** One quarter of the anomaly export. */
export interface AnomalyQuarter extends TimelineQuarter {
  /** The export's own kind: `BALLOT_ANOMALY`, `DOCUMENT_ANOMALY`, `ATTENDANCE_ANOMALY`, `BALLOT_ATTENDANCE_ANOMALY` or `NO_ANOMALY`. */
  readonly kind: string;
  /** A usual quarter's votes for that time of year: the export's own baseline. */
  readonly usualVotes: number | null;
}

function field(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function numberField(row: CsvRow, key: string): number | null {
  const text = field(row, key);
  const value = Number(text);
  return text === '' || !Number.isFinite(value) ? null : value;
}

const isYear = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0;
const isQuarter = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 1 && value <= 4;

/** The largest of the distances by size; `null` when none is known. */
export function largestBySize(distances: readonly (number | null)[]): number | null {
  const known = distances.filter((d): d is number => d !== null).map(Math.abs);
  return known.length === 0 ? null : Math.max(...known);
}

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

/** A quarterly export row's quarter, values and distances (largest by size); `null` without a year or quarter. */
function timelineQuarterOf(row: CsvRow): TimelineQuarter | null {
  const year = numberField(row, 'year');
  const quarter = numberField(row, 'quarter');
  if (!isYear(year) || !isQuarter(quarter)) return null;
  const votesDistance = numberField(row, 'ballot_z_score');
  const documentsDistance = numberField(row, 'doc_z_score');
  const attendanceDistance = numberField(row, 'attendance_z_score');
  return {
    year,
    quarter,
    votes: numberField(row, 'total_ballots'),
    documents: numberField(row, 'documents_produced'),
    attendance: numberField(row, 'attendance_rate'),
    votesDistance,
    documentsDistance,
    attendanceDistance,
    largestDistance: largestBySize([votesDistance, documentsDistance, attendanceDistance]),
  };
}

/** Rows of the quarterly activity export; a row without a year or quarter is skipped. */
export function parseTimelineRows(rows: readonly CsvRow[]): ParseResult<TimelineQuarter> {
  return parsed(rows, timelineQuarterOf);
}

/** Rows of the anomaly export; a row without a year or quarter is skipped. The largest distance is the export's own. */
export function parseAnomalyRows(rows: readonly CsvRow[]): ParseResult<AnomalyQuarter> {
  return parsed(rows, (row) => {
    const base = timelineQuarterOf(row);
    if (!base) return null;
    return {
      ...base,
      kind: field(row, 'anomaly_type'),
      usualVotes: numberField(row, 'q_baseline_ballots'),
      largestDistance: numberField(row, 'max_z_score'),
    };
  });
}

const round = (value: number | null, digits: number): number | string =>
  value === null ? '' : Math.round(value * 10 ** digits) / 10 ** digits;
const cell = (value: number | null): number | string => value ?? '';
const distanceCells = (q: Distances): (number | string)[] =>
  [round(q.votesDistance, 4), round(q.documentsDistance, 4), round(q.attendanceDistance, 4), round(q.largestDistance, 4)];
const byQuarter = <T extends { year: number; quarter: number }>(a: T, b: T): number => a.year - b.year || a.quarter - b.quarter;

/** Every row of the anomaly export, sorted by year and quarter. */
export function anomalyQuartersSummary(quarters: readonly AnomalyQuarter[]): SummaryTable {
  const rows = [...quarters].sort(byQuarter).map((q) => [
    q.year, q.quarter, q.kind, cell(q.votes), round(q.usualVotes, 2), cell(q.documents), round(q.attendance, 2), ...distanceCells(q),
  ]);
  return {
    columns: ['year', 'quarter', 'kind', 'votes', 'usual_votes', 'documents', 'attendance',
      'votes_distance', 'documents_distance', 'attendance_distance', 'largest_distance'],
    rows,
  };
}

/** Every quarter of the quarterly export, sorted by year and quarter. */
export function anomalyTimelineSummary(quarters: readonly TimelineQuarter[]): SummaryTable {
  const rows = [...quarters].sort(byQuarter).map((q) => [
    q.year, q.quarter, cell(q.votes), cell(q.documents), round(q.attendance, 2), ...distanceCells(q),
  ]);
  return {
    columns: ['year', 'quarter', 'votes', 'documents', 'attendance',
      'votes_distance', 'documents_distance', 'attendance_distance', 'largest_distance'],
    rows,
  };
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

function distancesOf(row: CSVRow): Distances {
  return {
    votesDistance: cellNumber(row, 'votes_distance'),
    documentsDistance: cellNumber(row, 'documents_distance'),
    attendanceDistance: cellNumber(row, 'attendance_distance'),
    largestDistance: cellNumber(row, 'largest_distance'),
  };
}

/** A prepared row's quarter and values; `null` without a year or quarter. */
function preparedQuarterOf(row: CSVRow): TimelineQuarter | null {
  const year = cellNumber(row, 'year');
  const quarter = cellNumber(row, 'quarter');
  if (!isYear(year) || !isQuarter(quarter)) return null;
  return {
    year,
    quarter,
    votes: cellNumber(row, 'votes'),
    documents: cellNumber(row, 'documents'),
    attendance: cellNumber(row, 'attendance'),
    ...distancesOf(row),
  };
}

/** Rows of `anomaly-quarters.csv`; a row without a year or quarter is skipped, an empty value stays `null`, never 0. */
export function parseAnomalyQuartersSummary(rows: readonly CSVRow[]): AnomalyQuarter[] {
  return rows.flatMap((row) => {
    const base = preparedQuarterOf(row);
    return base ? [{ ...base, kind: cellText(row, 'kind'), usualVotes: cellNumber(row, 'usual_votes') }] : [];
  });
}

/** Rows of `anomaly-timeline.csv`; a row without a year or quarter is skipped, an empty value stays `null`, never 0. */
export function parseAnomalyTimelineSummary(rows: readonly CSVRow[]): TimelineQuarter[] {
  return rows.flatMap((row) => {
    const base = preparedQuarterOf(row);
    return base ? [base] : [];
  });
}
