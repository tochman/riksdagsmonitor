/**
 * @module Scripts/BuildDashboardSummaries/Build
 * @description Reads the ballot export and the government roles from
 * `cia-data/`, builds the three dashboard summaries with the pure builders in
 * `src/browser/dashboard-views/summaries.ts` (U3's analytics underneath), and
 * writes them to `cia-data/summaries/` (U5, Step 17a, AC1.7.1). Step 17b adds
 * the committee workload summary (yearly committee documents and committee
 * decisions) and the attendance member list (member export).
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
  attendanceMembersSummary,
  attendanceSummary,
  closeVotesSummary,
  summaryCsv,
  workloadSummary,
  type SummaryTable,
} from '../../src/browser/dashboard-views/summaries.js';
import {
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
  parsePoliticians,
  type CsvRow,
  type ParseResult,
} from '../../src/browser/shared/analytics/records.js';

/** The source files, relative to the CIA data directory. */
export const DASHBOARD_SUMMARY_SOURCES = {
  ballots: 'view_riksdagen_committee_ballot_decision_party_summary.csv',
  roles: 'view_riksdagen_goverment_role_member_sample.csv',
  // Step 17b: committee workload and the attendance member lookup.
  committeeDocuments: 'distribution_annual_committee_documents.csv',
  committeeDecisions: 'view_riksdagen_committee_decisions.csv',
  members: 'view_riksdagen_politician_sample.csv',
} as const;

const outputName = (file: string): string => file.replace(/^summaries\//, '');

/** The file each summary is written to, relative to the output directory. */
export const SUMMARY_OUTPUTS = {
  governmentAlignment: outputName(SUMMARY_FILES.governmentAlignment),
  closeVotes: outputName(SUMMARY_FILES.closeVotes),
  attendance: outputName(SUMMARY_FILES.attendance),
  attendanceMembers: outputName(SUMMARY_FILES.attendanceMembers),
  committeeWorkload: outputName(SUMMARY_FILES.committeeWorkload),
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
  const { ciaDir } = options;
  const sources = DASHBOARD_SUMMARY_SOURCES;
  const rows = readSource(ciaDir, sources.ballots, parseBallotPartyRows);
  const roles = readSource(ciaDir, sources.roles, parseGovernmentRoles);
  const documents = readSource(ciaDir, sources.committeeDocuments, parseAnnualCommitteeDocuments);
  const decisions = readSource(ciaDir, sources.committeeDecisions, parseCommitteeDecisions);
  const members = readSource(ciaDir, sources.members, parsePoliticians);
  // Each summary with the source named when it comes out empty.
  const tables: [string, SummaryTable, string][] = [
    [SUMMARY_OUTPUTS.governmentAlignment, alignmentSummary(rows, roles), sources.ballots],
    [SUMMARY_OUTPUTS.closeVotes, closeVotesSummary(rows), sources.ballots],
    [SUMMARY_OUTPUTS.attendance, attendanceSummary(rows), sources.ballots],
    [SUMMARY_OUTPUTS.attendanceMembers, attendanceMembersSummary(members), sources.members],
    [SUMMARY_OUTPUTS.committeeWorkload, workloadSummary(documents, decisions), sources.committeeDocuments],
  ];
  for (const [file, table, source] of tables) {
    if (table.rows.length === 0) {
      throw new DashboardSummaryBuildError(`${file}: no rows from ${source}`);
    }
  }
  mkdirSync(options.outDir, { recursive: true });
  return tables.map(([file, table]) => {
    // Written only after every summary was built, so a failure leaves the old files.
    const csv = summaryCsv(table);
    const target = join(options.outDir, file);
    writeFileSync(`${target}.tmp`, csv, 'utf8');
    renameSync(`${target}.tmp`, target);
    return { file, rows: table.rows.length, bytes: Buffer.byteLength(csv, 'utf8') };
  });
}
