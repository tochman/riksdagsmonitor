/**
 * @module DashboardViews/Summaries/CloseVotes
 * @description The Close votes dashboard's two files (US-0106 U5, US4.1,
 * AC4.1.1–AC4.1.4), built by the prebuild from the per-vote ballot export
 * and read back by the views.
 *
 * - `close-votes.csv` holds the {@link CLOSE_VOTES_SHOWN} closest votes of
 *   one session, smallest margin first and equal margins newest first (U3's
 *   `closestVotes` order). The session is chosen by rule, not by a fixed
 *   value: the newest with at least {@link FULL_RECORDS_VOTES} recorded
 *   votes, the newest with full vote-by-vote records (2013/14 in the export;
 *   no later session has more than 46). With no session that full, the one
 *   with the most recorded votes is used, so the file is never empty.
 * - `close-votes-sessions.csv` holds every session's recorded votes, its
 *   close votes (a margin under {@link CLOSE_MARGIN}) and whether it has full
 *   records; the "More charts" view shows the full-records sessions.
 *
 * A vote where fewer than half the seats voted yes or no is left out of the
 * closest votes and the close-vote counts (settled at plan approval, open
 * point 1, choice A): in FiU18 (21–18) 268 members abstained, so its margin
 * says little about how divided the chamber was. The seats are the sum of
 * the party totals of the vote, the chamber's 349. Votes are counted as U3
 * counts them: one per ballot and concern, sessions cut by vote date.
 * Earlier (U5) this file held 15 votes for every session, with each
 * session's vote and narrow-vote counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { closestVotes, type CloseVote } from '../../shared/analytics/close-votes.js';
import { groupPartyRowsByVote, type BallotPartyRecord } from '../../shared/analytics/records.js';
import { sessionRange } from '../../dashboard-framework/periods.js';
import type { CSVRow } from '../../shared/types.js';
import { cellText } from '../shared.js';
import { numbers, periodsOf, type SummaryTable } from './common.js';

/** How many of the session's closest votes the chart shows, and so the file keeps (the board's seven). */
export const CLOSE_VOTES_SHOWN = 7;

/** A session with at least this many recorded votes has full vote-by-vote records. */
export const FULL_RECORDS_VOTES = 200;

/** A vote won by fewer than this many votes counts as close. */
export const CLOSE_MARGIN = 10;

/** The ballot export columns the builder reads; a missing one fails the build. */
export const CLOSE_VOTES_EXPORT_COLUMNS = [
  'ballot_id', 'embedded_id_concern', 'embedded_id_party', 'committee_report', 'title', 'vote_date',
  'yes_votes', 'no_votes', 'party_total_votes', 'party_abstain_votes',
] as const;

/** The closest left-out vote of a session, which the chart note names. */
export interface LeftOutVote {
  readonly report: string;
  readonly yes: number;
  readonly no: number;
  /** The members who abstained: the sum of the party abstentions. */
  readonly abstain: number;
}

/** One session's votes, as the sessions file holds them. */
export interface SessionVotes {
  readonly session: string;
  /** Every recorded vote of the session. */
  readonly votes: number;
  /** Of those, the votes won by fewer than {@link CLOSE_MARGIN}, left-out votes not counted. */
  readonly closeVotes: number;
  /** Whether the session has at least {@link FULL_RECORDS_VOTES} recorded votes. */
  readonly fullRecords: boolean;
  /** The votes left out because fewer than half the seats voted yes or no. */
  readonly leftOut: number;
  /** The left-out vote with the smallest margin; `null` when none is left out. */
  readonly leftOutClosest: LeftOutVote | null;
}

/** A session's counts with the date of its newest vote, for the data date. */
export interface SessionCounts extends SessionVotes {
  /** The newest vote date (`YYYY-MM-DD`); `null` without votes. */
  readonly newestVote: string | null;
}

/** What both files are built from: every session's counts, the chosen session and its closest votes. */
export interface CloseVotesAnalysis {
  /** Every session in the export, oldest first. */
  readonly sessions: readonly SessionCounts[];
  /** The session the closest votes are from; `null` without votes. */
  readonly chosen: SessionCounts | null;
  /** The chosen session's closest votes, at most {@link CLOSE_VOTES_SHOWN}. */
  readonly closest: readonly CloseVote[];
}

/** One of the closest votes, as `close-votes.csv` holds it. */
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
}

/** The seats and the abstentions of each vote: the sums of its party totals and party abstentions. */
function seatsByVote(rows: readonly BallotPartyRecord[]): Map<string, { readonly seats: number; readonly abstain: number }> {
  const byVote = new Map<string, { seats: number; abstain: number }>();
  for (const [voteId, parties] of groupPartyRowsByVote(rows)) {
    const all = [...parties.values()];
    byVote.set(voteId, {
      seats: all.reduce((sum, row) => sum + row.partyTotalVotes, 0),
      abstain: all.reduce((sum, row) => sum + row.partyAbstainVotes, 0),
    });
  }
  return byVote;
}

/** Whether at least half the seats voted yes or no, so the margin is counted. */
export function isCounted(vote: Pick<CloseVote, 'yes' | 'no'>, seats: number): boolean {
  return (vote.yes + vote.no) * 2 >= seats;
}

