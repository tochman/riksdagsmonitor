/**
 * @file tests/dashboard-summaries/profiles-module.test.ts
 * @description The profiles builder module (US-0106 U2, US1.5, AC1.5.1):
 * found in `modules/` by file pattern, it writes two prepared files.
 * `profile-index.csv` holds one row per profile page: every current member
 * (`active_parliament = t`) and every current minister (`active = t`), with
 * the page path, name, party, title and ministry, since, days and the free
 * figure (a member's attendance in the last year; a minister's government
 * bills as a minister, from US-0106 U11).
 * `profile-roles.csv` holds each member's committees, other Riksdag bodies
 * and party roles from `roles_json`, and each minister's offices with their
 * dates. Person ids keep their leading zero and length (FR6.7). A record the
 * build cannot use fails it, naming the person id (NFR6). Fixtures use the
 * exports' real column names; people and figures are made up.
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
import { PROFILES_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/profiles.js';
import { PROFILE_EXPORTS, profilePath } from '../../src/browser/dashboard-views/summaries/profiles.js';

const NOW = new Date('2026-12-09T12:00:00Z');

const MEMBERS_HEADER = 'person_id,first_name,last_name,party,born_year,total_days_served,total_days_served_parliament,active,active_parliament';
const MINISTERS_HEADER = 'role_id,detail,role_code,first_name,last_name,from_date,to_date,person_id,party,total_days_served,active,'
  + 'total_documents,documents_last_year,total_propositions,total_government_bills,activity_level,role_type';
const EXPERIENCE_HEADER = 'person_id,first_name,last_name,total_days,roles_json';
const RISK_HEADER = 'person_id,first_name,last_name,party,status,latest_violation_date,annual_absence_rate';

/** A `roles_json` cell as the export writes it: JSON, quoted for CSV. */
function rolesJson(roles: readonly (readonly [string, string, string, number])[]): string {
  const json = JSON.stringify(roles.map(([type, role, org, days]) => ({ type, role, org, days, weightedExp: 1.0 })));
  return `"${json.replace(/"/g, '""')}"`;
}

interface Exports {
  readonly members: readonly string[];
  readonly ministers: readonly string[];
  readonly experience: readonly string[];
  readonly risk: readonly string[];
}

/** Two current members, one former member and one independent; one member is not in the risk summary. */
const MEMBERS = [
  '0123,Member,A,S,1970,2000,1434,t,t',
  '0456789012345,Member,B,M,1975,600,524,t,t',
  '0777,Member,C,SD,1960,3000,2900,f,f',
  '0888,Member,D,-,1980,300,200,t,t',
];

/** Two current ministers (one with a quoted comma in the title), the first with an earlier office, and a former one. */
const MINISTERS = [
  '1,Finansdepartementet,Finansminister,Minister,B,2025-09-09,2026-10-02,0999,KD,355,t,10,4,20,12,Low,Minister of State',
  '2,Finansdepartementet,Statsråd,Minister,B,2022-10-18,2025-09-07,0999,KD,1055,f,10,4,20,12,Low,Minister of State',
  '3,Utbildningsdepartementet,"Gymnasie-, högskole- och forskningsminister",Minister,E,2025-09-09,2026-10-02,0555,L,355,t,8,2,9,8,Low,Minister of State',
  '4,Kulturdepartementet,Kulturminister,Minister,F,2014-10-03,2019-01-21,0666,S,1571,f,5,0,5,3,Low,Minister of State',
];

const EXPERIENCE = [
  `0123,Member,A,1800,${rolesJson([
    ['uppdrag', 'Suppleant', 'SkU', 300],
    ['kammaruppdrag', 'Riksdagsledamot', 'kam', 1434],
    ['partiuppdrag', 'Gruppledare', 'S', 50],
    ['uppdrag', 'Ledamot', 'FiU', 1448],
  ])}`,
  `0456789012345,Member,B,600,${rolesJson([['Riksdagsorgan', 'Ledamot', 'RB', 30]])}`,
  '0888,Member,D,300,"[]"',
];

const RISK = [
  '0123,Member,A,S,Tjänstgörande riksdagsledamot,2026-08-29 00:00:00,5.75',
  '0888,Member,D,-,Tjänstgörande riksdagsledamot,,20.00',
];

const GOOD: Exports = { members: MEMBERS, ministers: MINISTERS, experience: EXPERIENCE, risk: RISK };

let ciaDir: string;
let outDir: string;

