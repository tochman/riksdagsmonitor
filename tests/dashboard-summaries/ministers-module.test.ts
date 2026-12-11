/**
 * @file tests/dashboard-summaries/ministers-module.test.ts
 * @description The Ministers builder module (US-0106 U11, US10.1, US10.2,
 * AC10.1.1, AC10.2.3–AC10.2.5): found in `modules/` by file pattern, it
 * writes three prepared files. `ministers-bills.csv` holds the government
 * bills (the export's `propositions`) each ministry sent in each full year,
 * with its share of the year's total; a year is full when the ministry
 * export's oldest document that year is from January and its newest from
 * December. `ministers-people.csv` holds every post a minister held in the
 * full years, and every current post, with the bills each minister has put
 * to the Riksdag as a minister and the profile flag. `ministers-history.csv`
 * holds the ministry rows of the annual documents export from 2015 to the
 * newest full year. Each file is checked against the 1 MB limit and dated in
 * `data-dates.json`. Fixtures use the exports' real column names and made-up
 * counts.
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
import { MINISTERS_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/ministers.js';
import { MINISTERS_EXPORTS as EXPORTS } from '../../src/browser/dashboard-views/summaries/ministers.js';

const NOW = new Date('2026-12-10T12:00:00Z');

const MATRIX_HEADER = 'ministry_name,year,documents_produced,propositions,government_bills,unique_contributors,performance_assessment';

/** Bills per ministry and year; `documents_produced` is one more and `government_bills` is 0, so only `propositions` is read. */
const BILLS: readonly (readonly [string, number, number])[] = [
  ['Finansdepartementet', 2026, 20],
  ['Finansdepartementet', 2025, 50],
  ['Justitiedepartementet', 2025, 30],
  ['Socialdepartementet', 2025, 10],
  ['Kulturdepartementet', 2025, 5],
  ['Arbetsmarknadsdepartementet', 2025, 5],
  ['Justitiedepartementet', 2024, 40],
  ['Finansdepartementet', 2024, 40],
  ['Socialdepartementet', 2024, 20],
  ['Finansdepartementet', 2023, 10],
];

const MATRIX = [MATRIX_HEADER, ...BILLS.map(([ministry, year, bills]) => `${ministry},${year},${bills + 1},${bills},0,5,Standard ministry performance`)];

const SPANS_HEADER = 'org_code,short_code,name,year,documents_produced,propositions,government_bills,unique_contributors,'
  + 'earliest_document,latest_document,median_documents,avg_documents,p25_documents,p75_documents,pct_vs_average,'
  + 'productivity_quartile,performance_assessment';

/** Each year's oldest and newest document: 2023 starts in September, 2026 ends in June. */
const SPANS = [
  SPANS_HEADER,
  'Fi,Fi,Finansdepartementet,2023,11,10,0,5,2023-09-05,2023-12-21,9,9,6,17,0,TOP_QUARTILE,High-performing ministry',
  'Fi,Fi,Finansdepartementet,2024,41,40,0,5,2024-02-01,2024-12-23,9,9,6,17,0,TOP_QUARTILE,High-performing ministry',
  'Ju,Ju,Justitiedepartementet,2024,41,40,0,5,2024-01-03,2024-11-30,9,9,6,17,0,TOP_QUARTILE,High-performing ministry',
  'Fi,Fi,Finansdepartementet,2025,51,50,0,5,2025-01-07,2025-12-17,9,9,6,17,0,TOP_QUARTILE,High-performing ministry',
  'Fi,Fi,Finansdepartementet,2026,21,20,0,5,2026-01-20,2026-06-30,9,9,6,17,0,TOP_QUARTILE,High-performing ministry',
];

const ROLES_HEADER = 'role_id,detail,role_code,first_name,last_name,from_date,to_date,person_id,party,total_days_served,active,'
  + 'total_documents,documents_last_year,total_propositions,total_government_bills,activity_level,role_type';

