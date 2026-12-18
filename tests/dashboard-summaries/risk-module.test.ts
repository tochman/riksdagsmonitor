/**
 * @file tests/dashboard-summaries/risk-module.test.ts
 * @description The Risk builder module (US-0106 U17, US16.1, AC16.1.3):
 * found in `modules/` by file pattern, it writes `risk-members.csv`, one row
 * per member in the member risk summary, serving members and substitutes
 * alike, with the export's risk score and level, the five named kinds of
 * warning and the total. A member is serving when the export's `status` is
 * `Tjänstgörande riksdagsledamot`; the profile flag follows the profile index
 * rule (`active_parliament = t` in the member export). Person ids stay text,
 * a record the build cannot use fails it, naming the person id, and the file
 * is checked against the 1 MB limit and dated in `data-dates.json` by the
 * newest warning. Fixtures use the exports' real column names and made-up
 * people.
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
import { RISK_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/risk.js';
import { RISK_EXPORTS as EXPORTS } from '../../src/browser/dashboard-views/summaries/risk.js';

const NOW = new Date('2026-12-11T12:00:00Z');

const RISK_HEADER = 'person_id,first_name,last_name,party,status,total_violations,latest_violation_date,absenteeism_violations,'
  + 'effectiveness_violations,discipline_violations,productivity_violations,collaboration_violations,annual_absence_rate,'
  + 'annual_rebel_rate,annual_vote_count,documents_last_year,risk_score,risk_level,risk_assessment';

/**
 * A serving member, an available substitute, a serving substitute (not a
 * serving member, so no profile), and a member for no party with an id of 12
 * digits whose named kinds (8) do not add up to the total (9).
 */
const RISK = [
  '0100000000001,Anna,Ett,S,Tjänstgörande riksdagsledamot,6,2026-08-29 00:00:00,3,1,1,0,0,20.08,0.00,971,0,28.02,MEDIUM,Moderate risk - monitor',
  '0100000000002,Bo,Två,M,Tillgänglig ersättare,0,,0,0,0,0,0,10.81,0.00,37,0,13.24,LOW,Low risk - performing',
  '023001325318,Cecilia,Tre,-,Tjänstgörande riksdagsledamot,9,2026-08-01 00:00:00,5,1,2,0,0,40.10,2.00,971,0,47.31,HIGH,High risk - review',
  '0100000000004,Dan,Fyra,MP,Tjänstgörande ersättare,1,2026-07-15 00:00:00,0,1,0,0,0,5.00,0.00,120,0,10,LOW,Low risk - performing',
];

const MEMBERS_HEADER = 'person_id,first_name,last_name,party,total_days_served_parliament,active_parliament';

/** The member export: Anna and Cecilia serve now and have a profile page; Bo served before; Eva is not in the risk summary. */
const MEMBERS = [
  '0100000000001,Anna,Ett,S,1434,t',
  '0100000000002,Bo,Två,M,524,f',
  '023001325318,Cecilia,Tre,-,3000,t',
  '0100000000005,Eva,Fem,MP,100,t',
];

const OUT_HEADER = 'person_id,name,party,serving,score,level,absence,effectiveness,discipline,productivity,collaboration,total,profile';

let ciaDir: string;
let outDir: string;

