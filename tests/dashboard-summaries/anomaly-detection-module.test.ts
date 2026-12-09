/**
 * @file tests/dashboard-summaries/anomaly-detection-module.test.ts
 * @description The Anomaly detection builder module (US-0106 U16, US15.1,
 * AC15.1.1): found in `modules/` by file pattern, it writes two prepared
 * files. `anomaly-quarters.csv` holds every row of the anomaly export (the
 * quarters the export marks as notable) with its kind, votes, a usual
 * quarter's votes, documents, attendance, the three distances from normal and
 * the largest. `anomaly-timeline.csv` holds every quarter of the quarterly
 * export with the three distances and the largest by size. Each file is
 * checked against the 1 MB limit and dated in `data-dates.json` with the last
 * day of its newest quarter. A quarter an export has no row for is left out,
 * never invented. Fixtures use the exports' real column names; the counts
 * and distances are made up.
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
import { ANOMALY_DETECTION_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/anomaly-detection.js';
import { ANOMALY_DETECTION_EXPORTS } from '../../src/browser/dashboard-views/summaries/anomaly-detection.js';

const NOW = new Date('2026-12-09T12:00:00Z');

const QUARTERS_HEADER = 'year,quarter,is_election_year,total_ballots,active_politicians,attendance_rate,documents_produced,'
  + 'q_baseline_ballots,q_stddev_ballots,ballot_z_score,q_baseline_docs,q_stddev_docs,doc_z_score,q_baseline_attendance,'
  + 'q_stddev_attendance,attendance_z_score,activity_classification';
const ANOMALY_HEADER = `${QUARTERS_HEADER},quarter_label,parliamentary_period,anomaly_type,anomaly_direction,max_z_score,anomaly_severity`;

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

interface QuarterCells {
  readonly y: number;
  readonly q: number;
  readonly votes: number;
  readonly docs: number;
  readonly attendance: string;
  readonly z: readonly [string, string, string];
}

const quarterCells = ({ y, q, votes, docs, attendance, z }: QuarterCells): Record<string, string | number> => ({
  year: y, quarter: q, total_ballots: votes, documents_produced: docs, attendance_rate: attendance,
  ballot_z_score: z[0], doc_z_score: z[1], attendance_z_score: z[2], activity_classification: 'NORMAL',
});

const anomaly = (cells: QuarterCells, usual: string, kind: string, max: string): string =>
  line(ANOMALY_HEADER, { ...quarterCells(cells), q_baseline_ballots: usual, anomaly_type: kind, max_z_score: max });

const quarter = (cells: QuarterCells): string => line(QUARTERS_HEADER, quarterCells(cells));

/** Out of order on purpose, as the real export is; no 2026 April–June row, which the export has not marked yet. */
const ANOMALIES = [
  anomaly({ y: 2026, q: 1, votes: 210, docs: 470, attendance: '85.34081648747404116600', z: ['2.2035806839528529', '1.8406192215338408', '0.2911874880948582'] },
    '141.4444444444444444', 'BALLOT_ANOMALY', '2.2035806839528529'),
  anomaly({ y: 2020, q: 4, votes: 60, docs: 3000, attendance: '15.86044159784257542600', z: ['-0.6854008961993076', '0.6056981019691919', '-3.9445070396907071'] },
    '93.2222222222222222', 'ATTENDANCE_ANOMALY', '3.9445070396907071'),
  anomaly({ y: 2003, q: 4, votes: 140, docs: 3700, attendance: '85.94210058294634917500', z: ['1.3526854691510564', '1.6941215512833136', '0.2164173953401981'] },
    '93.2222222222222222', 'NO_ANOMALY', '1.6941215512833136'),
];