/** The newest session with full records; otherwise the one with the most votes, the newest on a tie. */
function chooseSession(sessions: readonly SessionCounts[]): SessionCounts | null {
  const full = sessions.filter((s) => s.fullRecords);
  if (full.length > 0) return full.at(-1)!;
  return sessions.reduce<SessionCounts | null>((best, s) => (best === null || s.votes >= best.votes ? s : best), null);
}

/** Every session's counts, the chosen session and its closest votes. */
export function analyseCloseVotes(rows: readonly BallotPartyRecord[]): CloseVotesAnalysis {
  const byVote = seatsByVote(rows);
  const counted = (vote: CloseVote): boolean => isCounted(vote, byVote.get(vote.voteId)?.seats ?? 0);
  const bySession = new Map<string, CloseVote[]>();
  const sessions: SessionCounts[] = [];
  for (const session of periodsOf(rows, 'session')) {
    const range = sessionRange(session);
    if (!range) continue;
    const votes = closestVotes(rows, { from: range.start, to: range.end });
    if (votes.length === 0) continue;
    const kept = votes.filter(counted);
    // closestVotes orders by margin, so the first left-out vote is the closest.
    const left = votes.filter((vote) => !counted(vote));
    const first = left[0];
    bySession.set(session, kept);
    sessions.push({
      session,
      votes: votes.length,
      closeVotes: kept.filter((vote) => vote.margin < CLOSE_MARGIN).length,
      fullRecords: votes.length >= FULL_RECORDS_VOTES,
      leftOut: left.length,
      leftOutClosest: first
        ? { report: first.committeeReport, yes: first.yes, no: first.no, abstain: byVote.get(first.voteId)?.abstain ?? 0 }
        : null,
      newestVote: votes.reduce((newest, vote) => (vote.voteDate > newest ? vote.voteDate : newest), votes[0]!.voteDate),
    });
  }
  const chosen = chooseSession(sessions);
  const closest = chosen ? (bySession.get(chosen.session) ?? []).slice(0, CLOSE_VOTES_SHOWN) : [];
  return { sessions, chosen, closest };
}

/** `close-votes.csv`: the chosen session's closest votes, ranked. */
export function closeVotesSummary(analysis: CloseVotesAnalysis): SummaryTable {
  const session = analysis.chosen?.session ?? '';
  return {
    columns: ['session', 'rank', 'vote_id', 'ballot_id', 'committee_report', 'title', 'vote_date', 'yes', 'no', 'margin'],
    rows: analysis.closest.map((vote, i) => [session, i + 1, vote.voteId, vote.ballotId, vote.committeeReport, vote.title,
      vote.voteDate, vote.yes, vote.no, vote.margin]),
  };
}

/**
 * `close-votes-sessions.csv`: every session's votes, close votes, full-records
 * flag (1 or 0), left-out votes and the closest left-out vote (empty cells
 * when none is left out).
 */
export function closeVotesSessionsSummary(analysis: CloseVotesAnalysis): SummaryTable {
  return {
    columns: ['session', 'votes', 'close_votes', 'full_records',
      'left_out', 'left_out_report', 'left_out_yes', 'left_out_no', 'left_out_abstain'],
    rows: analysis.sessions.map((s) => {
      const c = s.leftOutClosest;
      return [s.session, s.votes, s.closeVotes, s.fullRecords ? 1 : 0, s.leftOut,
        c?.report ?? '', c?.yes ?? '', c?.no ?? '', c?.abstain ?? ''];
    }),
  };
}

/** Rows of `close-votes.csv`; unreadable rows are skipped. */
export function parseCloseVotesSummary(rows: readonly CSVRow[]): CloseVoteSummaryRow[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['rank', 'yes', 'no', 'margin']);
    const session = cellText(row, 'session');
    const voteId = cellText(row, 'vote_id');
    if (!counts || !session || !voteId) return [];
    const [rank, yes, no, margin] = counts as [number, number, number, number];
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
    }];
  });
}

/** The closest left-out vote of a row; `null` without a report or readable counts. */
function leftOutOf(row: CSVRow): LeftOutVote | null {
  const report = cellText(row, 'left_out_report');
  const counts = report ? numbers(row, ['left_out_yes', 'left_out_no', 'left_out_abstain']) : null;
  if (!report || !counts) return null;
  const [yes, no, abstain] = counts as [number, number, number];
  return { report, yes, no, abstain };
}

/** Rows of `close-votes-sessions.csv`; unreadable rows are skipped. A row without the left-out columns has none left out. */
export function parseCloseVotesSessions(rows: readonly CSVRow[]): SessionVotes[] {
  return rows.flatMap((row) => {
    const counts = numbers(row, ['votes', 'close_votes', 'full_records']);
    const session = cellText(row, 'session');
    if (!counts || !session) return [];
    const [votes, closeVotes, full] = counts as [number, number, number];
    const leftOut = numbers(row, ['left_out'])?.[0] ?? 0;
    return [{ session, votes, closeVotes, fullRecords: full === 1, leftOut, leftOutClosest: leftOut > 0 ? leftOutOf(row) : null }];
  });
}
