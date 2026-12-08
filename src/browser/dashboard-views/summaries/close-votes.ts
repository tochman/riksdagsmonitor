/**
 * @module DashboardViews/Summaries/CloseVotes
 * @description The *closest votes* summary (U5 Step 17a): each session's
 * closest votes with the session's vote and narrow-vote counts, built by the
 * prebuild with U3's `closestVotes` and read back by the view.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { closestVotes, type CloseVote } from '../../shared/analytics/close-votes.js';
import type { BallotPartyRecord } from '../../shared/analytics/records.js';
import { sessionRange } from '../../dashboard-framework/periods.js';
import type { CSVRow } from '../../shared/types.js';
import { cellText } from '../shared.js';
import { numbers, periodsOf, type SummaryTable } from './common.js';

/** How many of a session's closest votes the view lists, and so the summary keeps. */
export const CLOSE_VOTES_LIMIT = 15;

/** A vote decided by this margin or less counts as a narrow vote. */
export const NARROW_MARGIN = 20;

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
