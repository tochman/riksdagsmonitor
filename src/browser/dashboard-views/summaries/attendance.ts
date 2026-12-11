/**
 * @module DashboardViews/Summaries/Attendance
 * @description The Attendance dashboard's party file (US-0106 U4, US3.1,
 * AC3.1.4): `attendance.csv` holds each party's votes, votes missed and
 * present share for every full year of the yearly party votes export
 * (`party/distribution_annual_party_votes.csv`). The present share is
 * (votes − absent) / votes, as a percentage with four decimals, so the whole
 * percent and the one decimal the page shows are never rounded twice; a
 * party with no votes has no share, never 0 (FR2.4). The no-party row (`-`)
 * and the year not yet complete are left out. The builder runs at build time;
 * the views read the small file with the parser here. Earlier (U5) this file
 * held each party's attendance per session from the ballot export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';

/** The CIA exports the Attendance builders read, relative to the CIA data directory. */
export const ATTENDANCE_EXPORTS = {
  parties: 'party/distribution_annual_party_votes.csv',
  members: 'risk/view_politician_risk_summary_sample.csv',
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const ATTENDANCE_EXPORT_COLUMNS = {
  parties: ['year', 'party', 'vote_count', 'absent'],
  members: ['person_id', 'first_name', 'last_name', 'party', 'annual_absence_rate', 'annual_vote_count', 'latest_violation_date'],
} as const;

/** Members who sit for no party; not a party, so left out of the party file. */
const NO_PARTY = '-';

/** One party's member votes in one year: how many were cast or missed, and how many were missed. */
export interface PartyVoteYear {
  readonly year: number;
  readonly party: string;
  /** Member votes the party had in the year; `null` when the export has none. */
  readonly votes: number | null;
  /** Of those, the votes its members missed; `null` when the export has none. */
  readonly absent: number | null;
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

/** Rows of the yearly party votes export; a row without a year or party is skipped. */
export function parsePartyVoteRows(rows: readonly CsvRow[]): ParseResult<PartyVoteYear> {
  const records = rows.flatMap((row): PartyVoteYear[] => {
    const year = numberField(row, 'year');
    const party = field(row, 'party');
    if (!isYear(year) || party === '') return [];
    return [{ year, party, votes: numberField(row, 'vote_count'), absent: numberField(row, 'absent') }];
  });
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

/** The share of votes present, 0–100: (votes − absent) / votes; `null` without votes (FR2.4). */
export function presentShare(votes: number | null, absent: number | null): number | null {
  if (votes === null || absent === null || votes <= 0) return null;
  return ((votes - absent) / votes) * 100;
}

const fourDecimals = (value: number | null): number | string => (value === null ? '' : Math.round(value * 10_000) / 10_000);
const cell = (value: number | null): number | string => value ?? '';

/** Every party's votes, votes missed and present share for each full year up to `lastFullYear`, by year and party. */
export function attendanceSummary(years: readonly PartyVoteYear[], lastFullYear: number): SummaryTable {
  const rows = years
    .filter((y) => y.party !== NO_PARTY && y.year <= lastFullYear)
    .sort((a, b) => a.year - b.year || a.party.localeCompare(b.party, 'sv'))
    .map((y) => [y.year, y.party, cell(y.votes), cell(y.absent), fourDecimals(presentShare(y.votes, y.absent))]);
  return { columns: ['year', 'party', 'votes', 'absent', 'present_share'], rows };
}

/** Rows of `attendance.csv`; a row without a year or party is skipped, an empty count stays `null`, never 0. */
export function parseAttendanceSummary(rows: readonly CSVRow[]): PartyVoteYear[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const party = cellText(row, 'party');
    if (!isYear(year) || party === '') return [];
    return [{ year, party, votes: cellNumber(row, 'votes'), absent: cellNumber(row, 'absent') }];
  });
}
