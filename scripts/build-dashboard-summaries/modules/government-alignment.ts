/**
 * @module Scripts/BuildDashboardSummaries/Modules/GovernmentAlignment
 * @description Writes `government-alignment.csv` (U5 Step 17a; US-0106 U1
 * module): every party's votes with the government per session and term,
 * from the ballot export and the government roles. Dated by the newest vote.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { alignmentSummary } from '../../../src/browser/dashboard-views/summaries.js';
import { parseBallotPartyRows, parseGovernmentRoles } from '../../../src/browser/shared/analytics/records.js';
import { newestVoteDate } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES } from '../sources.js';

export const summaryModule: SummaryModule = {
  id: 'government-alignment',
  build(context) {
    const rows = context.read(SOURCES.ballots, parseBallotPartyRows);
    const roles = context.read(SOURCES.roles, parseGovernmentRoles);
    return [preparedCsv(SUMMARY_OUTPUTS.governmentAlignment, alignmentSummary(rows, roles), {
      asOf: newestVoteDate(rows),
      source: SOURCES.ballots,
      rule: 'newest-record',
    })];
  },
};