/** Out of order on purpose; no 2024 July–September row (no activity that summer). */
const QUARTERS = [
  quarter({ y: 2026, q: 2, votes: 230, docs: 300, attendance: '93.07484917727563986300', z: ['0.5460025154283376', '0.7518046199764723', '0.6761035416563919'] }),
  quarter({ y: 2020, q: 4, votes: 60, docs: 3000, attendance: '15.86044159784257542600', z: ['-0.6854008961993076', '0.6056981019691919', '-3.9445070396907071'] }),
  quarter({ y: 2024, q: 4, votes: 50, docs: 2300, attendance: '84.5', z: ['-1.1', '-1.5', '0.1'] }),
  quarter({ y: 2024, q: 2, votes: 250, docs: 180, attendance: '86.25', z: ['0.75', '-0.4', '0.36'] }),
  quarter({ y: 2026, q: 1, votes: 210, docs: 470, attendance: '85.34081648747404116600', z: ['2.2035806839528529', '1.8406192215338408', '0.2911874880948582'] }),
];

let ciaDir: string;
let outDir: string;

function writeExport(file: string, header: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...lines].join('\n')}\n`, 'utf8');
}

function writeSources(anomalyHeader: string = ANOMALY_HEADER): void {
  writeExport(ANOMALY_DETECTION_EXPORTS.quarters, anomalyHeader, ANOMALIES);
  writeExport(ANOMALY_DETECTION_EXPORTS.timeline, QUARTERS_HEADER, QUARTERS);
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'anomaly-detection-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Anomaly detection builder module', () => {
  it('is found in modules/ by file pattern and writes its 2 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('anomaly-detection');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(Object.values(ANOMALY_DETECTION_OUTPUTS).sort());
    expect(Object.values(ANOMALY_DETECTION_OUTPUTS).sort()).toEqual(['anomaly-quarters.csv', 'anomaly-timeline.csv']);
  });

  it('writes every row of the anomaly export with its kind, values, usual votes, three distances and the largest, sorted by year and quarter', () => {
    build();
    expect(lines(ANOMALY_DETECTION_OUTPUTS.quarters)).toEqual([
      'year,quarter,kind,votes,usual_votes,documents,attendance,votes_distance,documents_distance,attendance_distance,largest_distance',
      '2003,4,NO_ANOMALY,140,93.22,3700,85.94,1.3527,1.6941,0.2164,1.6941',
      '2020,4,ATTENDANCE_ANOMALY,60,93.22,3000,15.86,-0.6854,0.6057,-3.9445,3.9445',
      '2026,1,BALLOT_ANOMALY,210,141.44,470,85.34,2.2036,1.8406,0.2912,2.2036',
    ]);
  });

  it('writes every quarter of the quarterly export with the three distances and the largest by size, sorted by year and quarter', () => {
    build();
    expect(lines(ANOMALY_DETECTION_OUTPUTS.timeline)).toEqual([
      'year,quarter,votes,documents,attendance,votes_distance,documents_distance,attendance_distance,largest_distance',
      '2020,4,60,3000,15.86,-0.6854,0.6057,-3.9445,3.9445',
      '2024,2,250,180,86.25,0.75,-0.4,0.36,0.75',
      '2024,4,50,2300,84.5,-1.1,-1.5,0.1,1.5',
      '2026,1,210,470,85.34,2.2036,1.8406,0.2912,2.2036',
      '2026,2,230,300,93.07,0.546,0.7518,0.6761,0.7518',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(ANOMALY_HEADER.replace(',anomaly_type,', ',type,'));
    expect(build).toThrow(ANOMALY_DETECTION_EXPORTS.quarters);
    expect(build).toThrow('missing column "anomaly_type"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of Object.values(ANOMALY_DETECTION_OUTPUTS)) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates each file with the last day of its newest quarter', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[ANOMALY_DETECTION_OUTPUTS.quarters]).toEqual({ asOf: '2026-03-31', source: ANOMALY_DETECTION_EXPORTS.quarters, rule: 'newest-record' });
    expect(dates[ANOMALY_DETECTION_OUTPUTS.timeline]).toEqual({ asOf: '2026-06-30', source: ANOMALY_DETECTION_EXPORTS.timeline, rule: 'newest-record' });
  });

  it('does not invent a quarter an export has no row for', () => {
    build();
    const key = (row: string): string => row.split(',').slice(0, 2).join(',');
    expect(lines(ANOMALY_DETECTION_OUTPUTS.timeline).slice(1).map(key)).not.toContain('2024,3');
    expect(lines(ANOMALY_DETECTION_OUTPUTS.quarters).slice(1).map(key)).not.toContain('2026,2');
  });
});
