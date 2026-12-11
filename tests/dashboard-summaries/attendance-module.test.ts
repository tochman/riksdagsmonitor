/**
 * @file tests/dashboard-summaries/attendance-module.test.ts
 * @description The Attendance builder modules (US-0106 U4, US3.1, AC3.1.3,
 * AC3.1.4): found in `modules/` by file pattern, they write two prepared
 * files. `attendance.csv` holds one row per party per full year of the
 * yearly party votes export, with the votes, the votes missed and the
 * present share, (votes − absent) / votes; the no-party row (`-`) and the
 * year not yet complete are left out. `attendance-members.csv` holds every
 * member of the member risk summary with the votes in the last year and the
 * present share, 100 − the absence rate. Each file is checked against the
 * 1 MB limit and dated in `data-dates.json`: the end of the newest full year,
 * and the newest `latest_violation_date`. Fixtures use the exports' real
 * column names; the names and counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DASHBOARD_SUMMARY_SOURCES as SOURCES,
  DATA_DATES_FILE,
  MAX_PREPARED_BYTES,
  SUMMARY_MODULES,
  SUMMARY_OUTPUTS,
  buildDashboardSummaries,
  type DataDatesFile,
} from '../../scripts/build-dashboard-summaries.js';
import { summaryModule as partiesModule } from '../../scripts/build-dashboard-summaries/modules/attendance.js';
import { summaryModule as membersModule } from '../../scripts/build-dashboard-summaries/modules/attendance-members.js';

const NOW = new Date('2026-12-09T12:00:00Z');

const PARTIES_HEADER = 'year,party,vote_count,yes_votes,no_votes,absent';
const MEMBERS_HEADER = 'person_id,first_name,last_name,party,status,total_violations,latest_violation_date,'
  + 'absenteeism_violations,effectiveness_violations,discipline_violations,productivity_violations,'
  + 'collaboration_violations,annual_absence_rate,annual_rebel_rate,annual_vote_count,documents_last_year,'
  + 'risk_score,risk_level,risk_assessment';

/** Out of order on purpose; a no-party row, a party with no votes and the current, incomplete year. */
const PARTY_YEARS = [
  '2026,S,500,300,150,50',
  '2025,S,2000,1100,600,300',
  '2025,C,300,150,103,47',
  '2025,-,40,20,12,8',
  '2025,KD,0,0,0,0',
  '2024,M,800,400,200,200',
  '2025,M,1000,700,180,120',
  '2024,S,1000,500,400,100',
];

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

const member = (id: string, first: string, last: string, party: string, date: string, absence: string, votes: string): string =>
  line(MEMBERS_HEADER, {
    person_id: id, first_name: first, last_name: last, party, status: 'Tjänstgörande riksdagsledamot',
    latest_violation_date: date, annual_absence_rate: absence, annual_vote_count: votes,
  });

/** Out of order on purpose; a substitute with no votes in the last year and no violation date. */
const MEMBERS = [
  member('0100000000002', 'Bo', 'Ågren', 'M', '2026-05-01 00:00:00', '20.08', '971'),
  member('0100000000003', 'Cecilia', 'Berg', '-', '', '0', '0'),
  member('0100000000001', 'Anna', 'Andersson', 'S', '2026-08-29 00:00:00', '10.81', '37'),
];

let ciaDir: string;
let outDir: string;

function writeExport(file: string, header: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...lines].join('\n')}\n`, 'utf8');
}

function writeSources(partiesHeader: string = PARTIES_HEADER, membersHeader: string = MEMBERS_HEADER): void {
  writeExport(SOURCES.partyVotes, partiesHeader, PARTY_YEARS);
  writeExport(SOURCES.riskSummary, membersHeader, MEMBERS);
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [partiesModule, membersModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'attendance-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Attendance builder modules', () => {
  it('are found in modules/ by file pattern and each writes its file', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toEqual(expect.arrayContaining(['attendance', 'attendance-members']));
    expect(partiesModule.build).toBeTypeOf('function');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(['attendance-members.csv', 'attendance.csv']);
    expect([SUMMARY_OUTPUTS.attendance, SUMMARY_OUTPUTS.attendanceMembers]).toEqual(['attendance.csv', 'attendance-members.csv']);
  });

  it('writes one row per party per full year, with the present share as (votes − absent) / votes, sorted by year and party', () => {
    build();
    expect(lines(SUMMARY_OUTPUTS.attendance)).toEqual([
      'year,party,votes,absent,present_share',
      '2024,M,800,200,75',
      '2024,S,1000,100,90',
      '2025,C,300,47,84.3333',
      '2025,KD,0,0,',
      '2025,M,1000,120,88',
      '2025,S,2000,300,85',
    ]);
  });

  it('leaves out the no-party row and the year that is not complete yet', () => {
    build();
    const rows = lines(SUMMARY_OUTPUTS.attendance).slice(1).map((row) => row.split(','));
    expect(rows.map((row) => row[1])).not.toContain('-');
    expect(rows.map((row) => row[0])).not.toContain('2026');
    // A year later, 2026 is complete and kept.
    buildDashboardSummaries({ ciaDir, outDir, now: new Date('2027-01-02T00:00:00Z'), modules: [partiesModule] });
    expect(lines(SUMMARY_OUTPUTS.attendance)).toContain('2026,S,500,50,90');
  });

  it('writes every member of the risk summary with the votes in the last year and the present share, 100 − the absence rate', () => {
    build();
    expect(lines(SUMMARY_OUTPUTS.attendanceMembers)).toEqual([
      'person_id,first_name,last_name,party,votes,present_share',
      '0100000000001,Anna,Andersson,S,37,89.19',
      '0100000000002,Bo,Ågren,M,971,79.92',
      '0100000000003,Cecilia,Berg,-,0,',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(PARTIES_HEADER.replace(',absent', ',missed'));
    expect(build).toThrow(SOURCES.partyVotes);
    expect(build).toThrow('missing column "absent"');
    writeSources(PARTIES_HEADER, MEMBERS_HEADER.replace(',annual_vote_count,', ',votes,'));
    expect(build).toThrow(SOURCES.riskSummary);
    expect(build).toThrow('missing column "annual_vote_count"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of [SUMMARY_OUTPUTS.attendance, SUMMARY_OUTPUTS.attendanceMembers]) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates the party file with the end of the newest full year and the member file with the newest violation date', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[SUMMARY_OUTPUTS.attendance]).toEqual({ asOf: '2025-12-31', source: SOURCES.partyVotes, rule: 'newest-full-year' });
    expect(dates[SUMMARY_OUTPUTS.attendanceMembers]).toEqual({ asOf: '2026-08-29', source: SOURCES.riskSummary, rule: 'newest-record' });
  });
});