function writeExport(file: string, header: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${[header, ...lines].join('\n')}\n`, 'utf8');
}

function writeSources(exports: Exports = GOOD): void {
  writeExport(PROFILE_EXPORTS.members, MEMBERS_HEADER, exports.members);
  writeExport(PROFILE_EXPORTS.ministers, MINISTERS_HEADER, exports.ministers);
  writeExport(PROFILE_EXPORTS.experience, EXPERIENCE_HEADER, exports.experience);
  writeExport(PROFILE_EXPORTS.risk, RISK_HEADER, exports.risk);
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'profiles-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the profiles builder module', () => {
  it('is found in modules/ by file pattern and writes its 2 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('profiles');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(Object.values(PROFILES_OUTPUTS).sort());
    expect(Object.values(PROFILES_OUTPUTS).sort()).toEqual(['profile-index.csv', 'profile-roles.csv']);
  });

  it('writes one index row per current member (active_parliament = t) and current minister (active = t), a quoted comma included', () => {
    build();
    expect(lines(PROFILES_OUTPUTS.index)).toEqual([
      'kind,person_id,path,name,party,role_code,ministry_code,since,days,free_value,free_reason,free_as_of',
      'member,0123,profiles/members/0123.html,Member A,S,,,,1434,94.25,,2026-08-29',
      'member,0456789012345,profiles/members/0456789012345.html,Member B,M,,,,524,,not-in-risk-summary,2026-08-29',
      'member,0888,profiles/members/0888.html,Member D,-,,,,200,80,,2026-08-29',
      'minister,0555,profiles/ministers/0555.html,Minister E,L,"Gymnasie-, högskole- och forskningsminister",Utbildningsdepartementet,2025-09-09,355,9,,2026-08-30',
      'minister,0999,profiles/ministers/0999.html,Minister B,KD,Finansminister,Finansdepartementet,2025-09-09,355,20,,2026-08-30',
    ]);
  });

  it('keeps every person id a string with its leading zero and length, in every column and path (FR6.7)', () => {
    build();
    const ids = ['0123', '0456789012345', '0888', '0555', '0999'];
    const index = lines(PROFILES_OUTPUTS.index).slice(1);
    expect(index.map((row) => row.split(',')[1])).toEqual(ids);
    for (const row of index) {
      const [kind, id, path] = row.split(',');
      expect(path).toBe(profilePath(kind === 'member' ? 'member' : 'minister', id!));
      expect(path).toMatch(new RegExp(`/${id}\\.html$`));
    }
    const roleIds = new Set(lines(PROFILES_OUTPUTS.roles).slice(1).map((row) => row.split(',')[1]));
    expect([...roleIds].sort()).toEqual(['0123', '0456789012345', '0555', '0999']);
    expect(() => profilePath('member', '123x')).toThrow('123x');
  });

  it('writes each member\'s committees, Riksdag bodies and party roles from roles_json, and each minister\'s offices with dates', () => {
    build();
    expect(lines(PROFILES_OUTPUTS.roles)).toEqual([
      'kind,person_id,role_type,role,org_code,from,to,days',
      'member,0123,uppdrag,Ledamot,FiU,,,1448',
      'member,0123,uppdrag,Suppleant,SkU,,,300',
      'member,0123,partiuppdrag,Gruppledare,S,,,50',
      'member,0456789012345,Riksdagsorgan,Ledamot,RB,,,30',
      'minister,0555,government,"Gymnasie-, högskole- och forskningsminister",Utbildningsdepartementet,2025-09-09,,355',
      'minister,0999,government,Finansminister,Finansdepartementet,2025-09-09,,355',
      'minister,0999,government,Statsråd,Finansdepartementet,2022-10-18,2025-09-07,1055',
    ]);
  });

  it('gives attendance as 100 − annual_absence_rate, and an empty value with a reason (never 0) for a member not in the risk summary', () => {
    build();
    const byId = new Map(lines(PROFILES_OUTPUTS.index).slice(1).map((row) => [row.split(',')[1], row]));
    expect(byId.get('0123')).toContain(',94.25,,2026-08-29');
    expect(byId.get('0888')).toContain(',80,,2026-08-29');
    expect(byId.get('0456789012345')).toContain(',,not-in-risk-summary,');
    expect(byId.get('0456789012345')).not.toContain(',0,not-in-risk-summary');
  });

  // US-0106 U11 (plan open points 4 and 7): a minister's free figure is the bills put to the Riksdag as a minister,
  // `total_propositions` (every post they have held; `total_government_bills`, 12 here, is not it), dated by the day
  // the export's days in office run to (2025-09-09 + 355 days). Without a count it is empty with a reason, never 0.
  it('gives a minister\'s bills as a minister from total_propositions, dated by the days in office, or empty with a reason', () => {
    build();
    const byId = new Map(lines(PROFILES_OUTPUTS.index).slice(1).map((row) => [row.split(',')[1], row]));
    expect(byId.get('0999')).toContain(',355,20,,2026-08-30');
    expect(byId.get('0999')).not.toContain(',12,');
    writeSources({ ...GOOD, ministers: [MINISTERS[0]!.replace(',4,20,12,', ',4,,12,'), ...MINISTERS.slice(1)] });
    build();
    const after = new Map(lines(PROFILES_OUTPUTS.index).slice(1).map((row) => [row.split(',')[1], row]));
    expect(after.get('0999')).toContain(',355,,no-bill-count,2026-08-30');
  });

  it('fails the build on a record it cannot use, naming the person id (NFR6)', () => {
    writeSources({ ...GOOD, members: [...MEMBERS, '0321,,Nameless,S,1970,10,10,t,t'] });
    expect(build).toThrow(/0321.*name/);
    writeSources({ ...GOOD, members: [...MEMBERS, '0322,Member,X,XX,1970,10,10,t,t'] });
    expect(build).toThrow(/0322.*party "XX"/);
    writeSources({ ...GOOD, members: [...MEMBERS, '0123,Member,A,S,1970,2000,1434,t,t'] });
    expect(build).toThrow(/0123.*more than once/);
    writeSources({ ...GOOD, ministers: [...MINISTERS, MINISTERS[0]!.replace(/^1,/, '9,')] });
    expect(build).toThrow(/0999.*more than once/);
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of Object.values(PROFILES_OUTPUTS)) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates both files in data-dates.json: the index by its newest free figure date, the roles by the government role file', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    // The ministers' free figures run to 30 August 2026 (US-0106 U11), a day after the members' attendance.
    expect(dates[PROFILES_OUTPUTS.index]).toEqual({ asOf: '2026-08-30', source: PROFILE_EXPORTS.ministers, rule: 'newest-record' });
    expect(dates[PROFILES_OUTPUTS.roles]).toEqual({ asOf: '2026-10-02', source: PROFILE_EXPORTS.ministers, rule: 'newest-record' });
  });
});
