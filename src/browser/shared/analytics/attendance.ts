/**
 * @module Shared/Analytics/Attendance
 * @description Attendance by party and by member (ParliamentAnalytics, US5.3).
 */
import { groupPartyRowsByVote } from './records.js';
import type { BallotPartyRecord, MemberBehaviour } from './records.js';
import { byPeriodThenParty, groupKey, periodOfVote } from './periods.js';
import type { PeriodKind } from './periods.js';

/** One party's attendance in one period. */
export interface PartyAttendance {
  party: string;
  period: string;
  /** 1 − absent votes ÷ total votes over the period's votes, so weighted by votes; 0 to 1. */
  presentShare: number;
  /** Number of votes counted. */
  votes: number;
}

/** Party attendance per session or per term, sorted by period, then party. */
export function partyAttendance(rows: readonly BallotPartyRecord[], by: PeriodKind): PartyAttendance[] {
  const tally = new Map<string, { party: string; period: string; absent: number; total: number; votes: number }>();
  for (const parties of groupPartyRowsByVote(rows).values()) {
    for (const row of parties.values()) {
      if (row.partyTotalVotes <= 0) continue;
      const period = periodOfVote(row, by);
      const key = groupKey(period, row.party);
      const entry = tally.get(key) ?? { party: row.party, period, absent: 0, total: 0, votes: 0 };
      entry.absent += row.partyAbsentVotes;
      entry.total += row.partyTotalVotes;
      entry.votes++;
      tally.set(key, entry);
    }
  }
  return [...tally.values()]
    .sort(byPeriodThenParty)
    .map(e => ({ party: e.party, period: e.period, presentShare: (e.total - e.absent) / e.total, votes: e.votes }));
}

/**
 * A member's attendance in percent for the period (inclusive ISO dates): 100 minus the absence rate,
 * weighted by ballots over the behaviour rows that overlap the period. `null` means "no data": the
 * member has no row in the period, or no ballots in it. Never 0 for missing data (AC5.3.2).
 */
export function memberAttendance(
  behaviour: readonly MemberBehaviour[],
  personId: string,
  period: { start: string; end: string },
): number | null {
  let ballots = 0;
  let weightedAbsence = 0;
  for (const row of behaviour) {
    if (row.personId !== personId) continue;
    if (row.periodStart > period.end || row.periodEnd < period.start) continue;
    ballots += row.totalBallots;
    weightedAbsence += row.totalBallots * row.avgAbsenceRate;
  }
  return ballots > 0 ? 100 - weightedAbsence / ballots : null;
}
