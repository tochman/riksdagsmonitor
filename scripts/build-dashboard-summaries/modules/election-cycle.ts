/**
 * @module Scripts/BuildDashboardSummaries/Modules/ElectionCycle
 * @description Writes the Election cycle dashboard's two prepared files
 * (US-0106 U13, US12.1, AC12.1.1): the chamber's figures per year (votes,
 * documents, motions, government bills, attendance and the months of the
 * year the data holds) and each party's winning share per half-year. The
 * exports' columns are checked first, so a renamed column fails the build
 * naming the file and the column. Both files are dated with the end of the
 * newest quarter in the quarterly activity export (30 June 2026 for data that
 * runs to the second quarter of 2026).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  ELECTION_CYCLE_EXPORTS as EXPORTS,
  ELECTION_CYCLE_EXPORT_COLUMNS as COLUMNS,
  ELECTION_CYCLE_FILES,
  electionCycleYearsSummary,
  newestQuarterEnd,
  parseComparativeRows,
  parsePartyQuarterRows,
  parseQuarterRows,
  partyHalvesSummary,
} from '../../../src/browser/dashboard-views/summaries/election-cycle.js';
import { preparedCsv, type DataDate, type SourceParser, type SummaryModule } from '../module-api.js';
import { requireColumns } from '../sources.js';

/** The file each Election cycle summary is written to, relative to the output directory. */
export const ELECTION_CYCLE_OUTPUTS = {
  years: ELECTION_CYCLE_FILES.years.replace(/^summaries\//, ''),
  parties: ELECTION_CYCLE_FILES.parties.replace(/^summaries\//, ''),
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

const readYears = checked(EXPORTS.years, COLUMNS.years, parseComparativeRows);
const readQuarters = checked(EXPORTS.quarters, COLUMNS.quarters, parseQuarterRows);
const readParties = checked(EXPORTS.parties, COLUMNS.parties, parsePartyQuarterRows);

export const summaryModule: SummaryModule = {
  id: 'election-cycle',
  build(context) {
    const quarters = context.read(EXPORTS.quarters, readQuarters);
    const date: DataDate = { asOf: newestQuarterEnd(quarters), source: EXPORTS.quarters, rule: 'newest-record' };
    return [
      preparedCsv(ELECTION_CYCLE_OUTPUTS.years, electionCycleYearsSummary(context.read(EXPORTS.years, readYears), quarters), date),
      preparedCsv(ELECTION_CYCLE_OUTPUTS.parties, partyHalvesSummary(context.read(EXPORTS.parties, readParties)), date),
    ];
  },
};
