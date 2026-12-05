/**
 * @module Scripts/BuildDashboardSummaries/Build
 * @description Reads the ballot export and the government roles from
 * `cia-data/`, builds the three dashboard summaries with the pure builders in
 * `src/browser/dashboard-views/summaries.ts` (U3's analytics underneath), and
 * writes them to `cia-data/summaries/` (U5, Step 17a, AC1.7.1).
 *
 * Every summary is built before anything is written, and each file is written
 * to a temporary name and renamed, so a missing or unreadable source fails the
 * step with the file named and leaves the previous summaries as they were.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import {
  SUMMARY_FILES,
  alignmentSummary,
  attendanceSummary,
  closeVotesSummary,
  summaryCsv,
  type SummaryTable,
} from '../../src/browser/dashboard-views/summaries.js';
import {
  parseBallotPartyRows,
  parseGovernmentRoles,
  type CsvRow,
  type ParseResult,
} from '../../src/browser/shared/analytics/records.js';

/** The source files, relative to the CIA data directory. */
export const DASHBOARD_SUMMARY_SOURCES = {
  ballots: 'view_riksdagen_committee_ballot_decision_party_summary.csv',
  roles: 'view_riksdagen_goverment_role_member_sample.csv',
} as const;

/** The file each summary is written to, relative to the output directory. */
export const SUMMARY_OUTPUTS = {
  governmentAlignment: SUMMARY_FILES.governmentAlignment.replace(/^summaries\//, ''),
  closeVotes: SUMMARY_FILES.closeVotes.replace(/^summaries\//, ''),
  attendance: SUMMARY_FILES.attendance.replace(/^summaries\//, ''),
} as const;

/** Where the step reads from and writes to, and where it reports. */
export interface BuildDashboardSummariesOptions {
  readonly ciaDir: string;
  readonly outDir: string;
  readonly log?: { info: (message: string) => void; error: (message: string) => void };
}

/** A fatal build problem: the build stops and writes nothing. */
export class DashboardSummaryBuildError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DashboardSummaryBuildError';
  }
}

function readSource<T>(ciaDir: string, file: string, parse: (rows: readonly CsvRow[]) => ParseResult<T>): T[] {
  const path = join(ciaDir, file);
  if (!existsSync(path)) {
    throw new DashboardSummaryBuildError(`${file}: source file not found at ${path}`);
  }
  let result: ParseResult<T>;
  try {
    result = parse(parseCSV(readFileSync(path, 'utf8')));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new DashboardSummaryBuildError(`${file}: could not be read (${reason})`, { cause: error });
  }
  if (result.records.length === 0) {
    throw new DashboardSummaryBuildError(`${file}: no valid rows (${result.skipped} skipped)`);
  }
  return result.records;
}

/** One written summary. */
export interface WrittenSummary {
  readonly file: string;
  readonly rows: number;
  readonly bytes: number;
}

/** Build every summary from `options.ciaDir` and write them to `options.outDir`. Throws `DashboardSummaryBuildError`. */
export function buildDashboardSummaries(options: BuildDashboardSummariesOptions): WrittenSummary[] {
  const rows = readSource(options.ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots, parseBallotPartyRows);
  const roles = readSource(options.ciaDir, DASHBOARD_SUMMARY_SOURCES.roles, parseGovernmentRoles);
  const tables: [string, SummaryTable][] = [
    [SUMMARY_OUTPUTS.governmentAlignment, alignmentSummary(rows, roles)],
    [SUMMARY_OUTPUTS.closeVotes, closeVotesSummary(rows)],
    [SUMMARY_OUTPUTS.attendance, attendanceSummary(rows)],
  ];
  for (const [file, table] of tables) {
    if (table.rows.length === 0) {
      throw new DashboardSummaryBuildError(`${file}: no rows from ${DASHBOARD_SUMMARY_SOURCES.ballots}`);
    }
  }
  mkdirSync(options.outDir, { recursive: true });
  return tables.map(([file, table]) => {
    const csv = summaryCsv(table);
    const target = join(options.outDir, file);
    writeFileSync(`${target}.tmp`, csv, 'utf8');
    renameSync(`${target}.tmp`, target);
    return { file, rows: table.rows.length, bytes: Buffer.byteLength(csv, 'utf8') };
  });
}