const ROLES = [
  // Current ministers; the second has an earlier post in the same ministry, the third an id of 12 digits.
  '1,Finansdepartementet,Finansminister,Anna,Ett,2024-09-10,2026-10-02,0100000000001,M,719,t,400,52,169,43,Very High,Minister of State',
  '2,Socialdepartementet,Socialtjänstminister,Camilla,Två,2025-09-09,2026-10-02,0781623040415,M,355,t,409,8,17,2,Low,Minister of State',
  '3,Socialdepartementet,Statsråd,Camilla,Två,2024-09-10,2025-06-27,0781623040415,M,290,f,409,8,17,2,Low,Minister of State',
  '4,Kulturdepartementet,"Gymnasie-, högskole- och kulturminister",Parisa,Tre,2025-09-09,2026-10-02,023001325318,L,355,t,11,2,11,2,Low,Minister of State',
  // A past minister who held a post in 2024 and 2025.
  '5,Socialdepartementet,Statsråd,Acko,Fyra,2022-10-18,2025-09-07,0796071663617,KD,1055,f,136,0,20,7,Inactive,Minister of State',
  // Posts before the full years, one in a ministry that no longer exists: left out, never checked.
  '6,Miljödepartementet,Statsråd,Per,Fem,2014-10-03,2019-01-21,0100000000006,MP,1571,f,5,0,5,3,Inactive,Minister of State',
  '7,Jordbruksdepartementet,Jordbruksminister,Karl,Sex,1991-10-04,1994-10-03,0100000000007,M,1095,f,1,0,1,0,Inactive,Minister of State',
];

const HISTORY = [
  'year,committee,doc_count',
  '2014,Finansdepartementet,23',
  '2015,Finansdepartementet,71',
  '2015,Miljö- och energidepartementet,12',
  '2015,FiU,120',
  '2015,kamm,4',
  '2019,Infrastrukturdepartementet,9',
  '2025,Finansdepartementet,50',
  '2026,Finansdepartementet,20',
];

let ciaDir: string;
let outDir: string;

