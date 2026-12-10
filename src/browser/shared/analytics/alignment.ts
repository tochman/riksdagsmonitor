/**
 * @module Shared/Analytics/Alignment
 * @description How often each party votes with the government (ParliamentAnalytics, US5.1).
 *
 * Government parties on a vote date are the parties holding a minister role on that date. The
 * government side is yes when their combined yes votes exceed their no votes, no when the reverse; a
 * vote where they split evenly (or cast none) has no government side and is skipped. A party is with
 * the government when its own yes-or-no majority matches that side; a party with no majority in a vote
 * (no yes or no votes, or an even split) is left out of that vote. Support parties outside government
 * are not counted as government.
 */
import { governmentPartiesOn, groupPartyRowsByVote } from './records.js';
import type { BallotPartyRecord, GovernmentRole } from './records.js';
import { byPeriodThenParty, groupKey, periodOfVote } from './periods.js';
import type { PeriodKind } from './periods.js';

/** One party's alignment with the government in one period. */
export interface AlignmentShare {
  party: string;
  period: string;
  /** Votes in which the party's majority matched the government side. */
  withGovernment: number;
  /** Votes in which the party had a yes-or-no majority and the government had a side. */
  counted: number;
  /** `withGovernment / counted`, from 0 to 1. */
  share: number;
}

export interface AlignmentResult {
  /** Sorted by period, then party. */
  shares: AlignmentShare[];
  /** Votes that had a government side. */
  ballotsCounted: number;
  /** Votes left out: no minister on the date, or no government side. */
  skipped: { noGovernment: number; noGovernmentSide: number };
}

/** A party's or the government's side in a vote; `null` without a yes-or-no majority. */
export type Side = 'yes' | 'no' | null;

/** The yes-or-no majority of `yes` and `no` votes; `null` on an even split or none (also the Coalitions rule, US-0106 U9). */
export function majority(yes: number, no: number): Side {
  if (yes > no) return 'yes';
  if (no > yes) return 'no';
  return null;
}

function governmentSide(parties: Iterable<BallotPartyRecord>, government: ReadonlySet<string>): Side {
  let yes = 0;
  let no = 0;
  for (const row of parties) {
    if (!government.has(row.party)) continue;
    yes += row.partyYesVotes;
    no += row.partyNoVotes;
  }
  return majority(yes, no);
}

/** Share of votes each party cast with the government, per session or per term. */
export function governmentAlignment(
  rows: readonly BallotPartyRecord[],
  roles: readonly GovernmentRole[],
  by: PeriodKind,
): AlignmentResult {
  const tally = new Map<string, AlignmentShare>();
  const skipped = { noGovernment: 0, noGovernmentSide: 0 };
  let ballotsCounted = 0;
  for (const parties of groupPartyRowsByVote(rows).values()) {
    const [first] = parties.values();
    const government = governmentPartiesOn(roles, first.voteDate);
    if (government.size === 0) {
      skipped.noGovernment++;
      continue;
    }
    const side = governmentSide(parties.values(), government);
    if (side === null) {
      skipped.noGovernmentSide++;
      continue;
    }
    ballotsCounted++;
    const period = periodOfVote(first, by);
    for (const row of parties.values()) {
      const partySide = majority(row.partyYesVotes, row.partyNoVotes);
      if (partySide === null) continue;
      const key = groupKey(period, row.party);
      const entry = tally.get(key) ?? { party: row.party, period, withGovernment: 0, counted: 0, share: 0 };
      entry.counted++;
      if (partySide === side) entry.withGovernment++;
      entry.share = entry.withGovernment / entry.counted;
      tally.set(key, entry);
    }
  }
  return { shares: [...tally.values()].sort(byPeriodThenParty), ballotsCounted, skipped };
}
