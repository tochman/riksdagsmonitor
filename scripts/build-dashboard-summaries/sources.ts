/**
 * @module Scripts/BuildDashboardSummaries/Sources
 * @description The CIA exports the dashboard data builder reads, and the
 * shared reader its modules use (US-0106 U1). Each export is read and parsed
 * at most once per build, however many modules need it. A missing,
 * unreadable or empty export fails the build with the file named.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { parseCSV } from '../../src/browser/cia/csv-utils.js';
import { ATTENDANCE_EXPORTS } from '../../src/browser/dashboard-views/summaries/attendance.js';
import type { ParseResult } from '../../src/browser/shared/analytics/records.js';
import { DashboardSummaryBuildError, type ModuleContext, type SourceParser } from './module-api.js';

/** The source files, relative to the CIA data directory. */
export const DASHBOARD_SUMMARY_SOURCES = {
  ballots: 'view_riksdagen_committee_ballot_decision_party_summary.csv',
  roles: 'view_riksdagen_goverment_role_member_sample.csv',
  // Step 17b: committee workload; the member export, which the profiles module reads (US-0106 U2).
  committeeDocuments: 'distribution_annual_committee_documents.csv',
  committeeDecisions: 'view_riksdagen_committee_decisions.csv',
  members: 'view_riksdagen_politician_sample.csv',
  // US-0106 U4: Attendance's yearly party votes and member risk summary.
  partyVotes: ATTENDANCE_EXPORTS.parties,
  riskSummary: ATTENDANCE_EXPORTS.members,
} as const;

function readSource<T>(ciaDir: string, file: string, parse: SourceParser<T>): T[] {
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

/**
 * Check that an export has every column a figure names (AC1.4.4, FR2.4).
 * Throws `DashboardSummaryBuildError` naming the file and the first missing
 * column, so a module or a view test fails loudly instead of showing a gap.
 */
export function requireColumns(file: string, rows: readonly Readonly<Record<string, string>>[], columns: readonly string[]): void {
  const first = rows[0];
  if (!first) {
    throw new DashboardSummaryBuildError(`${file}: no rows to check columns ${columns.map((c) => `"${c}"`).join(', ')}`);
  }
  const missing = columns.find((column) => !Object.hasOwn(first, column));
  if (missing !== undefined) {
    throw new DashboardSummaryBuildError(`${file}: missing column "${missing}"`);
  }
}

/**
 * A parser that first checks the export's header has every column in
 * `columns`, so a renamed column fails the build naming the file and the
 * column (US-0106 U4; the pattern of the U2 and U16 modules).
 */
export function checkedParser<T>(file: string, columns: readonly string[], parse: SourceParser<T>): SourceParser<T> {
  return (rows) => {
    const first = rows[0];
    const header = first ? [Object.fromEntries(Object.keys(first).map((column) => [column, '']))] : [];
    requireColumns(file, header, columns);
    return parse(rows);
  };
}

/**
 * The day the file at `path` was last refreshed (US-0106 U8, rule
 * `export-refreshed`): the date of its last commit in the repository, or,
 * outside a repository, the day the file was last written; `null` when the
 * file does not exist.
 */
export function lastRefreshed(path: string): string | null {
  if (!existsSync(path)) return null;
  try {
    const day = execFileSync('git', ['log', '-1', '--format=%cs', '--', basename(path)], {
      cwd: dirname(path), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  } catch {
    // Not a repository, or git is not installed: fall back to the file's own date below.
  }
  return statSync(path).mtime.toISOString().slice(0, 10);
}

/**
 * A module context over `ciaDir` whose reader parses each export once per
 * parser. The cache is keyed on the file and the parser (US-0106 U10): two
 * modules that read the same export into different records (committee
 * workload and Committees both read the decisions) each get their own.
 * `refreshed` tells when an export was last refreshed; by default
 * {@link lastRefreshed} (US-0106 U8).
 */
export function createModuleContext(
  ciaDir: string,
  now: Date,
  refreshed: (file: string) => string | null = (file) => lastRefreshed(join(ciaDir, file)),
): ModuleContext {
  const cache = new Map<string, Map<SourceParser<unknown>, unknown[]>>();
  return {
    now,
    refreshed,
    read<T>(file: string, parse: SourceParser<T>): T[] {
      const byParser = cache.get(file) ?? new Map<SourceParser<unknown>, unknown[]>();
      cache.set(file, byParser);
      const cached = byParser.get(parse);
      if (cached) return cached as T[];
      const records = readSource(ciaDir, file, parse);
      byParser.set(parse, records);
      return records;
    },
  };
}
