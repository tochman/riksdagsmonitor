/**
 * @file tests/dashboard-summaries/build-script.test.ts
 * @description The prebuild step that writes `cia-data/summaries/*.csv` (U5,
 * Step 17a). Each test copies U3's fixtures into its own temporary CIA
 * directory. A missing or unreadable source fails the step with the file
 * named, and nothing is written, so a broken data refresh never publishes an
 * empty or partial summary.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES,
  SUMMARY_OUTPUTS,
  main,
} from '../../scripts/build-dashboard-summaries.js';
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
} from '../dashboard-framework/helpers.js';

const FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'analytics');

let ciaDir: string;
let outDir: string;
let infos: string[];
let errors: string[];
const log = {
  info: (message: string): void => { infos.push(message); },
  error: (message: string): void => { errors.push(message); },
};

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'dashboard-summaries-test-'));
  outDir = join(ciaDir, 'summaries');
  infos = [];
  errors = [];
  copyFileSync(join(FIXTURES, 'ballots.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots));
  copyFileSync(join(FIXTURES, 'government-roles.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles));
  // Step 17b: committee workload and the attendance member list.
  copyFileSync(join(FIXTURES, 'annual-committee-documents.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDocuments));
  copyFileSync(join(FIXTURES, 'committee-decisions.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.committeeDecisions));
  copyFileSync(join(FIXTURES, 'politicians.csv'), join(ciaDir, DASHBOARD_SUMMARY_SOURCES.members));
  // US-0106 U13: the Election cycle module's exports.
  copyElectionCycleFixtures(ciaDir);
  // US-0106 U14: the Pre-election module's exports.
  copyPreElectionFixtures(ciaDir);
  // US-0106 U16: the Anomaly detection module's anomaly export (its quarterly export is placed above).
  copyAnomalyDetectionFixtures(ciaDir);
  // US-0106 U2: the profiles module's experience and risk exports (its members and government role exports are above).
  copyProfilesFixtures(ciaDir);
  // US-0106 U4: the Attendance module's yearly party votes (its member risk summary is the profiles fixture above).
  copyAttendanceFixtures(ciaDir);
  // US-0106 U8: the Parties module's party performance and voting anomaly exports (its roles and members are above).
  copyPartiesFixtures(ciaDir);
  // US-0106 U9: the Coalitions module's pairs export (its ballots and roles are above).
  copyCoalitionsFixtures(ciaDir);
  // US-0106 U11: the Ministers module's ministry exports (its roles and annual documents are above).
  copyMinistersFixtures(ciaDir);
  // US-0106 U12: the member export and risk summary with the Politician module's document and rebel columns.
  copyPoliticianFixtures(ciaDir);
  // US-0106 U17: the member risk summary with the Risk module's warning, score and level columns.
  copyRiskFixtures(ciaDir);
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('build-dashboard-summaries', () => {
  it('writes one summary per view, each with a header and rows, and reports their sizes', () => {
    expect(main({ ciaDir, outDir, log })).toBe(0);
    expect(Object.values(SUMMARY_OUTPUTS).sort()).toEqual([
      'attendance-members.csv', 'attendance.csv', 'close-votes-sessions.csv', 'close-votes.csv', 'committee-workload.csv',
      'government-alignment-terms.csv', 'government-alignment.csv',
    ]);
    for (const file of Object.values(SUMMARY_OUTPUTS)) {
      const csv = readFileSync(join(outDir, file), 'utf8');
      expect(csv.split('\n').filter(Boolean).length, file).toBeGreaterThan(1);
      expect(infos.join('\n')).toContain(file);
    }
    expect(errors).toEqual([]);
  });

  it('fails with the file named and writes nothing when a source is missing', () => {
    unlinkSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles));
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES.roles);
    expect(existsSync(outDir)).toBe(false);
  });

  it.each([
    ['committee decisions', 'committeeDecisions'],
    ['yearly committee documents', 'committeeDocuments'],
    ['members', 'members'],
  ] as const)('fails with the file named and writes nothing when the %s source is missing (Step 17b)', (_name, key) => {
    unlinkSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES[key]));
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES[key]);
    expect(existsSync(outDir)).toBe(false);
  });

  it('writes the committee workload summary with the counts per committee and year (Step 17b)', () => {
    expect(main({ ciaDir, outDir, log })).toBe(0);
    const csv = readFileSync(join(outDir, SUMMARY_OUTPUTS.committeeWorkload), 'utf8');
    expect(csv.split('\n')[0]).toBe('year,committee,received,reported');
    expect(csv).toContain('2025,FIU,100,1\n');
    const members = readFileSync(join(outDir, SUMMARY_OUTPUTS.attendanceMembers), 'utf8');
    // US-0106 U4: the member lookup reads the member risk summary.
    expect(members.split('\n')[0]).toBe('person_id,first_name,last_name,party,votes,present_share');
    expect(members).toContain('0100000000001,Anna,Andersson,S,80,87.5\n');
  });

  it('fails with the file named when a source has no readable rows', () => {
    writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots), 'embedded_id_party,ballot_id\n,\n', 'utf8');
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toContain(DASHBOARD_SUMMARY_SOURCES.ballots);
    expect(existsSync(outDir)).toBe(false);
  });

  it('fails with the file named when a source cannot be read', () => {
    const roles = join(ciaDir, DASHBOARD_SUMMARY_SOURCES.roles);
    unlinkSync(roles);
    mkdirSync(roles);
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toMatch(new RegExp(`${DASHBOARD_SUMMARY_SOURCES.roles}: could not be read`));
    expect(existsSync(outDir)).toBe(false);
  });

  it('fails, writing nothing, when the votes fall in no session a summary can use', () => {
    const header = readFileSync(join(FIXTURES, 'ballots.csv'), 'utf8').split('\n')[0];
    writeFileSync(join(ciaDir, DASHBOARD_SUMMARY_SOURCES.ballots),
      `${header}\nS,KU5,unknown,Grundlagsfrågor,B-0000,SAKFRÅGAN,2010-03-03,190,130,40,0,20,100,50,40,0,10\n`, 'utf8');
    expect(main({ ciaDir, outDir, log })).toBe(1);
    expect(errors.join('\n')).toMatch(/no rows from view_riksdagen_committee_ballot_decision_party_summary\.csv/);
    expect(existsSync(outDir)).toBe(false);
  });

  it('lets an unexpected error through rather than reporting it as a data problem', () => {
    writeFileSync(outDir, 'not a folder', 'utf8');
    expect(() => main({ ciaDir, outDir, log })).toThrow();
    expect(errors).toEqual([]);
  });

  it('logs to the console when no log is given', () => {
    const info = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(main({ ciaDir, outDir })).toBe(0);
    // One line per prepared file, the Committees module's four (U10), the Election cycle module's two (U13)
    // the Pre-election module's two (U14), the Seasonal patterns module's one (U15) and the Anomaly detection
    // module's two (U16) included, the profiles module's two (U2), the Parties module's two (U8), the
    // Coalitions module's three (U9), the Ministers module's three (U11), the Politician module's one (U12)
    // and the Risk module's one (U17).
    // The Seasonal patterns module reads the same quarterly export the Pre-election fixtures already copy.
    expect(Object.values(PROFILES_OUTPUTS)).toHaveLength(2);
    expect(Object.values(PARTIES_OUTPUTS)).toHaveLength(2);
    expect(Object.values(COALITIONS_OUTPUTS)).toHaveLength(3);
    expect(Object.values(MINISTERS_OUTPUTS)).toHaveLength(3);
    expect(Object.values(POLITICIAN_OUTPUTS)).toHaveLength(1);
    expect(Object.values(RISK_OUTPUTS)).toHaveLength(1);
    expect(info).toHaveBeenCalledTimes(Object.values(SUMMARY_OUTPUTS).length + Object.values(COMMITTEES_OUTPUTS).length
      + Object.values(ELECTION_CYCLE_OUTPUTS).length + Object.values(PRE_ELECTION_OUTPUTS).length
      + Object.values(SEASONAL_PATTERNS_OUTPUTS).length + Object.values(ANOMALY_DETECTION_OUTPUTS).length
      + Object.values(PROFILES_OUTPUTS).length + Object.values(PARTIES_OUTPUTS).length
      + Object.values(COALITIONS_OUTPUTS).length + Object.values(MINISTERS_OUTPUTS).length
      + Object.values(POLITICIAN_OUTPUTS).length + Object.values(RISK_OUTPUTS).length);
    info.mockRestore();
  });

  it('is part of the prebuild chain, before vite build', () => {
    const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts.prebuild).toContain('npx tsx scripts/build-dashboard-summaries.ts');
  });
});
