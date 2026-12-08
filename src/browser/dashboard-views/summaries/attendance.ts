/**
 * @module DashboardViews/Summaries/Attendance
 * @description The *attendance* summary (U5 Step 17a): each party's
 * attendance per session with the session's vote count, built by the
 * prebuild with U3's `partyAttendance` and read back by the view.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { partyAttendance } from '../../shared/analytics/attendance.js';
import { groupPartyRowsByVote, type BallotPartyRecord } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellText } from '../shared.js';
import { numbers, periodsOf, rowsIn, type SummaryTable } from './common.js';

/** One party's attendance in one session, with the session's vote count. */
export interface AttendanceSummaryRow {
  readonly session: string;
  readonly party: string;
  readonly presentShare: number;
  readonly partyVotes: number;
  readonly sessionVotes: number;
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
