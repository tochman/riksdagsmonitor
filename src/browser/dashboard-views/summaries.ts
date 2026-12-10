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
 * workload* and the *attendance* member list. US-0106 U4: *attendance* reads
 * the yearly party votes export and its member list the member risk summary.
 * US-0106 U5: *closest votes* holds one session's closest votes, with every
 * session's counts in a second file. US-0106 U6: *votes with the government*
 * likewise holds one session, with every term's counts in a second file.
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
export {
  ALIGNMENT_BALLOT_COLUMNS,
  ALIGNMENT_ROLE_COLUMNS,
  alignmentSummary,
  alignmentTermsSummary,
  analyseAlignment,
  parseAlignmentSummary,
  parseAlignmentTerms,
  type AlignmentAnalysis,
  type AlignmentSummaryRow,
  type AlignmentTermRow,
  type PartyAlignment,
  type PeriodAlignment,
} from './summaries/government-alignment.js';
export {
  CLOSE_MARGIN,
  CLOSE_VOTES_EXPORT_COLUMNS,
  CLOSE_VOTES_SHOWN,
  FULL_RECORDS_VOTES,
  analyseCloseVotes,
  closeVotesSessionsSummary,
  closeVotesSummary,
  isCounted,
  parseCloseVotesSessions,
  parseCloseVotesSummary,
  type CloseVoteSummaryRow,
  type CloseVotesAnalysis,
  type SessionCounts,
  type SessionVotes,
} from './summaries/close-votes.js';
export {
  ATTENDANCE_EXPORTS,
  ATTENDANCE_EXPORT_COLUMNS,
  attendanceSummary,
  parseAttendanceSummary,
  parsePartyVoteRows,
  presentShare,
  type PartyVoteYear,
} from './summaries/attendance.js';
export {
  attendanceMembersSummary,
  memberPresentShare,
  parseAttendanceMembersSummary,
  parseRiskMemberRows,
  type AttendanceMember,
  type RiskMember,
} from './summaries/attendance-members.js';
export { parseWorkloadSummary, workloadSummary } from './summaries/committee-workload.js';
