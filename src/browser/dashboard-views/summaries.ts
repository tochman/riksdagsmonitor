/**
 * @module DashboardViews/Summaries
 * @description The small per-view summaries of the large CIA exports (U5,
 * Step 17a, AC1.7.1). The full ballot export is 14 MB; *votes with the
 * government*, *closest votes* and *attendance* each need a few hundred rows
 * of it. The prebuild (`scripts/build-dashboard-summaries.ts`) runs the
 * builders over the full exports with U3's own analytics and writes
 * `cia-data/summaries/<view>.csv`; the views read those files with the
 * parsers. Because the builders call the same analytics the views used to call
 * in the browser, the figures are unchanged. Step 17b added *committee
 * workload* and the *attendance* member list.
 *
 * US-0106 U1: one file per summary under `summaries/`, the project's
 * shim-to-folder pattern; this shim only re-exports them. The builders are
 * pure and shared by the prebuild modules, the views' tests and the summary
 * tests; the browser bundle uses only the parsers.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export { SUMMARY_FILES, SUMMARY_SOURCES, summaryCsv, type SummaryTable } from './summaries/common.js';
export { alignmentSummary, parseAlignmentSummary, type AlignmentSummaryRow } from './summaries/government-alignment.js';
export {
  CLOSE_VOTES_LIMIT,
  NARROW_MARGIN,
  closeVotesSummary,
  parseCloseVotesSummary,
  type CloseVoteSummaryRow,
} from './summaries/close-votes.js';
export { attendanceSummary, parseAttendanceSummary, type AttendanceSummaryRow } from './summaries/attendance.js';
export { attendanceMembersSummary } from './summaries/attendance-members.js';
export { parseWorkloadSummary, workloadSummary } from './summaries/committee-workload.js';
