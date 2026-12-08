/**
 * @module Scripts/BuildDashboardSummaries/Modules/AttendanceMembers
 * @description Writes `attendance-members.csv` (U5 Step 17b; US-0106 U1
 * module): the serving members for the attendance member lookup. Dated by
 * the newest assignment date in the member export that has already passed
 * (a planned end of term is not a record yet).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { attendanceMembersSummary } from '../../../src/browser/dashboard-views/summaries.js';
import { parsePoliticians } from '../../../src/browser/shared/analytics/records.js';
import { isoDay, newestDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES } from '../sources.js';

export const summaryModule: SummaryModule = {
  id: 'attendance-members',
  build(context) {
    const members = context.read(SOURCES.members, parsePoliticians);
    return [preparedCsv(SUMMARY_OUTPUTS.attendanceMembers, attendanceMembersSummary(members), {
      asOf: newestDate(members.map((member) => member.lastAssignmentDate), isoDay(context.now)),
      source: SOURCES.members,
      rule: 'newest-record',
    })];
  },
};
