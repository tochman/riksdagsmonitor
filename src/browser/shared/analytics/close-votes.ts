/**
 * @module Shared/Analytics/CloseVotes
 * @description The closest votes, smallest margin first (ParliamentAnalytics, US5.2).
 */
import type { BallotPartyRecord } from './records.js';

export interface CloseVote {
  voteId: string;
  ballotId: string;
  title: string;
  committeeReport: string;
  rm: string;
  voteDate: string;
  yes: number;
  no: number;
  margin: number;
}

/** Optional cap and inclusive date range for `closestVotes`. */
export interface CloseVoteOptions {
  limit?: number;
  from?: string;
  to?: string;
}

/**
 * One entry per vote (ballot and concern: a ballot can hold two votes), with margin = |yes − no| of the
 * whole chamber, sorted smallest margin first, ties newest first. `from` and `to` are inclusive ISO
 * dates. Each vote keeps its ballot id and committee report so the view can link to its details.
 */
export function closestVotes(rows: readonly BallotPartyRecord[], options: CloseVoteOptions = {}): CloseVote[] {
  const votes = new Map<string, CloseVote>();
  for (const row of rows) {
    if (votes.has(row.voteId)) continue;
    if (options.from && row.voteDate < options.from) continue;
    if (options.to && row.voteDate > options.to) continue;
    votes.set(row.voteId, {
      voteId: row.voteId,
      ballotId: row.ballotId,
      title: row.title,
      committeeReport: row.committeeReport,
      rm: row.rm,
      voteDate: row.voteDate,
      yes: row.yesVotes,
      no: row.noVotes,
      margin: Math.abs(row.yesVotes - row.noVotes),
    });
  }
  const sorted = [...votes.values()].sort((a, b) => {
    if (a.margin !== b.margin) return a.margin - b.margin;
    if (a.voteDate !== b.voteDate) return a.voteDate < b.voteDate ? 1 : -1;
    return a.voteId < b.voteId ? -1 : 1;
  });
  return options.limit === undefined ? sorted : sorted.slice(0, options.limit);
}
