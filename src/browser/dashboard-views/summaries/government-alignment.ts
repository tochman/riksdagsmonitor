/**
 * @module DashboardViews/Summaries/GovernmentAlignment
 * @description The Government alignment dashboard's two files (US-0106 U6,
 * US5.1, AC5.1.1, AC5.1.2), built by the prebuild with U3's
 * `governmentAlignment` from the per-vote ballot export and the minister
 * roles, and read back by the views.
 *
 * - `government-alignment.csv` holds each party's votes with the government
 *   in one session. The session is chosen by the Close votes rule, not by a
 *   fixed value: the newest with at least {@link FULL_RECORDS_VOTES} counted
 *   votes (2013/14 in the export: 479; no later session has more than 46).
 *   With no session that full, the one with the most counted votes is used,
 *   so the file is never empty. Each row also says whether the party was in
 *   government on the session's last vote and its seats on its last vote of
 *   the session, which the view's finding needs.
 * - `government-alignment-terms.csv` holds the same counts per term, with
 *   whether the term has full records; the "More charts" view shows those.
 *
 * Votes are counted as U3 counts them: sessions by the vote's own `rm`, the
 * government on a date is every party with a minister that day, and a vote
 * where the government parties split evenly is skipped (2 of 481 in
 * 2013/14). The export's "no party" row (`-`) is left out of both files.
 * Earlier (U5) one file held every session and term, with the newest marked.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { governmentAlignment } from '../../shared/analytics/alignment.js';
import type { PeriodKind } from '../../shared/analytics/periods.js';
import { governmentPartiesOn, type BallotPartyRecord, type GovernmentRole } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { NO_PARTY } from '../existing/common.js';
import { cellText } from '../shared.js';
import { FULL_RECORDS_VOTES } from './close-votes.js';
import { numbers, periodsOf, rowsIn, type SummaryTable } from './common.js';

/** The ballot export columns the builder reads; a missing one fails the build. */
export const ALIGNMENT_BALLOT_COLUMNS = [
  'ballot_id', 'embedded_id_concern', 'embedded_id_party', 'rm', 'vote_date',
  'party_total_votes', 'party_yes_votes', 'party_no_votes',
] as const;

/** The minister role export columns the builder reads; a missing one fails the build. */
export const ALIGNMENT_ROLE_COLUMNS = ['party', 'role_code', 'from_date', 'to_date'] as const;

/** One party's alignment with the government in one session or term. */
export interface PartyAlignment {
  readonly party: string;
  /** Counted votes in which the party's majority matched the government side. */
  readonly withGovernment: number;
  /** Counted votes in which the party had a yes-or-no majority. */
  readonly counted: number;
  /** The party had a minister on the period's last vote. */
  readonly inGovernment: boolean;
  /** The party's members on its last vote of the period. */
  readonly seats: number;
}

/** One session's or term's alignment, every party's. */
export interface PeriodAlignment {
  readonly period: string;
  /** Votes with a government side. */
  readonly ballotsCounted: number;
  /** Whether the period has at least {@link FULL_RECORDS_VOTES} counted votes. */
  readonly fullRecords: boolean;
  /** The newest vote date of the period (`YYYY-MM-DD`). */
  readonly newestVote: string;
  /** By party code. */
  readonly parties: readonly PartyAlignment[];
}

/** What both files are built from: the chosen session and every term. */
export interface AlignmentAnalysis {
  /** The session the main chart shows; `null` without a counted vote. */
  readonly chosen: PeriodAlignment | null;
  /** Every term with a counted vote, oldest first. */
  readonly terms: readonly PeriodAlignment[];
}

/** One party's row of `government-alignment.csv`. */
export interface AlignmentSummaryRow {
  readonly session: string;
  readonly party: string;
  readonly withGovernment: number;
  readonly counted: number;
  readonly ballotsCounted: number;
  readonly inGovernment: boolean;
  readonly seats: number;
}

/** One party's row of `government-alignment-terms.csv`. */
export interface AlignmentTermRow {
  readonly term: string;
  readonly party: string;
  readonly withGovernment: number;
  readonly counted: number;
  readonly ballotsCounted: number;
  readonly inGovernment: boolean;
  readonly seats: number;
  readonly fullRecords: boolean;
}

/** Each party's members on its newest vote among `rows`. */
function seatsOnLastVote(rows: readonly BallotPartyRecord[]): Map<string, number> {
  const newest = new Map<string, BallotPartyRecord>();
  for (const row of rows) {
    const seen = newest.get(row.party);
    if (!seen || row.voteDate >= seen.voteDate) newest.set(row.party, row);
  }
  return new Map([...newest].map(([party, row]) => [party, row.partyTotalVotes]));
}

