/**
 * @module DashboardViews/Summaries
 * @description The small per-view summaries of the ballot export (U5,
 * Step 17a, AC1.7.1). The full export is 14 MB; *votes with the government*,
 * *closest votes* and *attendance* each need a few hundred rows of it. The
 * prebuild (`scripts/build-dashboard-summaries.ts`) runs the builders below
 * over the full export with U3's own analytics and writes
 * `cia-data/summaries/<view>.csv`; the views read those files with the
 * parsers below. Because the builders call the same analytics the views used
 * to call in the browser, the figures are unchanged.
 *
 * Step 17b (Build and Test loop-back 1) adds two more: *committee workload*
 * reads `committee-workload.csv` (counts per committee and year) instead of
 * the 11 MB committee-decisions export, and the *attendance* member lookup
 * reads `attendance-members.csv` (serving members, five columns) instead of
 * the 60-column member export.
 *
 * The builders are pure and shared by the prebuild, the views' tests and the
 * summary tests; the browser bundle uses only the parsers.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { governmentAlignment } from '../shared/analytics/alignment.js';
import { partyAttendance } from '../shared/analytics/attendance.js';
import { closestVotes, type CloseVote } from '../shared/analytics/close-votes.js';
import { periodOfVote, type PeriodKind } from '../shared/analytics/periods.js';
import {
  groupPartyRowsByVote,
  type AnnualCommitteeDocuments,
  type BallotPartyRecord,
  type CommitteeDecision,
  type GovernmentRole,
  type Politician,
} from '../shared/analytics/records.js';
import { committeeWorkload, type CommitteeWorkload } from '../shared/analytics/workload.js';
import { sessionRange } from '../dashboard-framework/periods.js';
import type { CsvSource } from '../dashboard-framework/types.js';
import type { CSVRow } from '../shared/types.js';
import { cellNumber, cellText } from './shared.js';

/** How many of a session's closest votes the view lists, and so the summary keeps. */
export const CLOSE_VOTES_LIMIT = 15;

/** A vote decided by this margin or less counts as a narrow vote. */
export const NARROW_MARGIN = 20;

/** The summary files under `cia-data/`, by view. */
export const SUMMARY_FILES = {
  governmentAlignment: 'summaries/government-alignment.csv',
  closeVotes: 'summaries/close-votes.csv',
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
  closeVotes: { path: `/cia-data/${SUMMARY_FILES.closeVotes}` },
  attendance: { path: `/cia-data/${SUMMARY_FILES.attendance}` },
  attendanceMembers: { path: `/cia-data/${SUMMARY_FILES.attendanceMembers}` },
  committeeWorkload: { path: `/cia-data/${SUMMARY_FILES.committeeWorkload}` },
} as const satisfies Record<string, CsvSource>;

/** A summary as columns and rows, ready to write as CSV. */
export interface SummaryTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly (string | number)[])[];
}

/** One party's alignment with the government in one session or term. */
export interface AlignmentSummaryRow {
  readonly kind: 'session' | 'term';
  readonly period: string;
  /** The period holds the newest vote in the export. */
  readonly latest: boolean;
  readonly party: string;
  readonly withGovernment: number;
  readonly counted: number;
  readonly ballotsCounted: number;
}

/** One of a session's closest votes, with the session's counts. */
export interface CloseVoteSummaryRow {
  readonly session: string;
  readonly rank: number;
  readonly voteId: string;
  readonly ballotId: string;
  readonly committeeReport: string;
  readonly title: string;
  readonly voteDate: string;
  readonly yes: number;
  readonly no: number;
  readonly margin: number;
  readonly sessionVotes: number;
  readonly sessionNarrow: number;
}

/** One party's attendance in one session, with the session's vote count. */
export interface AttendanceSummaryRow {
  readonly session: string;
  readonly party: string;
  readonly presentShare: number;
  readonly partyVotes: number;
  readonly sessionVotes: number;
}

function periodsOf(rows: readonly BallotPartyRecord[], kind: PeriodKind): string[] {
  return [...new Set(rows.map((row) => periodOfVote(row, kind)))].filter(Boolean).sort();
}

function rowsIn(rows: readonly BallotPartyRecord[], kind: PeriodKind, period: string): BallotPartyRecord[] {
  return rows.filter((row) => periodOfVote(row, kind) === period);
}

/**
 * Every party's votes with the government per session and per term, so the
 * view can show a period and the one before it. `latest` marks the session and
 * term of the newest vote, the periods the view offers.
 */
export function alignmentSummary(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[]): SummaryTable {
  const newest = rows.reduce<BallotPartyRecord | null>((a, b) => (a === null || b.voteDate > a.voteDate ? b : a), null);
  const out: (string | number)[][] = [];
  for (const kind of ['session', 'term'] as const) {
    const latest = newest ? periodOfVote(newest, kind) : '';
    for (const period of periodsOf(rows, kind)) {
      const result = governmentAlignment(rowsIn(rows, kind, period), roles, kind);
      for (const share of result.shares) {
        out.push([kind, period, period === latest ? 1 : 0, share.party, share.withGovernment, share.counted, result.ballotsCounted]);
      }
    }
  }
  return { columns: ['period_kind', 'period', 'latest', 'party', 'with_government', 'counted', 'ballots_counted'], rows: out };
}

