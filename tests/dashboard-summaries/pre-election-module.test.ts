/**
 * @file tests/dashboard-summaries/pre-election-module.test.ts
 * @description The Pre-election builder module (US-0106 U14, US13.1,
 * AC13.1.1): found in `modules/` by file pattern, it writes two prepared
 * files: every October–December since the data starts (votes, documents,
 * attendance, the usual autumn's votes and documents, the change against
 * usual and the data's own "how unusual" label, election years marked) and
 * the quarters of the election years (votes and documents). Each file is
 * checked against the 1 MB limit and dated in `data-dates.json`: the
 * autumns with the end of the newest October–December, the quarters with
 * the end of the newest quarter. Fixtures use the exports' real column
 * names; the counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  SUMMARY_MODULES,
  buildDashboardSummaries,
  type DataDatesFile,
} from '../../scripts/build-dashboard-summaries.js';
import { PRE_ELECTION_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/pre-election.js';
import { PRE_ELECTION_EXPORTS } from '../../src/browser/dashboard-views/summaries/pre-election.js';

const NOW = new Date('2026-12-09T12:00:00Z');

const AUTUMNS_HEADER = 'year,is_election_year,total_ballots,active_politicians,attendance_rate,documents_produced,'
  + 'baseline_ballots,baseline_docs,baseline_attendance,ballot_deviation_from_baseline,doc_deviation_from_baseline,'
  + 'attendance_deviation_from_baseline,ballot_percent_change,doc_percent_change,q4_pattern,ballot_z_score,doc_z_score,'
  + 'attendance_z_score,activity_classification';
const QUARTERS_HEADER = 'year,quarter,is_election_year,total_ballots,active_politicians,attendance_rate,documents_produced,'
  + 'q_baseline_ballots,q_stddev_ballots,ballot_z_score,q_baseline_docs,q_stddev_docs,doc_z_score,q_baseline_attendance,'
  + 'q_stddev_attendance,attendance_z_score,activity_classification';

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

const USUAL = { baseline_ballots: '90.4444444444444444', baseline_docs: '2900.3333333333333333' };

const autumn = (y: number, election: 't' | 'f', votes: number, docs: number, attendance: string, change: string, docChange: string, label: string): string =>
  line(AUTUMNS_HEADER, {
    year: y, is_election_year: election, total_ballots: votes, documents_produced: docs, attendance_rate: attendance,
    ...USUAL, ballot_percent_change: change, doc_percent_change: docChange, activity_classification: label,
  });

/** Out of year order on purpose, as the real export is; no row for 2026, whose autumn has not come yet. */
const AUTUMNS = [
  autumn(2023, 'f', 40, 2500, '84.92518306271887933800', '-55.77395577395577395600', '-13.80301114814389', 'ELEVATED'),
  autumn(2018, 't', 50, 3100, '93.15244722530846149300', '-44.71744471744471744500', '6.88426622221583', 'NOTABLE'),
  autumn(2022, 't', 30, 2500, '85.19271651723819207000', '-66.83046683046683046700', '-13.80301114814389', 'ELEVATED'),
  autumn(2019, 'f', 120, 3000, '92.08127116436572024000', '32.67813267813267813300', '3.43638662222804', 'NORMAL'),
];

const quarter = (y: number, q: number, election: 't' | 'f', votes: number, docs: number): string =>
  line(QUARTERS_HEADER, { year: y, quarter: q, is_election_year: election, total_ballots: votes, documents_produced: docs });

const QUARTERS = [
  quarter(2022, 4, 't', 30, 2500),
  quarter(2026, 2, 't', 230, 300),
  quarter(2019, 1, 'f', 150, 500),
  quarter(2022, 1, 't', 220, 480),
  quarter(2026, 1, 't', 210, 470),
  quarter(2018, 4, 't', 50, 3100),
  quarter(2022, 2, 't', 420, 360),
];

let ciaDir: string;
let outDir: string;

function writeExport(file: string, header: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...lines].join('\n')}\n`, 'utf8');
}

function writeSources(autumnsHeader: string = AUTUMNS_HEADER): void {
  writeExport(PRE_ELECTION_EXPORTS.autumns, autumnsHeader, AUTUMNS);
  writeExport(PRE_ELECTION_EXPORTS.quarters, QUARTERS_HEADER, QUARTERS);
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'pre-election-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Pre-election builder module', () => {
  it('is found in modules/ by file pattern and writes its 2 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('pre-election');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(Object.values(PRE_ELECTION_OUTPUTS).sort());
    expect(Object.values(PRE_ELECTION_OUTPUTS).sort()).toEqual(['pre-election-autumns.csv', 'pre-election-quarters.csv']);
  });

  it('writes every autumn\'s votes, documents, attendance, usual values, changes and how unusual, sorted by year, election years marked', () => {
    build();
    expect(lines(PRE_ELECTION_OUTPUTS.autumns)).toEqual([
      'year,election_year,votes,documents,attendance,usual_votes,usual_documents,votes_change,documents_change,how_unusual',
      '2018,yes,50,3100,93.15,90.44,2900.33,-44.72,6.88,NOTABLE',
      '2019,no,120,3000,92.08,90.44,2900.33,32.68,3.44,NORMAL',
      '2022,yes,30,2500,85.19,90.44,2900.33,-66.83,-13.8,ELEVATED',
      '2023,no,40,2500,84.93,90.44,2900.33,-55.77,-13.8,ELEVATED',
    ]);
  });

  it('writes the quarters of election years only, sorted by year and quarter', () => {
    build();
    expect(lines(PRE_ELECTION_OUTPUTS.quarters)).toEqual([
      'year,quarter,votes,documents',
      '2018,4,50,3100',
      '2022,1,220,480',
      '2022,2,420,360',
      '2022,4,30,2500',
      '2026,1,210,470',
      '2026,2,230,300',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(AUTUMNS_HEADER.replace(',activity_classification', ',classification'));
    expect(build).toThrow(PRE_ELECTION_EXPORTS.autumns);
    expect(build).toThrow('missing column "activity_classification"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of Object.values(PRE_ELECTION_OUTPUTS)) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates the autumns with the end of the newest October–December and the quarters with the end of the newest quarter', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[PRE_ELECTION_OUTPUTS.autumns]).toEqual({ asOf: '2023-12-31', source: PRE_ELECTION_EXPORTS.autumns, rule: 'newest-record' });
    expect(dates[PRE_ELECTION_OUTPUTS.quarters]).toEqual({ asOf: '2026-06-30', source: PRE_ELECTION_EXPORTS.quarters, rule: 'newest-record' });
  });

  it('does not invent an autumn for an election year the autumn export has no row for (2026)', () => {
    build();
    const years = lines(PRE_ELECTION_OUTPUTS.autumns).slice(1).map((row) => row.split(',')[0]);
    expect(years).not.toContain('2026');
    expect(lines(PRE_ELECTION_OUTPUTS.quarters).some((row) => row.startsWith('2026,'))).toBe(true);
  });
});
