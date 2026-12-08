/**
 * @module Scripts/BuildDashboardSummaries/Modules/Attendance
 * @description Writes `attendance.csv` (U5 Step 17a; US-0106 U1 module):
 * each party's attendance per session from the ballot export. Dated by the
 * newest vote.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { attendanceSummary } from '../../../src/browser/dashboard-views/summaries.js';
import { parseBallotPartyRows } from '../../../src/browser/shared/analytics/records.js';
import { newestVoteDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES } from '../sources.js';

export const summaryModule: SummaryModule = {
  id: 'attendance',
  build(context) {
    const rows = context.read(SOURCES.ballots, parseBallotPartyRows);
    return [preparedCsv(SUMMARY_OUTPUTS.attendance, attendanceSummary(rows), {
      asOf: newestVoteDate(rows),
      source: SOURCES.ballots,
      rule: 'newest-record',
    })];
  },
};