function write(file: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join('\n')}\n`, 'utf8');
}

function writeSources(roles: readonly string[] = ROLES, matrix: readonly string[] = MATRIX): void {
  write(EXPORTS.bills, matrix);
  write(EXPORTS.spans, SPANS);
  write(EXPORTS.roles, [ROLES_HEADER, ...roles]);
  write(EXPORTS.history, HISTORY);
}

/** A written file's lines, header first. */
function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'ministers-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Ministers builder module', () => {
  it('is found in modules/ by file pattern and writes its 3 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('ministers');
    const files = ['ministers-bills.csv', 'ministers-history.csv', 'ministers-people.csv'];
    expect(build().map((w) => w.file).sort()).toEqual(files);
    expect(Object.values(MINISTERS_OUTPUTS).sort()).toEqual(files);
  });

  it('holds the bills of the full years only, from propositions, with each ministry\'s share, most first and equal counts by name', () => {
    build();
    expect(lines(MINISTERS_OUTPUTS.bills)).toEqual([
      'year,ministry,bills,share',
      '2024,Finansdepartementet,40,40',
      '2024,Justitiedepartementet,40,40',
      '2024,Socialdepartementet,20,20',
      '2025,Finansdepartementet,50,50',
      '2025,Justitiedepartementet,30,30',
      '2025,Socialdepartementet,10,10',
      '2025,Arbetsmarknadsdepartementet,5,5',
      '2025,Kulturdepartementet,5,5',
    ]);
  });

  it('leaves out a year whose newest document is before December or whose oldest is after January', () => {
    // 2024 now starts in February: not a full year.
    write(EXPORTS.spans, SPANS.map((row) => row.replace('2024-01-03', '2024-02-03')));
    build();
    const years = new Set(lines(MINISTERS_OUTPUTS.bills).slice(1).map((row) => row.split(',')[0]));
    expect([...years]).toEqual(['2025']);
  });

  it('holds every post a minister held in a full year and every current post, with days, documents last year, bills as a minister and the profile flag', () => {
    build();
    expect(lines(MINISTERS_OUTPUTS.people)).toEqual([
      'person_id,name,title,party,ministry,from,to,active,days,documents_last_year,bills,profile',
      '0100000000001,Anna Ett,Finansminister,M,Finansdepartementet,2024-09-10,2026-10-02,yes,719,52,169,yes',
      '023001325318,Parisa Tre,"Gymnasie-, högskole- och kulturminister",L,Kulturdepartementet,2025-09-09,2026-10-02,yes,355,2,11,yes',
      '0781623040415,Camilla Två,Socialtjänstminister,M,Socialdepartementet,2025-09-09,2026-10-02,yes,355,8,17,yes',
      '0781623040415,Camilla Två,Statsråd,M,Socialdepartementet,2024-09-10,2025-06-27,no,290,8,17,yes',
      '0796071663617,Acko Fyra,Statsråd,KD,Socialdepartementet,2022-10-18,2025-09-07,no,1055,0,20,no',
    ]);
  });

  it('keeps each person id as text with its leading zero and its length (AC10.2.5)', () => {
    build();
    const ids = lines(MINISTERS_OUTPUTS.people).slice(1).map((row) => row.split(',')[0]);
    expect(ids).toEqual(['0100000000001', '023001325318', '0781623040415', '0781623040415', '0796071663617']);
    expect(ids.every((id) => id.startsWith('0'))).toBe(true);
    expect(ids[1]).toHaveLength(12);
  });

  it('fails the build on a bad minister record, naming the person id (AC10.2.4)', () => {
    writeSources([...ROLES, '8,Finansdepartementet,Statsråd,No,Id,2025-09-09,2026-10-02,,M,355,t,1,1,1,1,Low,Minister of State']);
    expect(build).toThrow(/\(no person id\)/);
    writeSources([...ROLES, '8,Finansdepartementet,Statsråd,Bad,Id,2025-09-09,2026-10-02,X123,M,355,t,1,1,1,1,Low,Minister of State']);
    expect(build).toThrow(/X123.*not a person id/);
    writeSources([...ROLES, '8,Tidsdepartementet,Statsråd,New,Ministry,2025-09-09,2026-10-02,0100000000008,M,355,t,1,1,1,1,Low,Minister of State']);
    expect(build).toThrow(/0100000000008.*unknown ministry "Tidsdepartementet"/);
  });

  it('holds the ministry rows of the annual documents export from 2015 to the newest full year, and no committee rows', () => {
    build();
    expect(lines(MINISTERS_OUTPUTS.history)).toEqual([
      'year,ministry,bills',
      '2015,Finansdepartementet,71',
      '2015,Miljö- och energidepartementet,12',
      '2019,Infrastrukturdepartementet,9',
      '2025,Finansdepartementet,50',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(ROLES, [MATRIX_HEADER.replace('propositions', 'bills'), ...MATRIX.slice(1)]);
    expect(build).toThrow(EXPORTS.bills);
    expect(build).toThrow('missing column "propositions"');
    writeSources();
    write(EXPORTS.roles, [ROLES_HEADER.replace('total_propositions', 'propositions'), ...ROLES]);
    expect(build).toThrow('missing column "total_propositions"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    expect(written).toHaveLength(3);
    for (const entry of written) expect(entry.bytes, entry.file).toBeLessThan(MAX_PREPARED_BYTES);
  });

  it('dates the bills and history files by the newest full year and the people file by the day the days in office run to', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[MINISTERS_OUTPUTS.bills]).toEqual({ asOf: '2025-12-31', source: EXPORTS.bills, rule: 'newest-full-year' });
    expect(dates[MINISTERS_OUTPUTS.history]).toEqual({ asOf: '2025-12-31', source: EXPORTS.history, rule: 'newest-full-year' });
    // 2025-09-09 + 355 days and 2024-09-10 + 719 days are both 30 August 2026.
    expect(dates[MINISTERS_OUTPUTS.people]).toEqual({ asOf: '2026-08-30', source: EXPORTS.roles, rule: 'days-served' });
  });

  it('fails the build on an unknown ministry in the annual documents export, so no bills are dropped silently', () => {
    write(EXPORTS.history, [...HISTORY, '2020,Tidsdepartementet,3']);
    expect(build).toThrow(/Tidsdepartementet/);
  });
});
