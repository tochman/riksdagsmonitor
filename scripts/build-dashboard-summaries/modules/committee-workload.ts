/**
 * @module Scripts/BuildDashboardSummaries/Modules/CommitteeWorkload
 * @description Writes `committee-workload.csv` (U5 Step 17b; US-0106 U1
 * module; US-0106 U7, US6.1, AC6.1.2): matters received and reports
 * delivered per committee and year, from the yearly committee documents and
 * the committee decisions. Both exports' columns are checked first, so a
 * renamed column fails the build naming the file and the column. The file is
 * dated by the newest publication date among the reports of its newest full
 * year (rule `newest-record`): the Committee workload dashboard shows that
 * year, so a later partial year is passed over. Earlier (U1 to U6) it was
 * dated by the end of its newest complete year (rule `newest-full-year`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { workloadSummary } from '../../../src/browser/dashboard-views/summaries.js';
import {
  parseAnnualCommitteeDocuments,
  parseCommitteeDecisions,
  type CommitteeDecision,
} from '../../../src/browser/shared/analytics/records.js';
import { newestDate, newestFullYear } from '../dates.js';
import { SUMMARY_OUTPUTS, preparedCsv, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, checkedParser } from '../sources.js';

/** The columns each export must have: the ones the parsers read. */
export const WORKLOAD_EXPORT_COLUMNS = {
  documents: ['year', 'committee', 'doc_count'],
  decisions: ['committee_report', 'rm', 'org', 'public_date'],
} as const;

const readDocuments = checkedParser(SOURCES.committeeDocuments, WORKLOAD_EXPORT_COLUMNS.documents, parseAnnualCommitteeDocuments);
const readDecisions = checkedParser(SOURCES.committeeDecisions, WORKLOAD_EXPORT_COLUMNS.decisions, parseCommitteeDecisions);

/** The newest publication date among the reports of `year`; `null` when that year has none. */
export function newestReportOf(decisions: readonly CommitteeDecision[], year: number): string | null {
  const prefix = `${year}-`;
  return newestDate(decisions.filter((d) => d.publicDate.startsWith(prefix)).map((d) => d.publicDate));
}

export const summaryModule: SummaryModule = {
  id: 'committee-workload',
  build(context) {
    const documents = context.read(SOURCES.committeeDocuments, readDocuments);
    const decisions = context.read(SOURCES.committeeDecisions, readDecisions);
    const table = workloadSummary(documents, decisions);
    const fullYear = newestFullYear(table.rows.map((row) => Number(row[0])), context.now);
    return [preparedCsv(SUMMARY_OUTPUTS.committeeWorkload, table, {
      asOf: fullYear === null ? null : newestReportOf(decisions, Number(fullYear.slice(0, 4))),
      source: SOURCES.committeeDecisions,
      rule: 'newest-record',
    })];
  },
};
