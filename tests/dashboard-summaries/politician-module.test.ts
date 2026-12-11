/**
 * @file tests/dashboard-summaries/politician-module.test.ts
 * @description The Politician builder module (US-0106 U12, US11.1, US11.2,
 * AC11.1.1, AC11.1.2, AC11.2.2, AC11.2.6): found in `modules/` by file
 * pattern, it writes `politician-members.csv`, one row per serving member of
 * the Riksdag (`active_parliament = t`): documents from the member export,
 * and votes, absence and the rate of votes against the party line from the
 * member risk summary. A serving member who is not in the risk summary has
 * empty vote fields and `in_risk_summary = no`; the risk summary's own
 * `documents_last_year` (mostly 0) is never read. Person ids stay text, so
 * leading zeros and length are kept, and a record the build cannot use fails
 * it, naming the person id. The file is checked against the 1 MB limit and
 * dated in `data-dates.json` by the risk summary's newest record. Fixtures use
 * the exports' real column names and made-up people.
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
import { POLITICIAN_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/politician.js';
import { POLITICIAN_EXPORTS as EXPORTS } from '../../src/browser/dashboard-views/summaries/politician.js';

const NOW = new Date('2026-12-10T12:00:00Z');

const MEMBERS_HEADER = 'person_id,first_name,last_name,party,born_year,gender,total_days_served_parliament,active_parliament,'
  + 'total_documents,documents_last_year,last_document_date';

/**
 * Serving members (one with an id of 12 digits, one who sits for no party, two with
 * equal document counts) and two former members, whose rows are never checked.
 */
const MEMBERS = [
  '0100000000001,Anna,Ett,S,1970,KVINNA,1434,t,1881,205,2026-07-03',
  '0100000000002,Bo,Två,M,1965,MAN,524,t,774,192,2026-06-30',
  '023001325318,Cecilia,Tre,-,1980,KVINNA,3000,t,564,184,2026-06-12',
  '0100000000004,Dan,Fyra,MP,1975,MAN,2000,t,155,0,',
  '0100000000005,Eva,Fem,MP,1990,KVINNA,100,f,40,0,2018-01-31',
  ',No,Id,C,1980,KVINNA,100,f,1,0,',
];

const RISK_HEADER = 'person_id,first_name,last_name,party,status,latest_violation_date,annual_absence_rate,annual_rebel_rate,'
  + 'annual_vote_count,documents_last_year';

/** Its `documents_last_year` is 0 everywhere (as in 310 of the 331 real rows), so a test can show it is not read. */
const RISK = [
  '0100000000001,Anna,Ett,S,Tjänstgörande riksdagsledamot,2026-08-29 00:00:00,3.60,0.00,971,0',
  '0100000000002,Bo,Två,M,Tjänstgörande riksdagsledamot,2026-08-01 00:00:00,13.39,1.25,24,0',
  '023001325318,Cecilia,Tre,-,Tjänstgörande riksdagsledamot,,24.10,0.00,971,0',
  // A former member who is in the risk summary: not serving, so left out.
  '0100000000005,Eva,Fem,MP,Tillgänglig ersättare,2026-08-30 00:00:00,10.00,0.00,37,0',
];

let ciaDir: string;
let outDir: string;

