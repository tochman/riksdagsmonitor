/**
 * @module Scripts/BuildDashboardSummaries/Modules/CommitteeWorkload
 * @description Writes `committee-workload.csv` (U5 Step 17b; US-0106 U1
 * module): matters received and reports delivered per committee and year,
 * from the yearly committee documents and the committee decisions. A yearly
 * export, so it is dated by the end of its newest complete year.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { workloadSummary } from '../../../src/browser/dashboard-views/summaries.js';
import { parseAnnualCommitteeDocuments, parseCommitteeDecisions } from '../../../src/browser/shared/analytics/records.js';
import { newestFullYear } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES } from '../sources.js';

export const summaryModule: SummaryModule = {
  id: 'committee-workload',
  build(context) {
    const documents = context.read(SOURCES.committeeDocuments, parseAnnualCommitteeDocuments);
    const decisions = context.read(SOURCES.committeeDecisions, parseCommitteeDecisions);
    const table = workloadSummary(documents, decisions);
    return [preparedCsv(SUMMARY_OUTPUTS.committeeWorkload, table, {
      asOf: newestFullYear(table.rows.map((row) => Number(row[0])), context.now),
      source: SOURCES.committeeDocuments,
      rule: 'newest-full-year',
    })];
  },
};
