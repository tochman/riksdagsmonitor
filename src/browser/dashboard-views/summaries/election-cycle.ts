/**
 * @module DashboardViews/Summaries/ElectionCycle
 * @description The Election cycle dashboard's prepared files (US-0106 U13,
 * US12.1): the chamber's figures per year (votes, documents, motions,
 * government bills, attendance, and how many months of the year the data
 * holds) and each party's winning share per half-year. The builders run at
 * build time over three CIA exports; the views read the small files with the
 * parsers here.
 *
 * The yearly figures come from the election-cycle comparison, the one export
 * whose votes match the refined board (461 and 426 for 2019 and 2020). The
 * quarterly activity export tells how far the newest year runs (2026 holds
 * two quarters, so six months) and gives the data date: the end of its
 * newest quarter. The party export has the winning share only per quarter
 * and no vote counts to weight by, so a half-year is the plain mean of its
 * quarters; a half-year with one quarter is kept and marked as such.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';

/** The Election cycle files under `cia-data/`. */
export const ELECTION_CYCLE_FILES = {
  years: 'summaries/election-cycle-years.csv',
  parties: 'summaries/election-cycle-party-halves.csv',
} as const;

/** The Election cycle files as view sources (site-only, so no GitHub fallback). */
export const ELECTION_CYCLE_SOURCES = {
  years: { path: `/cia-data/${ELECTION_CYCLE_FILES.years}` },
  parties: { path: `/cia-data/${ELECTION_CYCLE_FILES.parties}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const ELECTION_CYCLE_EXPORTS = {
  years: 'election-cycle/view_election_cycle_comparative_analysis_sample.csv',
  quarters: 'seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv',
  parties: 'party/distribution_party_effectiveness_trends.csv',
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const ELECTION_CYCLE_EXPORT_COLUMNS = {
  years: ['year', 'total_ballots', 'documents_produced', 'motions_filed', 'proposals_filed', 'attendance_rate'],
  quarters: ['year', 'quarter'],
  parties: ['party', 'year', 'quarter', 'avg_win_rate'],
} as const;

/** `-` in the party export is members outside a party, not a party. */
const NO_PARTY = '-';
const MONTHS_PER_QUARTER = 3;
const QUARTER_ENDS = ['03-31', '06-30', '09-30', '12-31'] as const;

/** One year of the election-cycle comparison. `null`: the export has no value. */
export interface YearFigures {
  readonly year: number;
  readonly votes: number | null;
  readonly documents: number | null;
  readonly motions: number | null;
  readonly bills: number | null;
  /** Members present for votes, 0–100. */
  readonly attendance: number | null;
}

/** A year and quarter of the quarterly activity export. */
export interface YearQuarter {
  readonly year: number;
  readonly quarter: number;
}

/** One party's winning share in one quarter, 0–100. */
export interface PartyQuarter extends YearQuarter {
  readonly party: string;
  readonly winShare: number;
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

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

const isYear = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0;
const isQuarter = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 1 && value <= 4;

/** Rows of the election-cycle comparison; a row without a year is skipped. */
export function parseComparativeRows(rows: readonly CsvRow[]): ParseResult<YearFigures> {
  return parsed(rows, (row) => {
    const year = numberField(row, 'year');
    if (!isYear(year)) return null;
    return {
      year,
      votes: numberField(row, 'total_ballots'),
      documents: numberField(row, 'documents_produced'),
      motions: numberField(row, 'motions_filed'),
      bills: numberField(row, 'proposals_filed'),
      attendance: numberField(row, 'attendance_rate'),
    };
  });
}

/** Rows of the quarterly activity export, reduced to their year and quarter. */
export function parseQuarterRows(rows: readonly CsvRow[]): ParseResult<YearQuarter> {
  return parsed(rows, (row) => {
    const year = numberField(row, 'year');
    const quarter = numberField(row, 'quarter');
    return isYear(year) && isQuarter(quarter) ? { year, quarter } : null;
  });
}

/** Rows of the party effectiveness export; members outside a party and rows without a share are skipped. */
export function parsePartyQuarterRows(rows: readonly CsvRow[]): ParseResult<PartyQuarter> {
  return parsed(rows, (row) => {
    const party = field(row, 'party');
    const year = numberField(row, 'year');
    const quarter = numberField(row, 'quarter');
    const winShare = numberField(row, 'avg_win_rate');
    if (!party || party === NO_PARTY || !isYear(year) || !isQuarter(quarter) || winShare === null) return null;
    return { party, year, quarter, winShare };
  });
}

/** Months of each year the quarterly export holds: three per quarter up to the year's newest quarter. */
function monthsPerYear(quarters: readonly YearQuarter[]): Map<number, number> {
  const months = new Map<number, number>();
  for (const { year, quarter } of quarters) {
    months.set(year, Math.max(months.get(year) ?? 0, quarter * MONTHS_PER_QUARTER));
  }
  return months;
}

const cell = (value: number | null): string | number => value ?? '';

/**
 * The figures per year, sorted by year, with the months of the year the data
 * holds (12 unless the quarterly export ends earlier in that year).
 */
export function electionCycleYearsSummary(years: readonly YearFigures[], quarters: readonly YearQuarter[]): SummaryTable {
  const months = monthsPerYear(quarters);
  const rows = [...years].sort((a, b) => a.year - b.year).map((y) => [
    y.year, cell(y.votes), cell(y.documents), cell(y.motions), cell(y.bills), cell(y.attendance), months.get(y.year) ?? 12,
  ]);
  return { columns: ['year', 'votes', 'documents', 'motions', 'government_bills', 'attendance', 'months'], rows };
}

const halfOf = (quarter: number): number => (quarter <= 2 ? 1 : 2);
const twoDecimals = (value: number): number => Math.round(value * 100) / 100;

/** Each party's winning share per half-year: the plain mean of the half-year's quarters, and how many there are. */
export function partyHalvesSummary(quarters: readonly PartyQuarter[]): SummaryTable {
  const halves = new Map<string, { party: string; year: number; half: number; shares: number[] }>();
  for (const q of quarters) {
    const key = `${q.party}|${q.year}|${halfOf(q.quarter)}`;
    const entry = halves.get(key) ?? { party: q.party, year: q.year, half: halfOf(q.quarter), shares: [] };
    entry.shares.push(q.winShare);
    halves.set(key, entry);
  }
  const rows = [...halves.values()]
    .sort((a, b) => a.party.localeCompare(b.party, 'sv') || a.year - b.year || a.half - b.half)
    .map((h) => [h.party, h.year, h.half, twoDecimals(h.shares.reduce((sum, s) => sum + s, 0) / h.shares.length), h.shares.length]);
  return { columns: ['party', 'year', 'half', 'win_share', 'quarters'], rows };
}

/** The last day of the newest quarter (`2026-06-30`); `null` without quarters. */
export function newestQuarterEnd(quarters: readonly YearQuarter[]): string | null {
  let newest: YearQuarter | null = null;
  for (const q of quarters) {
    if (!newest || q.year > newest.year || (q.year === newest.year && q.quarter > newest.quarter)) newest = q;
  }
  return newest ? `${newest.year}-${QUARTER_ENDS[newest.quarter - 1]}` : null;
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

/** A row of `election-cycle-years.csv`. */
export interface ElectionYear extends YearFigures {
  /** Months of the year the data holds; under 12 for a year still running. */
  readonly months: number;
}

/** A row of `election-cycle-party-halves.csv`. */
export interface PartyHalf {
  readonly party: string;
  readonly year: number;
  /** 1: January–June, 2: July–December. */
  readonly half: number;
  readonly winShare: number;
  /** How many quarters the mean rests on (1 or 2). */
  readonly quarters: number;
}

/** Rows of `election-cycle-years.csv`; a row without a year is skipped, an empty value stays `null`, never 0. */
export function parseYearsSummary(rows: readonly CSVRow[]): ElectionYear[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    if (!isYear(year)) return [];
    return [{
      year,
      votes: cellNumber(row, 'votes'),
      documents: cellNumber(row, 'documents'),
      motions: cellNumber(row, 'motions'),
      bills: cellNumber(row, 'government_bills'),
      attendance: cellNumber(row, 'attendance'),
      months: cellNumber(row, 'months') ?? 12,
    }];
  });
}

/** Rows of `election-cycle-party-halves.csv`; unreadable rows are skipped. */
export function parsePartyHalvesSummary(rows: readonly CSVRow[]): PartyHalf[] {
  return rows.flatMap((row) => {
    const party = cellText(row, 'party');
    const year = cellNumber(row, 'year');
    const half = cellNumber(row, 'half');
    const winShare = cellNumber(row, 'win_share');
    if (!party || !isYear(year) || (half !== 1 && half !== 2) || winShare === null) return [];
    return [{ party, year, half, winShare, quarters: cellNumber(row, 'quarters') ?? 2 }];
  });
}
