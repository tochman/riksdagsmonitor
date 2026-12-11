/**
 * @module Scripts/BuildDashboardSummaries/Modules/CloseVotes
 * @description Writes the Close votes dashboard's two files (US-0106 U5,
 * US4.1, AC4.1.1–AC4.1.4) from the per-vote ballot export:
 * `close-votes.csv`, the 7 closest votes of the newest session with full
 * vote-by-vote records, and `close-votes-sessions.csv`, every session's
 * votes and close votes for the "More charts" view. The export's columns are
 * checked first, so a renamed column fails the build naming the file and the
 * column. Both files are dated by the chosen session's newest vote (rule
 * `newest-record`), the last vote the "More charts" view shows too; never by
 * the newest vote in the export, whose later sessions are too thin to rank.
 * Earlier (U5) it wrote each session's closest votes, dated by the newest
 * vote in the file's own rows.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  CLOSE_VOTES_EXPORT_COLUMNS,
  analyseCloseVotes,
  closeVotesSessionsSummary,
  closeVotesSummary,
} from '../../../src/browser/dashboard-views/summaries.js';
import { parseBallotPartyRows } from '../../../src/browser/shared/analytics/records.js';
import { newestDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type DataDate, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, checkedParser } from '../sources.js';

const readBallots = checkedParser(SOURCES.ballots, CLOSE_VOTES_EXPORT_COLUMNS, parseBallotPartyRows);

export const summaryModule: SummaryModule = {
  id: 'close-votes',
  build(context) {
    const analysis = analyseCloseVotes(context.read(SOURCES.ballots, readBallots));
    const chosenDate = analysis.chosen?.newestVote ?? null;
    // The "More charts" view shows the sessions with full records; without any, the chosen session's date.
    const shownDate = newestDate(analysis.sessions.filter((s) => s.fullRecords).map((s) => s.newestVote)) ?? chosenDate;
    const date = (asOf: string | null): DataDate => ({ asOf, source: SOURCES.ballots, rule: 'newest-record' });
    return [
      preparedCsv(SUMMARY_OUTPUTS.closeVotes, closeVotesSummary(analysis), date(chosenDate)),
      preparedCsv(SUMMARY_OUTPUTS.closeVotesSessions, closeVotesSessionsSummary(analysis), date(shownDate)),
    ];
  },
};
