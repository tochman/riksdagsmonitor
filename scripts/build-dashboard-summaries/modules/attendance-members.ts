/**
 * @module Scripts/BuildDashboardSummaries/Modules/AttendanceMembers
 * @description Writes `attendance-members.csv` (US-0106 U4, US3.1, AC3.1.3):
 * every member of the member risk summary with the votes in the last year
 * and the present share, 100 − the annual absence rate, the figure the
 * member's profile shows. The export's columns are checked first, so a
 * renamed column fails the build naming the file and the column. Dated by
 * the newest `latest_violation_date`, the profile figure's date. Earlier
 * (U5) it read the serving members from the member export.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ATTENDANCE_EXPORT_COLUMNS as COLUMNS,
  attendanceMembersSummary,
  parseRiskMemberRows,
} from '../../../src/browser/dashboard-views/summaries.js';
import { newestDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, checkedParser } from '../sources.js';

const readMembers = checkedParser(SOURCES.riskSummary, COLUMNS.members, parseRiskMemberRows);

export const summaryModule: SummaryModule = {
  id: 'attendance-members',
  build(context) {
    const members = context.read(SOURCES.riskSummary, readMembers);
    return [preparedCsv(SUMMARY_OUTPUTS.attendanceMembers, attendanceMembersSummary(members), {
      asOf: newestDate(members.map((member) => member.latestDate)),
      source: SOURCES.riskSummary,
      rule: 'newest-record',
    })];
  },
};
