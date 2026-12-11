/**
 * @module Scripts/BuildDashboardSummaries/Modules/Committees
 * @description Writes the Committees dashboard's four prepared files
 * (US-0106 U10, US9.1, AC9.1.1): documents per committee and complete year,
 * reports decided per year with the decisions settled by a vote, reports per
 * committee and quarter, and each committee's newest decided reports for the
 * drill-down. The exports' columns are checked first, so a renamed column
 * fails the build naming the file and the column. The documents and quarters
 * files are dated by their newest complete year; the decisions and latest
 * files by the newest decided point.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  COMMITTEES_EXPORT_COLUMNS,
  COMMITTEES_FILES,
  committeeDecisionsSummary,
  committeeDocumentsSummary,
  committeeLatestSummary,
  committeeQuartersSummary,
  newestDecisionDate,
  parseCommitteeDecisionRows,
  parseCommitteeDocumentRows,
} from '../../../src/browser/dashboard-views/summaries/committees.js';
import { newestFullYear } from '../dates.js';
import { preparedCsv, type SourceParser, type SummaryModule } from '../module-api.js';
import { DASHBOARD_SUMMARY_SOURCES as SOURCES, requireColumns } from '../sources.js';

/** The file each Committees summary is written to, relative to the output directory. */
export const COMMITTEES_OUTPUTS = {
  documents: COMMITTEES_FILES.documents.replace(/^summaries\//, ''),
  decisions: COMMITTEES_FILES.decisions.replace(/^summaries\//, ''),
  quarters: COMMITTEES_FILES.quarters.replace(/^summaries\//, ''),
  latest: COMMITTEES_FILES.latest.replace(/^summaries\//, ''),
} as const;

/** The header of `rows` as one row of strings, the shape `requireColumns` reads. */
function headerOf(rows: readonly CsvRow[]): Record<string, string>[] {
  const first = rows[0];
  return first ? [Object.fromEntries(Object.keys(first).map((column) => [column, '']))] : [];
}

/** A parser that first checks the export has every column it reads. */
function checked<T>(file: string, columns: readonly string[], parse: SourceParser<T>): SourceParser<T> {
  return (rows) => {
    requireColumns(file, headerOf(rows), columns);
    return parse(rows);
  };
}

const readDocuments = checked(SOURCES.committeeDocuments, COMMITTEES_EXPORT_COLUMNS.documents, parseCommitteeDocumentRows);
const readDecisions = checked(SOURCES.committeeDecisions, COMMITTEES_EXPORT_COLUMNS.decisions, parseCommitteeDecisionRows);

export const summaryModule: SummaryModule = {
  id: 'committees',
  build(context) {
    const documents = context.read(SOURCES.committeeDocuments, readDocuments);
    const points = context.read(SOURCES.committeeDecisions, readDecisions);
    const lastFullYear = context.now.getUTCFullYear() - 1;
    const documentsTable = committeeDocumentsSummary(documents, lastFullYear);
    const quartersTable = committeeQuartersSummary(points, lastFullYear);
    const decided = newestDecisionDate(points);
    const fullYear = (table: { rows: readonly (readonly (string | number)[])[] }, column: number): string | null =>
      newestFullYear(table.rows.map((row) => Number(row[column])), context.now);
    return [
      preparedCsv(COMMITTEES_OUTPUTS.documents, documentsTable, {
        asOf: fullYear(documentsTable, 1), source: SOURCES.committeeDocuments, rule: 'newest-full-year',
      }),
      preparedCsv(COMMITTEES_OUTPUTS.decisions, committeeDecisionsSummary(points), {
        asOf: decided, source: SOURCES.committeeDecisions, rule: 'newest-record',
      }),
      preparedCsv(COMMITTEES_OUTPUTS.quarters, quartersTable, {
        asOf: fullYear(quartersTable, 1), source: SOURCES.committeeDecisions, rule: 'newest-full-year',
      }),
      preparedCsv(COMMITTEES_OUTPUTS.latest, committeeLatestSummary(points), {
        asOf: decided, source: SOURCES.committeeDecisions, rule: 'newest-record',
      }),
    ];
  },
};
