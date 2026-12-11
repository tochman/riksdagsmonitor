/**
 * @file tests/dashboard-summaries/parties-module.test.ts
 * @description The Parties builder module (US-0106 U8, US7.1, AC7.1.1):
 * found in `modules/` by file pattern, it writes two prepared files.
 * `parties-performance.csv` holds each party's votes held, votes won and
 * winning share per full year from the party performance export, with
 * whether the party held a minister post during the year (government roles
 * export). `parties-rebels.csv` holds, per party, the count of members who
 * voted against the party line and the members with the most such votes,
 * with whether each has a profile page. Each file is checked against the
 * 1 MB limit and dated in `data-dates.json`. Fixtures use the exports' real
 * column names and made-up people.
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
import { PARTIES_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/parties.js';
import { lastRefreshed } from '../../scripts/build-dashboard-summaries/sources.js';
import { PARTIES_EXPORTS as EXPORTS } from '../../src/browser/dashboard-views/summaries/parties.js';

const NOW = new Date('2026-12-08T12:00:00Z');

const PERFORMANCE = [
  'calendar_year,semester,party,total_ballots,ballots_won,participation_rate,total_votes,active_members',
  '2021,autumn,M,500,280,23.17,1000,70',
  '2021,autumn,MP,500,450,25.52,200,16',
  '2021,autumn,-,500,250,42.52,10,2',
  '2025,autumn,M,400,396,86.67,3000,68',
  '2025,autumn,MP,400,144,82.04,800,18',
  '2025,autumn,-,400,160,78.72,100,2',
  '2026,autumn,M,455,455,90.09,3000,67',
];

const REBELS_HEADER = 'person_id,first_name,last_name,party,total_rebellions,anomaly_classification';
const REBELS = [
  REBELS_HEADER,
  '0100000000001,Anna,Andersson,M,30,MODERATE_REBEL',
  '0100000000003,Cecilia,Ek,M,12,OCCASIONAL_REBEL',
  '0100000000002,Bo,Berg,M,12,OCCASIONAL_REBEL',
  '0100000000004,David,Dahl,M,5,OCCASIONAL_REBEL',
  '0100000000007,Gun,Noll,M,0,NONE',
  '0100000000005,Eva,Ström,MP,40,MODERATE_REBEL',
  '0100000000006,Fredrik,Fri,-,99,FREQUENT_REBEL',
];

const ROLES = [
  'role_id,detail,role_code,first_name,last_name,from_date,to_date,person_id,party,active,total_days_served',
  '1,Statsrådsberedningen,Statsminister,Ulf,Ett,2022-10-18,,0100000000010,M,t,800',
  '2,Finansdepartementet,Finansminister,Cecilia,Ek,2022-10-18,,0100000000003,M,t,800',
  '3,Miljödepartementet,Statsråd,Per,Två,2019-01-21,2021-11-30,0100000000011,MP,f,1000',
  '4,Finansdepartementet,Statssekreterare,Lena,Tre,2021-01-01,2021-12-31,0100000000012,M,f,365',
];

const MEMBERS = [
  'person_id,first_name,last_name,party,total_days_served_parliament,active_parliament',
  '0100000000001,Anna,Andersson,M,4000,t',
  '0100000000002,Bo,Berg,M,2000,f',
  '0100000000005,Eva,Ström,MP,3000,t',
];

let ciaDir: string;
let outDir: string;

function write(file: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join('\n')}\n`, 'utf8');
}

function writeSources(rebels: readonly string[] = REBELS): void {
  write(EXPORTS.performance, PERFORMANCE);
  write(EXPORTS.rebels, rebels);
  write(EXPORTS.roles, ROLES);
  write(EXPORTS.members, MEMBERS);
}

/** A written file's lines, header first. */
function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

const refreshed = (file: string): string | null => (file === EXPORTS.rebels ? '2026-08-30' : null);

function build(): void {
  buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule], refreshed });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'parties-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Parties builder module', () => {
  it('is found in modules/ by file pattern and writes its 2 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('parties');
    const written = buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule], refreshed });
    expect(written.map((w) => w.file).sort()).toEqual(['parties-performance.csv', 'parties-rebels.csv']);
    expect(Object.values(PARTIES_OUTPUTS).sort()).toEqual(['parties-performance.csv', 'parties-rebels.csv']);
  });

  it('holds each party\'s votes held, votes won and winning share per full year, with no "no party" row and no part year', () => {
    build();
    expect(lines(PARTIES_OUTPUTS.performance)).toEqual([
      'year,party,votes_held,votes_won,winning_share,participation,member_votes,members,in_government',
      '2021,M,500,280,56,23.17,1000,70,no',
      '2021,MP,500,450,90,25.52,200,16,yes',
      '2025,M,400,396,99,86.67,3000,68,yes',
      '2025,MP,400,144,36,82.04,800,18,no',
    ]);
  });

  it('counts each party in government in a year when it held a minister post during it, from the roles export', () => {
    build();
    const government = lines(PARTIES_OUTPUTS.performance).slice(1).map((row) => row.split(','))
      .map((cells) => `${cells[0]} ${cells[1]} ${cells.at(-1)}`);
    // MP left government on 30 November 2021, so it counts for 2021; a state secretary is not a minister.
    expect(government).toEqual(['2021 M no', '2021 MP yes', '2025 M yes', '2025 MP no']);
  });

  it('keeps the top 3 members per party by votes against the party, ties in name order, with a count row and the profile flag', () => {
    build();
    expect(lines(PARTIES_OUTPUTS.rebels)).toEqual([
      'party,kind,person_id,name,votes_against,has_profile',
      'M,count,,,4,',
      'M,member,0100000000001,Anna Andersson,30,yes',
      'M,member,0100000000002,Bo Berg,12,no',
      'M,member,0100000000003,Cecilia Ek,12,yes',
      'MP,count,,,1,',
      'MP,member,0100000000005,Eva Ström,40,yes',
    ]);
  });

  it('leaves out members under "no party"', () => {
    build();
    const rows = lines(PARTIES_OUTPUTS.rebels);
    expect(rows.some((row) => row.startsWith('-,'))).toBe(false);
    expect(rows.some((row) => row.includes('Fredrik'))).toBe(false);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources([REBELS_HEADER.replace('total_rebellions', 'rebellions'), ...REBELS.slice(1)]);
    expect(build).toThrow(EXPORTS.rebels);
    expect(build).toThrow('missing column "total_rebellions"');
  });

  it('keeps each file under 1 MB', () => {
    const written = buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule], refreshed });
    expect(written).toHaveLength(2);
    for (const entry of written) expect(entry.bytes, entry.file).toBeLessThan(MAX_PREPARED_BYTES);
  });

  it('dates the performance file by its newest full year and the rebels file by the export\'s last refresh', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[PARTIES_OUTPUTS.performance]).toEqual({ asOf: '2025-12-31', source: EXPORTS.performance, rule: 'newest-full-year' });
    expect(dates[PARTIES_OUTPUTS.rebels]).toEqual({ asOf: '2026-08-30', source: EXPORTS.rebels, rule: 'export-refreshed' });
    // Without a given reader, the refresh is the export's last commit in the repository, or the file's own date.
    expect(lastRefreshed(join(import.meta.dirname, '..', '..', 'cia-data', EXPORTS.rebels))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(lastRefreshed(join(ciaDir, 'no-such-file.csv'))).toBeNull();
  });
});
