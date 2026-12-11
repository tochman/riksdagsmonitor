/**
 * @file tests/dashboard-framework/helpers.ts
 * @description Shared helpers for the dashboard framework and view tests (U5):
 * a translator that echoes the key and its values, so tests check the numbers
 * a view puts into a text without depending on its wording; an English
 * translator over `en.json` for the tests that check real sentences; and CSV
 * fixture readers that parse through the same `parseCSV` the loader uses.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import Papa from 'papaparse';

import type { LoadedTables, Translate } from '../../src/browser/dashboard-framework/types.js';
import { summaryCsv, type SummaryTable } from '../../src/browser/dashboard-views/summaries.js';
import { ANOMALY_DETECTION_EXPORTS } from '../../src/browser/dashboard-views/summaries/anomaly-detection.js';
import { ATTENDANCE_EXPORTS } from '../../src/browser/dashboard-views/summaries/attendance.js';
import { COALITIONS_EXPORTS } from '../../src/browser/dashboard-views/summaries/coalitions.js';
import { ELECTION_CYCLE_EXPORTS } from '../../src/browser/dashboard-views/summaries/election-cycle.js';
import { MINISTERS_EXPORTS } from '../../src/browser/dashboard-views/summaries/ministers.js';
import { PARTIES_EXPORTS } from '../../src/browser/dashboard-views/summaries/parties.js';
import { PRE_ELECTION_EXPORTS } from '../../src/browser/dashboard-views/summaries/pre-election.js';
import { PROFILE_EXPORTS } from '../../src/browser/dashboard-views/summaries/profiles.js';
import {
  parseBallotPartyRows,
  parseGovernmentRoles,
  type BallotPartyRecord,
  type GovernmentRole,
} from '../../src/browser/shared/analytics/records.js';
import { parseCSV } from '../../src/browser/shared/data-loader.js';
import type { CSVRow } from '../../src/browser/shared/types.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');

/** `key` alone, or `key a=1 b=2` with the values in the order given. */
export const echoText: Translate = (key, values) => {
  const pairs = Object.entries(values ?? {});
  return pairs.length === 0 ? key : `${key} ${pairs.map(([name, value]) => `${name}=${value}`).join(' ')}`;
};

/** A translator over the English locale file, with `{{name}}` interpolation. */
export function englishText(): Translate {
  const locale = JSON.parse(readFileSync(join(ROOT, 'src/browser/i18n/locales/en.json'), 'utf8')) as Record<string, unknown>;
  return (key, values) => {
    const found = key.split('.').reduce<unknown>(
      (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
      locale,
    );
    if (typeof found !== 'string') return key;
    return found.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, name: string) => String(values?.[name] ?? `{{${name}}}`));
  };
}

/** Rows of a fixture CSV, parsed like the browser loader parses a fetched file. */
export function fixtureRows(folder: 'analytics' | 'dashboard-views', name: string): CSVRow[] {
  return parseCSV(readFileSync(join(ROOT, 'tests', 'fixtures', folder, name), 'utf8'));
}

/** Loaded tables built from fixture files, keyed like a view's sources. */
export function fixtureTables(files: Readonly<Record<string, readonly ['analytics' | 'dashboard-views', string]>>): LoadedTables {
  return Object.fromEntries(Object.entries(files).map(([key, [folder, name]]) => [key, fixtureRows(folder, name)]));
}

/**
 * A summary table (Step 17a) written as its CSV and read back the way the
 * browser loader reads it: Papa Parse with a header row and no typing.
 */
export function summaryRows(table: SummaryTable): CSVRow[] {
  return Papa.parse<CSVRow>(summaryCsv(table), { header: true, skipEmptyLines: true }).data;
}

/** U3's ballot fixture as records, with the government roles, for building summaries. */
export function ballotFixture(): { rows: BallotPartyRecord[]; roles: GovernmentRole[] } {
  return {
    rows: parseBallotPartyRows(fixtureRows('analytics', 'ballots.csv')).records,
    roles: parseGovernmentRoles(fixtureRows('analytics', 'government-roles.csv')).records,
  };
}

/**
 * Copy the Election cycle builder's three export fixtures (US-0106 U13) into
 * `ciaDir`, in the subfolders the real exports live in, so a run of every
 * builder module finds them.
 */
