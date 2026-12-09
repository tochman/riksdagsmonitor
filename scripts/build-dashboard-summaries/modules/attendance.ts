/**
 * @module Scripts/BuildDashboardSummaries/Modules/Attendance
 * @description Writes `attendance.csv` (US-0106 U4, US3.1, AC3.1.4): each
 * party's votes, votes missed and present share for every full year of the
 * yearly party votes export, without the no-party row. The export's columns
 * are checked first, so a renamed column fails the build naming the file and
 * the column. A yearly export, so it is dated by the end of its newest
 * complete year (rule `newest-full-year`, as committee workload). Earlier
 * (U5) it read the ballot export per session.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ATTENDANCE_EXPORT_COLUMNS as COLUMNS,
  attendanceSummary,
  parsePartyVoteRows,
} from '../../../src/browser/dashboard-views/summaries.js';
import { newestFullYear } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, checkedParser } from '../sources.js';

const readPartyYears = checkedParser(SOURCES.partyVotes, COLUMNS.parties, parsePartyVoteRows);

export const summaryModule: SummaryModule = {
  id: 'attendance',
  build(context) {
    const years = context.read(SOURCES.partyVotes, readPartyYears);
    const table = attendanceSummary(years, context.now.getUTCFullYear() - 1);
    return [preparedCsv(SUMMARY_OUTPUTS.attendance, table, {
      asOf: newestFullYear(table.rows.map((row) => Number(row[0])), context.now),
      source: SOURCES.partyVotes,
      rule: 'newest-full-year',
    })];
  },
};
