/**
 * @module Scripts/BuildDashboardSummaries/Modules/SeasonalPatterns
 * @description Writes the Seasonal patterns dashboard's prepared file
 * (US-0106 U15, US14.1, AC14.1.1): every quarter in the quarterly activity
 * export, with the election-year mark, votes and documents, sorted by year
 * and quarter. The export's columns are checked first, so a renamed column
 * fails the build naming the file and the column. The file is dated with
 * the end of the newest quarter (30 June 2026).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../../src/browser/shared/analytics/records.js';
import {
  SEASONAL_PATTERNS_EXPORTS as EXPORTS,
  SEASONAL_PATTERNS_EXPORT_COLUMNS as COLUMNS,
  SEASONAL_PATTERNS_FILES,
  newestQuarterEndOf,
  parseSeasonalQuarterRows,
  seasonalQuartersSummary,
} from '../../../src/browser/dashboard-views/summaries/seasonal-patterns.js';
import { preparedCsv, type SourceParser, type SummaryModule } from '../module-api.js';
import { requireColumns } from '../sources.js';

/** The file the Seasonal patterns summary is written to, relative to the output directory. */
export const SEASONAL_PATTERNS_OUTPUTS = {
  quarters: SEASONAL_PATTERNS_FILES.quarters.replace(/^summaries\//, ''),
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

const readQuarters = checked(EXPORTS.quarters, COLUMNS.quarters, parseSeasonalQuarterRows);

export const summaryModule: SummaryModule = {
  id: 'seasonal-patterns',
  build(context) {
    const quarters = context.read(EXPORTS.quarters, readQuarters);
    return [
      preparedCsv(SEASONAL_PATTERNS_OUTPUTS.quarters, seasonalQuartersSummary(quarters),
        { asOf: newestQuarterEndOf(quarters), source: EXPORTS.quarters, rule: 'newest-record' }),
    ];
  },
};
