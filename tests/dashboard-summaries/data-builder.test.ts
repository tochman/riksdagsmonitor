/**
 * @file tests/dashboard-summaries/data-builder.test.ts
 * @description The dashboard data builder (US-0106 U1, DashboardDataBuilder,
 * FR1.4, NFR4): one module per prepared file, found in `modules/` by file
 * pattern, a dates file (`data-dates.json`) with the newest record date of
 * every prepared file, a 1 MB limit per prepared file, and the all-or-nothing
 * write that leaves the previous files, dates file included, when anything
 * fails. The summaries stay byte-identical to the builders' own output, so
 * nothing changes for the free views.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES,
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  SUMMARY_MODULES,
  SUMMARY_OUTPUTS,
  buildDashboardSummaries,
  loadSummaryModules,
  main,
  requireColumns,
  type DataDatesFile,
  type SummaryModule,
} from '../../scripts/build-dashboard-summaries.js';
import {
  alignmentSummary,
  alignmentTermsSummary,
  analyseAlignment,
  analyseCloseVotes,
  attendanceMembersSummary,
  attendanceSummary,
  closeVotesSessionsSummary,
  closeVotesSummary,
  parsePartyVoteRows,
  parseRiskMemberRows,
  summaryCsv,
  workloadSummary,
} from '../../src/browser/dashboard-views/summaries.js';
import {
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
} from '../../src/browser/shared/analytics/records.js';
import { COMMITTEES_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/committees.js';
import { ELECTION_CYCLE_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/election-cycle.js';
import { PRE_ELECTION_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/pre-election.js';
import { SEASONAL_PATTERNS_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/seasonal-patterns.js';
import { ANOMALY_DETECTION_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/anomaly-detection.js';
import { PROFILES_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/profiles.js';
import { PARTIES_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/parties.js';
import { COALITIONS_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/coalitions.js';
import { MINISTERS_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/ministers.js';
import { POLITICIAN_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/politician.js';
import { RISK_OUTPUTS } from '../../scripts/build-dashboard-summaries/modules/risk.js';
import {
  copyAnomalyDetectionFixtures,
  copyAttendanceFixtures,
  copyCoalitionsFixtures,
  copyElectionCycleFixtures,
  copyMinistersFixtures,
  copyPartiesFixtures,
  copyPoliticianFixtures,
  copyRiskFixtures,
  copyPreElectionFixtures,
  copyProfilesFixtures,
  fixtureRows,
} from '../dashboard-framework/helpers.js';

/**
 * Every file the repository's modules write; the Committees (U10), Election cycle (U13), Pre-election (U14),
 * Seasonal patterns (U15), Anomaly detection (U16), profiles (U2) and Parties (U8) modules keep their own file
 * lists. Seasonal patterns and Anomaly detection read the quarterly export that the Pre-election fixtures already
 * copy; the profiles and Parties modules read the members and government role exports copied below.
 */
const ALL_OUTPUTS = [
  ...Object.values(SUMMARY_OUTPUTS), ...Object.values(COMMITTEES_OUTPUTS), ...Object.values(ELECTION_CYCLE_OUTPUTS),
  ...Object.values(PRE_ELECTION_OUTPUTS), ...Object.values(SEASONAL_PATTERNS_OUTPUTS), ...Object.values(ANOMALY_DETECTION_OUTPUTS),
  ...Object.values(PROFILES_OUTPUTS), ...Object.values(PARTIES_OUTPUTS), ...Object.values(COALITIONS_OUTPUTS),
  ...Object.values(MINISTERS_OUTPUTS), ...Object.values(POLITICIAN_OUTPUTS), ...Object.values(RISK_OUTPUTS),
].sort();

const FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'analytics');
const NOW = new Date('2026-12-08T12:00:00Z');

let ciaDir: string;
let outDir: string;
let modulesDir: string;
const quiet = { info: (): void => undefined, error: (): void => undefined };

function readDates(): DataDatesFile {
  return JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile;
}