/** Each session's closest votes (at most {@link CLOSE_VOTES_LIMIT}), with its vote and narrow-vote counts. */
export function closeVotesSummary(rows: readonly BallotPartyRecord[]): SummaryTable {
  const out: (string | number)[][] = [];
  for (const session of periodsOf(rows, 'session')) {
    const range = sessionRange(session);
    if (!range) continue;
    const votes: CloseVote[] = closestVotes(rows, { from: range.start, to: range.end });
    const narrow = votes.filter((vote) => vote.margin <= NARROW_MARGIN).length;
    votes.slice(0, CLOSE_VOTES_LIMIT).forEach((vote, i) => {
      out.push([session, i + 1, vote.voteId, vote.ballotId, vote.committeeReport, vote.title, vote.voteDate,
        vote.yes, vote.no, vote.margin, votes.length, narrow]);
    });
  }
  return {
    columns: ['session', 'rank', 'vote_id', 'ballot_id', 'committee_report', 'title', 'vote_date',
      'yes', 'no', 'margin', 'session_votes', 'session_narrow'],
    rows: out,
  };
}

/** Each party's attendance per session, with the session's vote count. */
export function attendanceSummary(rows: readonly BallotPartyRecord[]): SummaryTable {
  const out: (string | number)[][] = [];
  for (const session of periodsOf(rows, 'session')) {
    const sessionRows = rowsIn(rows, 'session', session);
    const votes = groupPartyRowsByVote(sessionRows).size;
    for (const party of partyAttendance(sessionRows, 'session')) {
      out.push([session, party.party, party.presentShare, party.votes, votes]);
    }
  }
  return { columns: ['session', 'party', 'present_share', 'party_votes', 'session_votes'], rows: out };
}

/**
 * Matters received and reports delivered per committee and year (Step 17b):
 * U3's `committeeWorkload` over the yearly document counts and the 11 MB
 * committee-decisions export, so the view reads a few hundred rows.
 */
export function workloadSummary(
  documents: readonly AnnualCommitteeDocuments[],
  decisions: readonly CommitteeDecision[],
): SummaryTable {
  return {
    columns: ['year', 'committee', 'received', 'reported'],
    rows: committeeWorkload(documents, decisions).map((row) => [row.year, row.committee, row.received, row.reported]),
  };
}

/**
 * The serving members, with only the columns the attendance member lookup
 * reads (Step 17b), from the 60-column member export. The columns keep the
 * export's names, so `parsePoliticians` reads the summary as it read the export.
 */
export function attendanceMembersSummary(politicians: readonly Politician[]): SummaryTable {
  return {
    columns: ['person_id', 'first_name', 'last_name', 'party', 'active'],
    rows: politicians.filter((p) => p.active).map((p) => [p.personId, p.firstName, p.lastName, p.party, 't']),
  };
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
function numbers(row: CSVRow, keys: readonly string[]): number[] | null {
  const values = keys.map((key) => cellNumber(row, key));
  return values.every((value): value is number => value !== null) ? values : null;
}

/** Rows of `government-alignment.csv`; unreadable rows are skipped, never counted as 0. */
export function parseAlignmentSummary(rows: readonly CSVRow[]): AlignmentSummaryRow[] {
  return rows.flatMap((row) => {
    const kind = cellText(row, 'period_kind');
    const counts = numbers(row, ['latest', 'with_government', 'counted', 'ballots_counted']);
    const period = cellText(row, 'period');
    const party = cellText(row, 'party');
    if ((kind !== 'session' && kind !== 'term') || !counts || !period || !party) return [];
    const [latest, withGovernment, counted, ballotsCounted] = counts as [number, number, number, number];
    return [{ kind, period, latest: latest === 1, party, withGovernment, counted, ballotsCounted }];
  });
}

/** Rows of `close-votes.csv`; unreadable rows are skipped. */
export function parseCloseVotesSummary(rows: readonly CSVRow[]): CloseVoteSummaryRow[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['rank', 'yes', 'no', 'margin', 'session_votes', 'session_narrow']);
    const session = cellText(row, 'session');
    const voteId = cellText(row, 'vote_id');
    if (!counts || !session || !voteId) return [];
    const [rank, yes, no, margin, sessionVotes, sessionNarrow] = counts as [number, number, number, number, number, number];
    return [{
      session,
      rank,
      voteId,
      ballotId: cellText(row, 'ballot_id'),
      committeeReport: cellText(row, 'committee_report'),
      // Keep the title as written: it may hold line breaks.
      title: String(row.title ?? ''),
      voteDate: cellText(row, 'vote_date'),
      yes,
      no,
      margin,
      sessionVotes,
      sessionNarrow,
    }];
  });
}

/** Rows of `committee-workload.csv`; unreadable rows are skipped, never counted as 0. */
export function parseWorkloadSummary(rows: readonly CSVRow[]): CommitteeWorkload[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['year', 'received', 'reported']);
    const committee = cellText(row, 'committee');
    if (!counts || !committee) return [];
    const [year, received, reported] = counts as [number, number, number];
    return [{ committee, year, received, reported }];
  });
}

/** Rows of `attendance.csv`; unreadable rows are skipped. */
export function parseAttendanceSummary(rows: readonly CSVRow[]): AttendanceSummaryRow[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['present_share', 'party_votes', 'session_votes']);
    const session = cellText(row, 'session');
    const party = cellText(row, 'party');
    if (!counts || !session || !party) return [];
    const [presentShare, partyVotes, sessionVotes] = counts as [number, number, number];
    return [{ session, party, presentShare, partyVotes, sessionVotes }];
  });
}
