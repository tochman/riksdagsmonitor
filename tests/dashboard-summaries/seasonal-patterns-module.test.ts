/**
 * @file tests/dashboard-summaries/seasonal-patterns-module.test.ts
 * @description The Seasonal patterns builder module (US-0106 U15, US14.1,
 * AC14.1.1): found in `modules/` by file pattern, it writes one prepared
 * file, every quarter in the quarterly activity export (year, quarter, the
 * election-year mark, votes and documents), sorted by year and quarter. The
 * file is checked against the 1 MB limit and dated in `data-dates.json` with
 * the last day of the newest quarter. A quarter the export has no row for is
 * left out, never invented. Fixtures use the export's real column names; the
 * counts are made up.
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
import { SEASONAL_PATTERNS_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/seasonal-patterns.js';
import { SEASONAL_PATTERNS_EXPORTS } from '../../src/browser/dashboard-views/summaries/seasonal-patterns.js';

const NOW = new Date('2026-12-09T12:00:00Z');

const QUARTERS_HEADER = 'year,quarter,is_election_year,total_ballots,active_politicians,attendance_rate,documents_produced,'
  + 'q_baseline_ballots,q_stddev_ballots,ballot_z_score,q_baseline_docs,q_stddev_docs,doc_z_score,q_baseline_attendance,'
  + 'q_stddev_attendance,attendance_z_score,activity_classification';

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

const quarter = (y: number, q: number, election: 't' | 'f', votes: number, docs: number): string =>
  line(QUARTERS_HEADER, { year: y, quarter: q, is_election_year: election, total_ballots: votes, documents_produced: docs,
    q_baseline_ballots: '199.8888888888888889', activity_classification: 'NORMAL' });

/**
 * Out of order on purpose, as the real export is. 2024 has no July–September
 * row (no votes that summer); 2026 is an election year with January–June only.
 */
const QUARTERS = [
  quarter(2025, 4, 'f', 49, 3451),
  quarter(2026, 2, 't', 237, 308),
  quarter(2024, 1, 'f', 104, 210),
  quarter(2025, 1, 'f', 147, 246),
  quarter(2024, 4, 'f', 60, 2344),
  quarter(2025, 3, 'f', 2, 724),
  quarter(2026, 1, 't', 218, 476),
  quarter(2024, 2, 'f', 255, 181),
  quarter(2025, 2, 'f', 254, 196),
];

let ciaDir: string;
let outDir: string;

function writeExport(header: string = QUARTERS_HEADER): void {
  const path = join(ciaDir, SEASONAL_PATTERNS_EXPORTS.quarters);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...QUARTERS].join('\n')}\n`, 'utf8');
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'seasonal-patterns-module-'));
  outDir = join(ciaDir, 'summaries');
  writeExport();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Seasonal patterns builder module', () => {
  it('is found in modules/ by file pattern and writes its file', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('seasonal-patterns');
    const written = build();
    expect(written.map((w) => w.file)).toEqual([SEASONAL_PATTERNS_OUTPUTS.quarters]);
    expect(SEASONAL_PATTERNS_OUTPUTS.quarters).toBe('seasonal-quarters.csv');
  });

  it('writes every year\'s quarters with the election-year mark, votes and documents, sorted by year and quarter', () => {
    build();
    expect(lines(SEASONAL_PATTERNS_OUTPUTS.quarters)).toEqual([
      'year,quarter,election_year,votes,documents',
      '2024,1,no,104,210',
      '2024,2,no,255,181',
      '2024,4,no,60,2344',
      '2025,1,no,147,246',
      '2025,2,no,254,196',
      '2025,3,no,2,724',
      '2025,4,no,49,3451',
      '2026,1,yes,218,476',
      '2026,2,yes,237,308',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeExport(QUARTERS_HEADER.replace(',documents_produced,', ',documents,'));
    expect(build).toThrow(SEASONAL_PATTERNS_EXPORTS.quarters);
    expect(build).toThrow('missing column "documents_produced"');
  });

  it('keeps the file under 1 MB', () => {
    const written = build();
    const entry = written.find((w) => w.file === SEASONAL_PATTERNS_OUTPUTS.quarters);
    expect(entry).toBeDefined();
    expect(entry!.bytes).toBeGreaterThan(0);
    expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
  });

  it('dates the file with the last day of the newest quarter', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[SEASONAL_PATTERNS_OUTPUTS.quarters])
      .toEqual({ asOf: '2026-06-30', source: SEASONAL_PATTERNS_EXPORTS.quarters, rule: 'newest-record' });
  });

  it('does not invent a quarter the export has no row for (a July–September with no votes)', () => {
    build();
    const keys = lines(SEASONAL_PATTERNS_OUTPUTS.quarters).slice(1).map((row) => row.split(',').slice(0, 2).join('-'));
    expect(keys).not.toContain('2024-3');
    expect(keys).not.toContain('2026-3');
    expect(keys).toHaveLength(QUARTERS.length);
  });
});
