/**
 * @module Scripts/BuildDashboardSummaries/Modules/PreElection
 * @description Writes the Pre-election dashboard's two prepared files
 * (US-0106 U14, US13.1, AC13.1.1): every October–December since the data
 * starts, with a usual autumn's values, the change against usual and the
 * data's own "how unusual" label, and the quarters of each election year.
 * The exports' columns are checked first, so a renamed column fails the
 * build naming the file and the column. The autumns file is dated with the
 * end of the newest October–December (31 December 2025), the quarters file
 * with the end of the newest quarter (30 June 2026).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  PRE_ELECTION_EXPORTS as EXPORTS,
  PRE_ELECTION_EXPORT_COLUMNS as COLUMNS,
  PRE_ELECTION_FILES,
  autumnsSummary,
  electionQuartersSummary,
  newestAutumnEnd,
  newestQuarterEndOf,
  parseAutumnRows,
  parseSeasonalQuarterRows,
} from '../../../src/browser/dashboard-views/summaries/pre-election.js';
import { preparedCsv, type SourceParser, type SummaryModule } from '../module-api.js';
import { requireColumns } from '../sources.js';

/** The file each Pre-election summary is written to, relative to the output directory. */
export const PRE_ELECTION_OUTPUTS = {
  autumns: PRE_ELECTION_FILES.autumns.replace(/^summaries\//, ''),
  quarters: PRE_ELECTION_FILES.quarters.replace(/^summaries\//, ''),
} as const;

/** A parser that first checks the export has every column it reads. */
function checked<T>(file: string, columns: readonly string[], parse: SourceParser<T>): SourceParser<T> {
  return (rows: readonly CsvRow[]) => {
    const first = rows[0];
    const header = first ? [Object.fromEntries(Object.keys(first).map((column) => [column, '']))] : [];
    requireColumns(file, header, columns);
    return parse(rows);
  };
}

const readAutumns = checked(EXPORTS.autumns, COLUMNS.autumns, parseAutumnRows);
const readQuarters = checked(EXPORTS.quarters, COLUMNS.quarters, parseSeasonalQuarterRows);

export const summaryModule: SummaryModule = {
  id: 'pre-election',
  build(context) {
    const autumns = context.read(EXPORTS.autumns, readAutumns);
    const quarters = context.read(EXPORTS.quarters, readQuarters).filter((q) => q.isElectionYear);
    return [
      preparedCsv(PRE_ELECTION_OUTPUTS.autumns, autumnsSummary(autumns),
        { asOf: newestAutumnEnd(autumns), source: EXPORTS.autumns, rule: 'newest-record' }),
      preparedCsv(PRE_ELECTION_OUTPUTS.quarters, electionQuartersSummary(quarters),
        { asOf: newestQuarterEndOf(quarters), source: EXPORTS.quarters, rule: 'newest-record' }),
    ];
  },
};
