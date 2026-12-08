/**
 * @module Scripts/BuildDashboardSummaries/Modules/CloseVotes
 * @description Writes `close-votes.csv` (U5 Step 17a; US-0106 U1 module):
 * each session's closest votes from the ballot export. Dated by the newest
 * `vote_date` in the file's own rows.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { closeVotesSummary } from '../../../src/browser/dashboard-views/summaries.js';
import { parseBallotPartyRows } from '../../../src/browser/shared/analytics/records.js';
import { newestInColumn } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES } from '../sources.js';

export const summaryModule: SummaryModule = {
  id: 'close-votes',
  build(context) {
    const table = closeVotesSummary(context.read(SOURCES.ballots, parseBallotPartyRows));
    return [preparedCsv(SUMMARY_OUTPUTS.closeVotes, table, {
      asOf: newestInColumn(table, 'vote_date'),
      source: SOURCES.ballots,
      rule: 'newest-record',
    })];
  },
};
