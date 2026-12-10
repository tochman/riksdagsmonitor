/**
 * @module DashboardViews/Summaries/Common
 * @description What every per-view summary shares (U5 Step 17a; US-0106 U1
 * split): the summary files and their view sources, the table shape the
 * prebuild writes, its CSV writer, and the small helpers the builders and
 * parsers use.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { periodOfVote, type PeriodKind } from '../../shared/analytics/periods.js';
import type { BallotPartyRecord } from '../../shared/analytics/records.js';
import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber } from '../shared.js';

/** The summary files under `cia-data/`, by view. */
export const SUMMARY_FILES = {
  governmentAlignment: 'summaries/government-alignment.csv',
  governmentAlignmentTerms: 'summaries/government-alignment-terms.csv',
  closeVotes: 'summaries/close-votes.csv',
  closeVotesSessions: 'summaries/close-votes-sessions.csv',
  attendance: 'summaries/attendance.csv',
  attendanceMembers: 'summaries/attendance-members.csv',
  committeeWorkload: 'summaries/committee-workload.csv',
} as const;

/**
 * The summaries as view sources. They exist only on this site (the prebuild
 * writes them), so they have no GitHub fallback.
 */
export const SUMMARY_SOURCES = {
  governmentAlignment: { path: `/cia-data/${SUMMARY_FILES.governmentAlignment}` },
  governmentAlignmentTerms: { path: `/cia-data/${SUMMARY_FILES.governmentAlignmentTerms}` },
  closeVotes: { path: `/cia-data/${SUMMARY_FILES.closeVotes}` },
  closeVotesSessions: { path: `/cia-data/${SUMMARY_FILES.closeVotesSessions}` },
  attendance: { path: `/cia-data/${SUMMARY_FILES.attendance}` },
  attendanceMembers: { path: `/cia-data/${SUMMARY_FILES.attendanceMembers}` },
  committeeWorkload: { path: `/cia-data/${SUMMARY_FILES.committeeWorkload}` },
} as const satisfies Record<string, CsvSource>;

/** A summary as columns and rows, ready to write as CSV. */
export interface SummaryTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number)[])[];
}

function csvCell(value: string | number): string {
  const cell = String(value);
  return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

/** The summary as CSV (RFC 4180 quoting), header first, ending with a newline. */
export function summaryCsv(table: SummaryTable): string {
  return [table.columns, ...table.rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

/** Numbers of `keys` in `row`, or `null` when any is missing or not a number. */
export function numbers(row: CSVRow, keys: readonly string[]): number[] | null {
  const values = keys.map((key) => cellNumber(row, key));
  return values.every((value): value is number => value !== null) ? values : null;
}

/** The sessions or terms the votes fall in, sorted. */
export function periodsOf(rows: readonly BallotPartyRecord[], kind: PeriodKind): string[] {
  return [...new Set(rows.map((row) => periodOfVote(row, kind)))].filter(Boolean).sort();
}

/** The votes in one session or term. */
export function rowsIn(rows: readonly BallotPartyRecord[], kind: PeriodKind, period: string): BallotPartyRecord[] {
  return rows.filter((row) => periodOfVote(row, kind) === period);
}