/** One period's alignment; `null` when no vote in it has a government side. */
function periodAlignment(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[], kind: PeriodKind,
  period: string): PeriodAlignment | null {
  const periodRows = rowsIn(rows, kind, period);
  const result = governmentAlignment(periodRows, roles, kind);
  if (result.ballotsCounted === 0) return null;
  const newestVote = periodRows.reduce((newest, row) => (row.voteDate > newest ? row.voteDate : newest), '');
  const government = governmentPartiesOn(roles, newestVote);
  const seats = seatsOnLastVote(periodRows);
  return {
    period,
    ballotsCounted: result.ballotsCounted,
    fullRecords: result.ballotsCounted >= FULL_RECORDS_VOTES,
    newestVote,
    parties: result.shares.filter((share) => share.party !== NO_PARTY).map((share) => ({
      party: share.party,
      withGovernment: share.withGovernment,
      counted: share.counted,
      inGovernment: government.has(share.party),
      seats: seats.get(share.party) ?? 0,
    })),
  };
}

/** Every session's or term's alignment, oldest first, leaving out periods with no counted vote. */
function periodsAlignment(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[], kind: PeriodKind): PeriodAlignment[] {
  return periodsOf(rows, kind).flatMap((period) => periodAlignment(rows, roles, kind, period) ?? []);
}

/** The newest session with full records; otherwise the one with the most counted votes, the newest on a tie. */
function chooseSession(sessions: readonly PeriodAlignment[]): PeriodAlignment | null {
  const full = sessions.filter((s) => s.fullRecords);
  if (full.length > 0) return full.at(-1)!;
  return sessions.reduce<PeriodAlignment | null>((best, s) => (best === null || s.ballotsCounted >= best.ballotsCounted ? s : best), null);
}

/** The chosen session's alignment and every term's. */
export function analyseAlignment(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[]): AlignmentAnalysis {
  return {
    chosen: chooseSession(periodsAlignment(rows, roles, 'session')),
    terms: periodsAlignment(rows, roles, 'term'),
  };
}

const flag = (value: boolean): number => (value ? 1 : 0);

/** `government-alignment.csv`: the chosen session's parties, by code. */
export function alignmentSummary(analysis: AlignmentAnalysis): SummaryTable {
  const chosen = analysis.chosen;
  return {
    columns: ['session', 'party', 'with_government', 'counted', 'ballots_counted', 'in_government', 'seats'],
    rows: chosen === null ? [] : chosen.parties.map((p) => [chosen.period, p.party, p.withGovernment, p.counted,
      chosen.ballotsCounted, flag(p.inGovernment), p.seats]),
  };
}

/** `government-alignment-terms.csv`: every term's parties, by term then code. */
export function alignmentTermsSummary(analysis: AlignmentAnalysis): SummaryTable {
  return {
    columns: ['term', 'party', 'with_government', 'counted', 'ballots_counted', 'in_government', 'seats', 'full_records'],
    rows: analysis.terms.flatMap((term) => term.parties.map((p) => [term.period, p.party, p.withGovernment, p.counted,
      term.ballotsCounted, flag(p.inGovernment), p.seats, flag(term.fullRecords)])),
  };
}

/** What both files' rows share: the period, the party and the counts. */
interface CommonRow {
  readonly period: string;
  readonly party: string;
  readonly withGovernment: number;
  readonly counted: number;
  readonly ballotsCounted: number;
  readonly inGovernment: boolean;
  readonly seats: number;
}

/** A row's period, party and counts; `null` when any cannot be read. */
function readRow(row: CSVRow, periodKey: 'session' | 'term'): CommonRow | null {
  const counts = numbers(row, ['with_government', 'counted', 'ballots_counted', 'in_government', 'seats']);
  const period = cellText(row, periodKey);
  const party = cellText(row, 'party');
  if (!counts || !period || !party) return null;
  const [withGovernment, counted, ballotsCounted, inGovernment, seats] = counts as [number, number, number, number, number];
  return { period, party, withGovernment, counted, ballotsCounted, inGovernment: inGovernment === 1, seats };
}

/** Rows of `government-alignment.csv`; unreadable rows are skipped, never counted as 0. */
export function parseAlignmentSummary(rows: readonly CSVRow[]): AlignmentSummaryRow[] {
  return rows.flatMap((row) => {
    const read = readRow(row, 'session');
    if (!read) return [];
    const { period, ...rest } = read;
    return [{ session: period, ...rest }];
  });
}

/** Rows of `government-alignment-terms.csv`; unreadable rows are skipped. */
export function parseAlignmentTerms(rows: readonly CSVRow[]): AlignmentTermRow[] {
  return rows.flatMap((row) => {
    const read = readRow(row, 'term');
    const full = numbers(row, ['full_records']);
    if (!read || !full) return [];
    const { period, ...rest } = read;
    return [{ term: period, ...rest, fullRecords: full[0] === 1 }];
  });
}