function write(file: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join('\n')}\n`, 'utf8');
}

function writeSources(members: readonly string[] = MEMBERS, risk: readonly string[] = RISK, membersHeader = MEMBERS_HEADER): void {
  write(EXPORTS.members, [membersHeader, ...members]);
  write(EXPORTS.risk, [RISK_HEADER, ...risk]);
}

/** The written file's lines, header first. */
function lines(): string[] {
  return readFileSync(join(outDir, POLITICIAN_OUTPUTS.members), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'politician-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Politician builder module', () => {
  it('is found in modules/ by file pattern and writes its one file', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('politician');
    expect(build().map((w) => w.file)).toEqual(['politician-members.csv']);
    expect(Object.values(POLITICIAN_OUTPUTS)).toEqual(['politician-members.csv']);
  });

  it('holds the serving members only, with documents from the member export and votes, absence and rebel rate from the risk summary', () => {
    build();
    expect(lines()).toEqual([
      'person_id,name,party,days,documents_last_year,documents_total,last_document,votes_last_year,absence_rate,rebel_rate,in_risk_summary,profile',
      '0100000000001,Anna Ett,S,1434,205,1881,2026-07-03,971,3.6,0,yes,yes',
      '0100000000002,Bo Två,M,524,192,774,2026-06-30,24,13.39,1.25,yes,yes',
      '0100000000004,Dan Fyra,MP,2000,0,155,,,,,no,yes',
      '023001325318,Cecilia Tre,-,3000,184,564,2026-06-12,971,24.1,0,yes,yes',
    ]);
  });

  it('leaves the vote fields empty for a serving member who is not in the risk summary, and never reads its documents_last_year', () => {
    write(EXPORTS.risk, [RISK_HEADER, ...RISK.map((row) => row.replace(/,0$/, ',999'))]);
    build();
    const dan = lines().find((row) => row.startsWith('0100000000004'));
    expect(dan).toBe('0100000000004,Dan Fyra,MP,2000,0,155,,,,,no,yes');
    const anna = lines().find((row) => row.startsWith('0100000000001'))!.split(',');
    expect(anna[4], 'documents last year come from the member export').toBe('205');
    expect(lines().join('\n')).not.toContain('999');
  });

  it('keeps each person id as text with its leading zero and its length (AC11.2.6)', () => {
    build();
    const ids = lines().slice(1).map((row) => row.split(',')[0]);
    expect(ids).toEqual(['0100000000001', '0100000000002', '0100000000004', '023001325318']);
    expect(ids.every((id) => id!.startsWith('0'))).toBe(true);
    expect(ids[3]).toHaveLength(12);
  });

  it('fails the build on a bad serving member record, naming the person id (AC11.2.6)', () => {
    writeSources([...MEMBERS, ',Ny,Utan,S,1980,KVINNA,10,t,1,1,']);
    expect(build).toThrow(/\(no person id\)/);
    writeSources([...MEMBERS, 'X123,Bad,Id,S,1980,KVINNA,10,t,1,1,']);
    expect(build).toThrow(/X123.*not a person id/);
    writeSources([...MEMBERS, '0100000000009,Ny,Parti,XP,1980,KVINNA,10,t,1,1,']);
    expect(build).toThrow(/0100000000009.*unknown party "XP"/);
    writeSources([...MEMBERS, '0100000000002,Bo,Två,M,1965,MAN,524,t,774,192,']);
    expect(build).toThrow(/0100000000002.*listed more than once/);
  });

  it('sets the profile flag by the profile index rule: every serving member has a profile page', () => {
    build();
    const flags = lines().slice(1).map((row) => row.split(',').at(-1));
    expect(flags).toEqual(['yes', 'yes', 'yes', 'yes']);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources(MEMBERS, RISK, MEMBERS_HEADER.replace('total_documents', 'documents'));
    expect(build).toThrow(EXPORTS.members);
    expect(build).toThrow('missing column "total_documents"');
    writeSources();
    write(EXPORTS.risk, [RISK_HEADER.replace('annual_rebel_rate', 'rebel_rate'), ...RISK]);
    expect(build).toThrow(EXPORTS.risk);
    expect(build).toThrow('missing column "annual_rebel_rate"');
  });

  it('keeps the file under 1 MB', () => {
    const written = build();
    expect(written).toHaveLength(1);
    expect(written[0]!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    expect(written[0]!.rows).toBe(4);
  });

  it('dates the file in data-dates.json by the risk summary\'s newest record', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    // The former member's 30 August is in the export too: the export's newest record dates it, as the free figure is.
    expect(dates[POLITICIAN_OUTPUTS.members]).toEqual({ asOf: '2026-08-30', source: EXPORTS.risk, rule: 'newest-record' });
  });
});
