/**
 * @file tests/dashboard-summaries/election-cycle-module.test.ts
 * @description The Election cycle builder module (US-0106 U13, US12.1,
 * AC12.1.1): found in `modules/` by file pattern, it writes two prepared
 * files: the yearly figures (votes, documents, motions, government bills,
 * attendance and how many months of the year the data holds) and each
 * party's winning share per half-year, the plain mean of the half-year's
 * quarters. Each file is checked against the 1 MB limit and dated in
 * `data-dates.json` with the end of the newest quarter in the quarterly
 * activity export. Fixtures use the exports' real column names; the counts
 * are made up, and party codes are public bodies.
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
import { ELECTION_CYCLE_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/election-cycle.js';
import { ELECTION_CYCLE_EXPORTS } from '../../src/browser/dashboard-views/summaries/election-cycle.js';

const NOW = new Date('2026-12-08T12:00:00Z');

const YEARS_HEADER = 'year,is_election_year,total_ballots,active_politicians,attendance_rate,avg_yes_rate,avg_no_rate,'
  + 'avg_abstain_rate,documents_produced,motions_filed,proposals_filed,election_median_ballots,election_avg_ballots,'
  + 'election_stddev_ballots,midterm_avg_ballots,election_median_docs,election_avg_docs,midterm_avg_docs,'
  + 'election_median_motions,election_avg_motions,midterm_avg_motions,election_avg_attendance,midterm_avg_attendance,'
  + 'ballot_z_score,document_z_score,motion_z_score,attendance_z_score,nearest_election_year,years_from_election,'
  + 'election_proximity,rank_by_ballots,rank_by_documents,rank_by_attendance';
const QUARTERS_HEADER = 'year,quarter,is_election_year,total_ballots,active_politicians,attendance_rate,documents_produced,'
  + 'q_baseline_ballots,q_stddev_ballots,ballot_z_score,q_baseline_docs,q_stddev_docs,doc_z_score,q_baseline_attendance,'
  + 'q_stddev_attendance,attendance_z_score,activity_classification';
const PARTIES_HEADER = 'party,year,quarter,documents_produced,motions_count,active_members,avg_win_rate,effectiveness_assessment';

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

const year = (y: number, votes: number, docs: number, motions: number, bills: number, attendance: string): string =>
  line(YEARS_HEADER, { year: y, total_ballots: votes, documents_produced: docs, motions_filed: motions, proposals_filed: bills, attendance_rate: attendance });

/** Out of year order on purpose, as the real export is. */
const YEARS = [
  year(2025, 452, 4617, 4020, 217, '85.29'),
  year(2021, 557, 5185, 4568, 247, '23.52'),
  year(2026, 455, 785, 334, 208, '89.37'),
  year(2023, 390, 3395, 2887, 187, '86.10'),
];

const QUARTERS = [[2025, 1], [2025, 2], [2025, 3], [2025, 4], [2026, 2], [2026, 1]]
  .map(([y, q]) => line(QUARTERS_HEADER, { year: y!, quarter: q!, total_ballots: 100 }));

const party = (code: string, y: number, q: number, rate: string): string =>
  line(PARTIES_HEADER, { party: code, year: y, quarter: q, avg_win_rate: rate });

const PARTIES = [
  party('M', 2023, 3, '88.24'),
  party('M', 2023, 4, '85.78'),
  party('M', 2024, 1, '85.73'),
  party('M', 2024, 2, '85.99'),
  party('MP', 2025, 3, '0.00'),
  party('MP', 2025, 4, '37.38'),
  party('MP', 2026, 1, '30.40'),
  party('-', 2023, 3, '100.00'),
];

let ciaDir: string;
let outDir: string;

function writeExport(file: string, header: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...lines].join('\n')}\n`, 'utf8');
}

function writeSources(yearsHeader: string = YEARS_HEADER): void {
  writeExport(ELECTION_CYCLE_EXPORTS.years, yearsHeader, YEARS);
  writeExport(ELECTION_CYCLE_EXPORTS.quarters, QUARTERS_HEADER, QUARTERS);
  writeExport(ELECTION_CYCLE_EXPORTS.parties, PARTIES_HEADER, PARTIES);
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'election-cycle-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Election cycle builder module', () => {
  it('is found in modules/ by file pattern and writes its 2 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('election-cycle');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(Object.values(ELECTION_CYCLE_OUTPUTS).sort());
    expect(Object.values(ELECTION_CYCLE_OUTPUTS).sort()).toEqual(['election-cycle-party-halves.csv', 'election-cycle-years.csv']);
  });

  it('writes votes, documents, motions, government bills and attendance per year, sorted by year, with the months each year holds', () => {
    build();
    expect(lines(ELECTION_CYCLE_OUTPUTS.years)).toEqual([
      'year,votes,documents,motions,government_bills,attendance,months',
      '2021,557,5185,4568,247,23.52,12',
      '2023,390,3395,2887,187,86.1,12',
      '2025,452,4617,4020,217,85.29,12',
      '2026,455,785,334,208,89.37,6',
    ]);
  });

  it('gives each party the plain mean of its quarters\' winning share per half-year, leaving out members outside a party', () => {
    build();
    const rows = lines(ELECTION_CYCLE_OUTPUTS.parties);
    expect(rows[0]).toBe('party,year,half,win_share,quarters');
    expect(rows.slice(1, 4)).toEqual(['M,2023,2,87.01,2', 'M,2024,1,85.86,2', 'MP,2025,2,18.69,2']);
    expect(rows.some((row) => row.startsWith('-,'))).toBe(false);
  });

  it('keeps a half-year with one quarter, marked as one quarter', () => {
    build();
    expect(lines(ELECTION_CYCLE_OUTPUTS.parties).at(-1)).toBe('MP,2026,1,30.4,1');
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(YEARS_HEADER.replace(',proposals_filed,', ',bills_filed,'));
    expect(build).toThrow(ELECTION_CYCLE_EXPORTS.years);
    expect(build).toThrow('missing column "proposals_filed"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of Object.values(ELECTION_CYCLE_OUTPUTS)) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates both files with the end of the newest quarter in the quarterly activity export', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    const expected = { asOf: '2026-06-30', source: ELECTION_CYCLE_EXPORTS.quarters, rule: 'newest-record' };
    expect(dates[ELECTION_CYCLE_OUTPUTS.years]).toEqual(expected);
    expect(dates[ELECTION_CYCLE_OUTPUTS.parties]).toEqual(expected);
  });
});