function write(file: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join('\n')}\n`, 'utf8');
}

function writeSources(risk: readonly string[] = RISK, riskHeader = RISK_HEADER, membersHeader = MEMBERS_HEADER): void {
  write(EXPORTS.risk, [riskHeader, ...risk]);
  write(EXPORTS.members, [membersHeader, ...MEMBERS]);
}

/** The written file's lines, header first. */
function lines(): string[] {
  return readFileSync(join(outDir, RISK_OUTPUTS.members), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'risk-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Risk builder module', () => {
  it('is found in modules/ by file pattern and writes its one file', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('risk');
    expect(build().map((w) => w.file)).toEqual(['risk-members.csv']);
    expect(Object.values(RISK_OUTPUTS)).toEqual(['risk-members.csv']);
  });

  it('holds every member in the export, serving and substitutes, with score, level, the five kinds of warning and the total', () => {
    build();
    expect(lines()).toEqual([
      OUT_HEADER,
      '0100000000001,Anna Ett,S,yes,28.02,MEDIUM,3,1,1,0,0,6,yes',
      '0100000000002,Bo Två,M,no,13.24,LOW,0,0,0,0,0,0,no',
      '0100000000004,Dan Fyra,MP,no,10,LOW,0,1,0,0,0,1,no',
      '023001325318,Cecilia Tre,-,yes,47.31,HIGH,5,1,2,0,0,9,yes',
    ]);
  });

  it('takes the serving flag from status, and the profile flag from the profile index rule', () => {
    build();
    const flags = lines().slice(1).map((row) => { const cells = row.split(','); return [cells[0], cells[3], cells.at(-1)]; });
    expect(flags).toEqual([
      ['0100000000001', 'yes', 'yes'],
      // An available substitute, and a serving substitute: neither is a serving member, and neither has a profile page.
      ['0100000000002', 'no', 'no'],
      ['0100000000004', 'no', 'no'],
      ['023001325318', 'yes', 'yes'],
    ]);
  });

  it('keeps each person id as text with its leading zero and its length', () => {
    build();
    const ids = lines().slice(1).map((row) => row.split(',')[0]);
    expect(ids.every((id) => id!.startsWith('0'))).toBe(true);
    expect(ids[3]).toBe('023001325318');
    expect(ids[3]).toHaveLength(12);
  });

  it('keeps a member at the minimal level, the export’s lowest', () => {
    writeSources([...RISK, '0100000000009,Ny,Minimal,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,3.5,MINIMAL,x']);
    build();
    expect(lines().some((row) => row.startsWith('0100000000009,') && row.includes(',MINIMAL,'))).toBe(true);
  });

  it('fails the build on a bad record, naming the person id', () => {
    writeSources([...RISK, ',Ny,Utan,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,12,LOW,x']);
    expect(build).toThrow(/\(no person id\)/);
    writeSources([...RISK, 'X123,Bad,Id,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,12,LOW,x']);
    expect(build).toThrow(/X123.*not a person id/);
    writeSources([...RISK, '0100000000009,Hög,Poäng,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,101,HIGH,x']);
    expect(build).toThrow(/0100000000009.*score "101" is not between 0 and 100/);
    writeSources([...RISK, '0100000000009,Ingen,Poäng,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,,LOW,x']);
    expect(build).toThrow(/0100000000009.*score "" is not between 0 and 100/);
    writeSources([...RISK, '0100000000009,Ny,Nivå,S,Tjänstgörande riksdagsledamot,0,,0,0,0,0,0,1,0,1,0,12,CRITICAL,x']);
    expect(build).toThrow(/0100000000009.*unknown risk level "CRITICAL"/);
    writeSources([...RISK, '0100000000002,Bo,Två,M,Tillgänglig ersättare,0,,0,0,0,0,0,10.81,0.00,37,0,13.24,LOW,x']);
    expect(build).toThrow(/0100000000002.*listed more than once/);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(RISK, RISK_HEADER.replace('risk_level', 'level'));
    expect(build).toThrow(EXPORTS.risk);
    expect(build).toThrow('missing column "risk_level"');
    writeSources(RISK, RISK_HEADER, MEMBERS_HEADER.replace('active_parliament', 'active'));
    expect(build).toThrow(EXPORTS.members);
    expect(build).toThrow('missing column "active_parliament"');
  });

  it('keeps the file under 1 MB', () => {
    const written = build();
    expect(written).toHaveLength(1);
    expect(written[0]!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    expect(written[0]!.rows).toBe(4);
  });

  it('dates the file in data-dates.json by the newest warning in the export', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[RISK_OUTPUTS.members]).toEqual({ asOf: '2026-08-29', source: EXPORTS.risk, rule: 'newest-record' });
  });

  it('gives the same file from the same export: no value is random (AC16.1.3)', () => {
    build();
    const first = readFileSync(join(outDir, RISK_OUTPUTS.members), 'utf8');
    build();
    expect(readFileSync(join(outDir, RISK_OUTPUTS.members), 'utf8')).toBe(first);
  });
});