export function copyElectionCycleFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['election-cycle-years.csv', ELECTION_CYCLE_EXPORTS.years],
    ['seasonal-quarterly-activity.csv', ELECTION_CYCLE_EXPORTS.quarters],
    ['party-effectiveness-trends.csv', ELECTION_CYCLE_EXPORTS.parties],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Pre-election builder's export fixtures (US-0106 U14) into
 * `ciaDir`, in the subfolders the real exports live in, so a run of every
 * builder module finds them. The quarterly export is the one the Election
 * cycle fixtures already place.
 */
export function copyPreElectionFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['q4-election-year-comparison.csv', PRE_ELECTION_EXPORTS.autumns],
    ['seasonal-quarterly-activity.csv', PRE_ELECTION_EXPORTS.quarters],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Anomaly detection builder's anomaly export fixture (US-0106 U16)
 * into `ciaDir`. Its other export, the quarterly one, is the one the
 * Pre-election fixtures already place.
 */
export function copyAnomalyDetectionFixtures(ciaDir: string): void {
  const path = join(ciaDir, ANOMALY_DETECTION_EXPORTS.quarters);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', 'seasonal-anomaly-detection.csv'), path);
}

/**
 * Copy the profiles builder's experience and risk export fixtures (US-0106
 * U2) into `ciaDir`, in the folders the real exports live in. Its members and
 * government role exports are the ones `politicians.csv` and
 * `government-roles.csv` already place.
 */
export function copyProfilesFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['politician-experience-summary.csv', PROFILE_EXPORTS.experience],
    ['politician-risk-summary.csv', PROFILE_EXPORTS.risk],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Attendance builder's yearly party votes fixture (US-0106 U4) into
 * `ciaDir`. Its other export, the member risk summary, is the one the
 * profiles fixtures already place.
 */
export function copyAttendanceFixtures(ciaDir: string): void {
  const path = join(ciaDir, ATTENDANCE_EXPORTS.parties);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', 'annual-party-votes.csv'), path);
}

/**
 * Copy the Parties builder's party performance and voting anomaly export
 * fixtures (US-0106 U8) into `ciaDir`. Its other exports, the government
 * roles and the members, are the ones `government-roles.csv` and
 * `politicians.csv` already place.
 */
export function copyPartiesFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['party-longitudinal-performance.csv', PARTIES_EXPORTS.performance],
    ['voting-anomaly-detection.csv', PARTIES_EXPORTS.rebels],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Coalitions builder's pairs export fixture (US-0106 U9) into
 * `ciaDir`. Its other exports, the ballots and the government roles, are the
 * ones `ballots.csv` and `government-roles.csv` already place.
 */
export function copyCoalitionsFixtures(ciaDir: string): void {
  const path = join(ciaDir, COALITIONS_EXPORTS.pairs);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(ROOT, 'tests', 'fixtures', 'dashboard-views', 'coalition-alignment.csv'), path);
}

/**
 * Copy the Ministers builder's two ministry export fixtures (US-0106 U11)
 * into `ciaDir`: the bills per ministry and year, and each year's oldest and
 * newest document. Its other exports, the government roles and the annual
 * documents, are the ones `government-roles.csv` and
 * `annual-committee-documents.csv` already place.
 */
export function copyMinistersFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['ministry-productivity-matrix.csv', MINISTERS_EXPORTS.bills],
    ['ministry-productivity-sample.csv', MINISTERS_EXPORTS.spans],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Politician builder's two exports (US-0106 U12) into `ciaDir`, over
 * the ones `politicians.csv` and the profiles fixtures place: the same people
 * and rows, plus the member export's document columns and the risk summary's
 * rebel rate. Every module that reads these exports gets the same records.
 */
export function copyPoliticianFixtures(ciaDir: string): void {
  const fixtures: readonly (readonly [string, string])[] = [
    ['politicians-documents.csv', PROFILE_EXPORTS.members],
    ['politician-risk-summary-rebels.csv', PROFILE_EXPORTS.risk],
  ];
  for (const [fixture, target] of fixtures) {
    const path = join(ciaDir, target);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', fixture), path);
  }
}

/**
 * Copy the Risk builder's member risk summary (US-0106 U17) into `ciaDir`,
 * over the one the Politician fixtures place: the same person and row, plus
 * the export's warning counts, risk score and risk level. Every module that
 * reads this export gets the same records.
 */
export function copyRiskFixtures(ciaDir: string): void {
  const path = join(ciaDir, PROFILE_EXPORTS.risk);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(join(ROOT, 'tests', 'fixtures', 'analytics', 'politician-risk-summary-full.csv'), path);
}

/** The same tables with every row removed (header-only files). */
export function emptyTables(keys: readonly string[]): LoadedTables {
  return Object.fromEntries(keys.map((key) => [key, []]));
}
