/**
 * @module Scripts/BuildDashboardSummaries/ModuleApi
 * @description The contract between the dashboard data builder and its
 * modules (US-0106 U1, DashboardDataBuilder, ADR-005). A module reads the CIA
 * exports it needs through the shared, memoised reader in its context and
 * returns its prepared files, each with its data date (ADR-003). The builder
 * checks them, writes the dates file and moves everything into place at once.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { SUMMARY_FILES, summaryCsv, type SummaryTable } from '../../src/browser/dashboard-views/summaries.js';
import type { CsvRow, ParseResult } from '../../src/browser/shared/analytics/records.js';

/** A fatal build problem: the build stops and writes nothing. */
export class DashboardSummaryBuildError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DashboardSummaryBuildError';
  }
}

/**
 * How a prepared file's data date was chosen. `export-refreshed` (US-0106
 * U8) is for an export with no date column: the day the export was last
 * refreshed in the repository. `days-served` (US-0106 U11) is the day the
 * government role export counts the current posts' days in office to: each
 * current post's first day plus its days served.
 */
export type DataDateRule = 'newest-record' | 'newest-full-year' | 'export-refreshed' | 'days-served';

/**
 * The data date of one prepared file (DataDate entity): the newest record
 * date in its rows (`null` when its rows carry none), the export it came from,
 * and the rule used. Never the build date.
 */
export interface DataDate {
  readonly asOf: string | null;
  readonly source: string;
  readonly rule: DataDateRule;
}

/** One file a module prepares, before it is written. */
export interface PreparedFile {
  /** File name in the output directory. */
  readonly file: string;
  readonly content: string;
  readonly rows: number;
  readonly date: DataDate;
}

/** Parses a CSV export's rows into records. */
export type SourceParser<T> = (rows: readonly CsvRow[]) => ParseResult<T>;

/** What a module gets from the builder. */
export interface ModuleContext {
  /** The records of a CIA export (a file name in the CIA directory); read and parsed once per build. */
  read<T>(file: string, parse: SourceParser<T>): T[];
  /** The build time, only to tell whether the newest year of a yearly export is complete. */
  readonly now: Date;
  /**
   * The day a CIA export (a file name in the CIA directory) was last
   * refreshed, `YYYY-MM-DD`, or `null` when it cannot be told; for the rule
   * `export-refreshed` (US-0106 U8).
   */
  refreshed?(file: string): string | null;
}

/** One builder module, found in `modules/` by file pattern. */
export interface SummaryModule {
  /** The module id: its file name without the extension. */
  readonly id: string;
  build(context: ModuleContext): readonly PreparedFile[];
}

const outputName = (file: string): string => file.replace(/^summaries\//, '');

/** The file each summary is written to, relative to the output directory. */
export const SUMMARY_OUTPUTS = {
  governmentAlignment: outputName(SUMMARY_FILES.governmentAlignment),
  governmentAlignmentTerms: outputName(SUMMARY_FILES.governmentAlignmentTerms),
  closeVotes: outputName(SUMMARY_FILES.closeVotes),
  closeVotesSessions: outputName(SUMMARY_FILES.closeVotesSessions),
  attendance: outputName(SUMMARY_FILES.attendance),
  attendanceMembers: outputName(SUMMARY_FILES.attendanceMembers),
  committeeWorkload: outputName(SUMMARY_FILES.committeeWorkload),
} as const;

/** A summary as a prepared CSV file; a summary with no rows fails the build, naming its source. */
export function preparedCsv(file: string, table: SummaryTable, date: DataDate): PreparedFile {
  if (table.rows.length === 0) {
    throw new DashboardSummaryBuildError(`${file}: no rows from ${date.source}`);
  }
  return { file, content: summaryCsv(table), rows: table.rows.length, date };
}
