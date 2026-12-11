/**
 * @module DashboardViews/Summaries/SeasonalPatterns
 * @description The Seasonal patterns dashboard's prepared file (US-0106 U15,
 * US14.1): every quarter in the quarterly activity export, with the year,
 * the quarter, the election-year mark, the votes and the documents. The
 * builder runs at build time over the CIA export; the view reads the small
 * file with the parser here and works out the averages and the newest full
 * year itself.
 *
 * The export has no row for a quarter without activity (the chamber often
 * holds no votes in July–September); such a quarter is left out, never
 * invented. The file is dated with the end of its newest quarter. The export
 * is read with the Pre-election parser, which reads the same file.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { PRE_ELECTION_EXPORTS, type QuarterFigures } from './pre-election.js';

export { newestQuarterEndOf, parseSeasonalQuarterRows } from './pre-election.js';

/** The Seasonal patterns file under `cia-data/`. */
export const SEASONAL_PATTERNS_FILES = {
  quarters: 'summaries/seasonal-quarters.csv',
} as const;

/** The Seasonal patterns file as a view source (site-only, so no GitHub fallback). */
export const SEASONAL_PATTERNS_SOURCES = {
  quarters: { path: `/cia-data/${SEASONAL_PATTERNS_FILES.quarters}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA export the builder reads, relative to the CIA data directory. */
export const SEASONAL_PATTERNS_EXPORTS = {
  quarters: PRE_ELECTION_EXPORTS.quarters,
} as const;

/** The export columns the builder reads; a missing one fails the build. */
export const SEASONAL_PATTERNS_EXPORT_COLUMNS = {
  quarters: ['year', 'quarter', 'is_election_year', 'total_ballots', 'documents_produced'],
} as const;

const cell = (value: number | null): number | string => value ?? '';

/** Every quarter, sorted by year and quarter, election years marked `yes`. */
export function seasonalQuartersSummary(quarters: readonly QuarterFigures[]): SummaryTable {
  const rows = [...quarters]
    .sort((a, b) => a.year - b.year || a.quarter - b.quarter)
    .map((q) => [q.year, q.quarter, q.isElectionYear ? 'yes' : 'no', cell(q.votes), cell(q.documents)]);
  return { columns: ['year', 'quarter', 'election_year', 'votes', 'documents'], rows };
}

// ─── Parser of the prepared file, for the view ───────────────────────────────

/** A row of `seasonal-quarters.csv`. `null`: the export has no value. */
export type SeasonalQuarter = QuarterFigures;

const isYear = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0;
const isQuarter = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 1 && value <= 4;

/** Rows of `seasonal-quarters.csv`; unreadable rows are skipped, an empty value stays `null`, never 0. */
export function parseSeasonalQuartersSummary(rows: readonly CSVRow[]): SeasonalQuarter[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const quarter = cellNumber(row, 'quarter');
    if (!isYear(year) || !isQuarter(quarter)) return [];
    return [{
      year,
      quarter,
      isElectionYear: cellText(row, 'election_year') === 'yes',
      votes: cellNumber(row, 'votes'),
      documents: cellNumber(row, 'documents'),
    }];
  });
}
