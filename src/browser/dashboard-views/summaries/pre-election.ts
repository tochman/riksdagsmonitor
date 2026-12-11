/**
 * @module DashboardViews/Summaries/PreElection
 * @description The Pre-election dashboard's prepared files (US-0106 U14,
 * US13.1): every October–December since the data starts (votes, documents,
 * attendance, a usual autumn's votes and documents, the change against
 * usual and the data's own "how unusual" label, with the election years
 * marked) and the quarters of each election year (votes and documents). The
 * builders run at build time over two CIA exports; the views read the small
 * files with the parsers here.
 *
 * "Usual" is the export's own baseline: the mean October–December of the
 * years without an election (2003–2025 in the data). The changes and the
 * label are the export's own too, so nothing is recomputed. The quarterly
 * export has no July–September row in any election year; a quarter the
 * export lacks is left out, never invented. The autumns file is dated with
 * the end of its newest October–December, the quarters file with the end of
 * its newest quarter.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';

/** The Pre-election files under `cia-data/`. */
export const PRE_ELECTION_FILES = {
  autumns: 'summaries/pre-election-autumns.csv',
  quarters: 'summaries/pre-election-quarters.csv',
} as const;

/** The Pre-election files as view sources (site-only, so no GitHub fallback). */
export const PRE_ELECTION_SOURCES = {
  autumns: { path: `/cia-data/${PRE_ELECTION_FILES.autumns}` },
  quarters: { path: `/cia-data/${PRE_ELECTION_FILES.quarters}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const PRE_ELECTION_EXPORTS = {
  autumns: 'pre-election/view_riksdagen_q4_election_year_comparison_sample.csv',
  quarters: 'seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv',
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const PRE_ELECTION_EXPORT_COLUMNS = {
  autumns: [
    'year', 'is_election_year', 'total_ballots', 'documents_produced', 'attendance_rate', 'baseline_ballots',
    'baseline_docs', 'ballot_percent_change', 'doc_percent_change', 'activity_classification',
  ],
  quarters: ['year', 'quarter', 'is_election_year', 'total_ballots', 'documents_produced'],
} as const;

const QUARTER_ENDS = ['03-31', '06-30', '09-30', '12-31'] as const;
const AUTUMN_END = '12-31';

/** One October–December of the comparison export. `null`: the export has no value. */
export interface AutumnFigures {
  readonly year: number;
  readonly isElectionYear: boolean;
  readonly votes: number | null;
  readonly documents: number | null;
  /** Members present for votes, 0–100. */
  readonly attendance: number | null;
  /** A usual autumn's votes: the mean October–December of the years without an election. */
  readonly usualVotes: number | null;
  readonly usualDocuments: number | null;
  /** The change against a usual autumn, in per cent. */
  readonly votesChange: number | null;
  readonly documentsChange: number | null;
  /** The export's own label: `NORMAL`, `ELEVATED` or `NOTABLE`. */
  readonly howUnusual: string;
}

/** One quarter of the quarterly activity export. */
export interface QuarterFigures {
  readonly year: number;
  readonly quarter: number;
  readonly isElectionYear: boolean;
  readonly votes: number | null;
  readonly documents: number | null;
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

/** `t` / `true` in the export. */
const flag = (row: CsvRow, key: string): boolean => /^(t|true)$/i.test(field(row, key));

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

const isYear = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0;
const isQuarter = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 1 && value <= 4;

/** Rows of the October–December comparison export; a row without a year is skipped. */
export function parseAutumnRows(rows: readonly CsvRow[]): ParseResult<AutumnFigures> {
  return parsed(rows, (row) => {
    const year = numberField(row, 'year');
    if (!isYear(year)) return null;
    return {
      year,
      isElectionYear: flag(row, 'is_election_year'),
      votes: numberField(row, 'total_ballots'),
      documents: numberField(row, 'documents_produced'),
      attendance: numberField(row, 'attendance_rate'),
      usualVotes: numberField(row, 'baseline_ballots'),
      usualDocuments: numberField(row, 'baseline_docs'),
      votesChange: numberField(row, 'ballot_percent_change'),
      documentsChange: numberField(row, 'doc_percent_change'),
      howUnusual: field(row, 'activity_classification'),
    };
  });
}

/** Rows of the quarterly activity export; a row without a year or quarter is skipped. */
export function parseSeasonalQuarterRows(rows: readonly CsvRow[]): ParseResult<QuarterFigures> {
  return parsed(rows, (row) => {
    const year = numberField(row, 'year');
    const quarter = numberField(row, 'quarter');
    if (!isYear(year) || !isQuarter(quarter)) return null;
    return {
      year,
      quarter,
      isElectionYear: flag(row, 'is_election_year'),
      votes: numberField(row, 'total_ballots'),
      documents: numberField(row, 'documents_produced'),
    };
  });
}

const twoDecimals = (value: number | null): number | string => (value === null ? '' : Math.round(value * 100) / 100);
const cell = (value: number | null): number | string => value ?? '';

/** Every autumn, sorted by year, election years marked `yes`. Values keep two decimals. */
export function autumnsSummary(autumns: readonly AutumnFigures[]): SummaryTable {
  const rows = [...autumns].sort((a, b) => a.year - b.year).map((a) => [
    a.year, a.isElectionYear ? 'yes' : 'no', cell(a.votes), cell(a.documents), twoDecimals(a.attendance),
    twoDecimals(a.usualVotes), twoDecimals(a.usualDocuments), twoDecimals(a.votesChange), twoDecimals(a.documentsChange),
    a.howUnusual,
  ]);
  return {
    columns: ['year', 'election_year', 'votes', 'documents', 'attendance', 'usual_votes', 'usual_documents',
      'votes_change', 'documents_change', 'how_unusual'],
    rows,
  };
}

/** The quarters of election years only, sorted by year and quarter. */
export function electionQuartersSummary(quarters: readonly QuarterFigures[]): SummaryTable {
  const rows = quarters.filter((q) => q.isElectionYear)
    .sort((a, b) => a.year - b.year || a.quarter - b.quarter)
    .map((q) => [q.year, q.quarter, cell(q.votes), cell(q.documents)]);
  return { columns: ['year', 'quarter', 'votes', 'documents'], rows };
}

/** The last day of the newest October–December (`2025-12-31`); `null` without autumns. */
export function newestAutumnEnd(autumns: readonly AutumnFigures[]): string | null {
  if (autumns.length === 0) return null;
  return `${Math.max(...autumns.map((a) => a.year))}-${AUTUMN_END}`;
}

/** The last day of the newest quarter (`2026-06-30`); `null` without quarters. */
export function newestQuarterEndOf(quarters: readonly Pick<QuarterFigures, 'year' | 'quarter'>[]): string | null {
  let newest: Pick<QuarterFigures, 'year' | 'quarter'> | null = null;
  for (const q of quarters) {
    if (!newest || q.year > newest.year || (q.year === newest.year && q.quarter > newest.quarter)) newest = q;
  }
  return newest ? `${newest.year}-${QUARTER_ENDS[newest.quarter - 1]}` : null;
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

/** A row of `pre-election-autumns.csv`. */
export type Autumn = AutumnFigures;

/** A row of `pre-election-quarters.csv`. */
export interface ElectionQuarter {
  readonly year: number;
  readonly quarter: number;
  readonly votes: number | null;
  readonly documents: number | null;
}

/** Rows of `pre-election-autumns.csv`; a row without a year is skipped, an empty value stays `null`, never 0. */
export function parseAutumnsSummary(rows: readonly CSVRow[]): Autumn[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    if (!isYear(year)) return [];
    return [{
      year,
      isElectionYear: cellText(row, 'election_year') === 'yes',
      votes: cellNumber(row, 'votes'),
      documents: cellNumber(row, 'documents'),
      attendance: cellNumber(row, 'attendance'),
      usualVotes: cellNumber(row, 'usual_votes'),
      usualDocuments: cellNumber(row, 'usual_documents'),
      votesChange: cellNumber(row, 'votes_change'),
      documentsChange: cellNumber(row, 'documents_change'),
      howUnusual: cellText(row, 'how_unusual'),
    }];
  });
}

/** Rows of `pre-election-quarters.csv`; unreadable rows are skipped. */
export function parseElectionQuartersSummary(rows: readonly CSVRow[]): ElectionQuarter[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const quarter = cellNumber(row, 'quarter');
    if (!isYear(year) || !isQuarter(quarter)) return [];
    return [{ year, quarter, votes: cellNumber(row, 'votes'), documents: cellNumber(row, 'documents') }];
  });
}