/** A module that writes one file of `bytes` bytes. */
function fixtureModule(file: string, bytes: number): SummaryModule {
  return {
    id: 'fixture',
    build: () => [{
      file,
      content: 'x'.repeat(bytes),
      rows: 1,
      date: { asOf: '2024-05-01', source: 'fixture-export.csv', rule: 'newest-record' },
    }],
  };
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'dashboard-data-builder-'));
  outDir = join(ciaDir, 'summaries');
  // Inside the project, where the test runner loads TypeScript modules from; removed after each test.
  modulesDir = mkdtempSync(join(import.meta.dirname, '.tmp-modules-'));
  copyFileSync(join(FIXTURES, 'ballots.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots));
  copyFileSync(join(FIXTURES, 'government-roles.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles));
  copyFileSync(join(FIXTURES, 'annual-committee-documents.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDocuments));
  copyFileSync(join(FIXTURES, 'committee-decisions.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDecisions));
  copyFileSync(join(FIXTURES, 'politicians.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.members));
  copyElectionCycleFixtures(ciaDir);
  copyPreElectionFixtures(ciaDir);
  copyAnomalyDetectionFixtures(ciaDir);
  copyProfilesFixtures(ciaDir);
  // US-0106 U4: the yearly party votes; the member risk summary is the profiles fixture above.
  copyAttendanceFixtures(ciaDir);
  // US-0106 U8: the party performance and voting anomaly exports.
  copyPartiesFixtures(ciaDir);
  // US-0106 U9: the coalition pairs export (the Coalitions module's ballots and roles are above).
  copyCoalitionsFixtures(ciaDir);
  // US-0106 U11: the ministry exports (the Ministers module's roles and annual documents are above).
  copyMinistersFixtures(ciaDir);
  // US-0106 U12: the member export and risk summary with the Politician module's document and rebel columns.
  copyPoliticianFixtures(ciaDir);
  // US-0106 U17: the member risk summary with the Risk module's warning, score and level columns.
  copyRiskFixtures(ciaDir);
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
  rmSync(modulesDir, { recursive: true, force: true });
});

describe('dashboard data builder', () => {
  it('finds one module per prepared file in modules/ by file pattern and runs each', () => {
    expect(SUMMARY_MODULES.map((m) => m.id).sort()).toEqual([
      'anomaly-detection', 'attendance', 'attendance-members', 'close-votes', 'coalitions', 'committee-workload', 'committees',
      'election-cycle', 'government-alignment', 'ministers', 'parties', 'politician', 'pre-election', 'profiles', 'risk',
      'seasonal-patterns',
    ]);
    const written = buildDashboardSummaries({ ciaDir, outDir, now: NOW });
    expect(written.map((w) => w.file).sort()).toEqual(ALL_OUTPUTS);
  });

  it('adds a module found in a modules folder, and its file and date, without editing build.ts', async () => {
    writeFileSync(join(modulesDir, 'fixture-module.ts'), [
      'export const summaryModule = {',
      "  id: 'fixture-module',",
      "  build: () => [{ file: 'fixture.csv', content: 'a\\n1\\n', rows: 1,",
      "    date: { asOf: '2024-05-01', source: 'fixture-export.csv', rule: 'newest-record' } }],",
      '};',
      '',
    ].join('\n'), 'utf8');
    writeFileSync(join(modulesDir, 'notes.txt'), 'not a module', 'utf8');
    const found = await loadSummaryModules(modulesDir);
    expect(found.map((m) => m.id)).toEqual(['fixture-module']);
    buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [...SUMMARY_MODULES, ...found] });
    expect(readFileSync(join(outDir, 'fixture.csv'), 'utf8')).toBe('a\n1\n');
    expect(readDates().files['fixture.csv']).toEqual({ asOf: '2024-05-01', source: 'fixture-export.csv', rule: 'newest-record' });
  });

  it('writes data-dates.json with the newest record date, the export and the rule of every prepared file', () => {
    expect(main({ ciaDir, outDir, log: quiet, now: NOW })).toBe(0);
    const dates = readDates();
    expect(Object.keys(dates.files).sort()).toEqual(ALL_OUTPUTS);
    // US-0106 U6: both Government alignment files by the chosen session's newest vote (no fixture term has full records).
    const ballots = parseBallotPartyRows(fixtureRows('analytics', 'ballots.csv')).records;
    const session = readFileSync(join(outDir, SUMMARY_OUTPUTS.governmentAlignment), 'utf8').split('\n')[1]!.split(',')[0]!;
    const newestVote = ballots.filter((r) => r.rm === session).map((r) => r.voteDate).sort().at(-1);
    for (const file of [SUMMARY_OUTPUTS.governmentAlignment, SUMMARY_OUTPUTS.governmentAlignmentTerms]) {
      expect(dates.files[file], file).toEqual({
        asOf: newestVote, source: DASHBOARD_SUMMARY_SOURCES.ballots, rule: 'newest-record',
      });
    }
    // US-0106 U4: the yearly party votes up to the newest full year, and the member risk summary.
    expect(dates.files[SUMMARY_OUTPUTS.attendance]).toEqual({
      asOf: '2025-12-31', source: DASHBOARD_SUMMARY_SOURCES.partyVotes, rule: 'newest-full-year',
    });
    expect(dates.files[SUMMARY_OUTPUTS.attendanceMembers]).toEqual({
      asOf: '2026-08-29', source: DASHBOARD_SUMMARY_SOURCES.riskSummary, rule: 'newest-record',
    });
  });

  it('dates both close-votes files by the newest vote of the session they show (US-0106 U5)', () => {
    buildDashboardSummaries({ ciaDir, outDir, now: NOW });
    const csv = readFileSync(join(outDir, SUMMARY_OUTPUTS.closeVotes), 'utf8').trim().split('\n');
    const session = csv[1]!.split(',')[0]!;
    const ballots = parseBallotPartyRows(fixtureRows('analytics', 'ballots.csv')).records;
    const newest = ballots.filter((r) => r.rm === session).map((r) => r.voteDate).sort().at(-1);
    for (const file of [SUMMARY_OUTPUTS.closeVotes, SUMMARY_OUTPUTS.closeVotesSessions]) {
      expect(readDates().files[file], file).toEqual({
        asOf: newest, source: DASHBOARD_SUMMARY_SOURCES.ballots, rule: 'newest-record',
      });
    }
  });

  it('dates a yearly export by its newest complete year, and uses the year before when the newest is not complete', () => {
    buildDashboardSummaries({ ciaDir, outDir, now: new Date('2026-03-01T00:00:00Z') });
    expect(readDates().files[SUMMARY_OUTPUTS.attendance]).toEqual({
      asOf: '2025-12-31', source: DASHBOARD_SUMMARY_SOURCES.partyVotes, rule: 'newest-full-year',
    });
    buildDashboardSummaries({ ciaDir, outDir, now: new Date('2025-06-01T00:00:00Z') });
    expect(readDates().files[SUMMARY_OUTPUTS.attendance]?.asOf).toBe('2024-12-31');
  });

  it('dates committee-workload.csv by the newest report of its newest full year (US-0106 U7, AC6.1.2)', () => {
    buildDashboardSummaries({ ciaDir, outDir, now: new Date('2026-03-01T00:00:00Z') });
    expect(readDates().files[SUMMARY_OUTPUTS.committeeWorkload]).toEqual({
      asOf: '2025-03-10', source: DASHBOARD_SUMMARY_SOURCES.committeeDecisions, rule: 'newest-record',
    });
    buildDashboardSummaries({ ciaDir, outDir, now: new Date('2025-06-01T00:00:00Z') });
    expect(readDates().files[SUMMARY_OUTPUTS.committeeWorkload]?.asOf).toBe('2024-11-15');
  });

  it('fails a prepared file over 1 MB, naming the file and its size, and writes nothing', () => {
    const errors: string[] = [];
    const log = { info: (): void => undefined, error: (message: string): void => { errors.push(message); } };
    const modules = [...SUMMARY_MODULES, fixtureModule('too-big.csv', MAX_PREPARED_BYTES + 1)];
    expect(MAX_PREPARED_BYTES).toBe(1_048_576);
    expect(main({ ciaDir, outDir, log, now: NOW, modules })).toBe(1);
    expect(errors.join('\n')).toContain('too-big.csv');
    expect(errors.join('\n')).toContain('1048577 bytes');
    expect(existsSync(outDir)).toBe(false);
  });

  it('leaves the previous summaries and data-dates.json when a source is missing (all or nothing)', () => {
    buildDashboardSummaries({ ciaDir, outDir, now: NOW });
    const before = [...Object.values(SUMMARY_OUTPUTS), DATA_DATES_FILE].map((file) => readFileSync(join(outDir, file), 'utf8'));
    unlinkSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.partyVotes));
    const errors: string[] = [];
    const log = { info: (): void => undefined, error: (message: string): void => { errors.push(message); } };
    expect(main({ ciaDir, outDir, log, now: new Date('2030-01-01T00:00:00Z') })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES.partyVotes);
    const after = [...Object.values(SUMMARY_OUTPUTS), DATA_DATES_FILE].map((file) => readFileSync(join(outDir, file), 'utf8'));
    expect(after).toEqual(before);
  });

  it('writes summaries byte-identical to the summary builders\' own output', () => {
    buildDashboardSummaries({ ciaDir, outDir, now: NOW });
    const rows = parseBallotPartyRows(fixtureRows('analytics', 'ballots.csv')).records;
    const roles = parseGovernmentRoles(fixtureRows('analytics', 'government-roles.csv')).records;
    const documents = parseAnnualCommitteeDocuments(fixtureRows('analytics', 'annual-committee-documents.csv')).records;
    const decisions = parseCommitteeDecisions(fixtureRows('analytics', 'committee-decisions.csv')).records;
    const partyYears = parsePartyVoteRows(fixtureRows('analytics', 'annual-party-votes.csv')).records;
    const members = parseRiskMemberRows(fixtureRows('analytics', 'politician-risk-summary.csv')).records;
    const expected = {
      [SUMMARY_OUTPUTS.governmentAlignment]: summaryCsv(alignmentSummary(analyseAlignment(rows, roles))),
      [SUMMARY_OUTPUTS.governmentAlignmentTerms]: summaryCsv(alignmentTermsSummary(analyseAlignment(rows, roles))),
      [SUMMARY_OUTPUTS.closeVotes]: summaryCsv(closeVotesSummary(analyseCloseVotes(rows))),
      [SUMMARY_OUTPUTS.closeVotesSessions]: summaryCsv(closeVotesSessionsSummary(analyseCloseVotes(rows))),
      [SUMMARY_OUTPUTS.attendance]: summaryCsv(attendanceSummary(partyYears, NOW.getUTCFullYear() - 1)),
      [SUMMARY_OUTPUTS.attendanceMembers]: summaryCsv(attendanceMembersSummary(members)),
      [SUMMARY_OUTPUTS.committeeWorkload]: summaryCsv(workloadSummary(documents, decisions)),
    };
    for (const [file, csv] of Object.entries(expected)) {
      expect(readFileSync(join(outDir, file), 'utf8'), file).toBe(csv);
    }
  });
});

describe('requireColumns (AC1.4.4)', () => {
  it('passes when every named column is in the export header', () => {
    expect(() => requireColumns('export.csv', [{ party: 'S', votes: '3' }], ['party', 'votes'])).not.toThrow();
  });

  it('fails naming the file and the missing column', () => {
    expect(() => requireColumns('export.csv', [{ party: 'S' }], ['party', 'votes'])).toThrow(
      'export.csv: missing column "votes"',
    );
  });

  it('fails on an export with no rows, naming the file', () => {
    expect(() => requireColumns('export.csv', [], ['party'])).toThrow('export.csv: no rows to check columns "party"');
  });
});
