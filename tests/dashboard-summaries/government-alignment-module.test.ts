/**
 * @file tests/dashboard-summaries/government-alignment-module.test.ts
 * @description The Government alignment builder module (US-0106 U6, US5.1,
 * AC5.1.1, AC5.1.2): found in `modules/` by file pattern, it writes two
 * prepared files from the per-vote ballot export and the minister roles.
 * `government-alignment.csv` holds each party's votes with the government in
 * the newest session with at least 200 counted votes (2013/14 in the real
 * export), with the government flag and the seats on the session's last
 * vote; the export's "no party" row is left out. `government-alignment-terms.csv`
 * holds every term's counts per party and whether the term has full records.
 * A vote where the government parties split evenly is not counted. Each file
 * is checked against the 1 MB limit and dated in `data-dates.json`. Fixtures
 * use both exports' real headers; the ballots, seats and roles are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
import { summaryModule } from '../../scripts/build-dashboard-summaries/modules/government-alignment.js';

const NOW = new Date('2026-12-10T12:00:00Z');

/** The real header of `view_riksdagen_committee_ballot_decision_party_summary.csv`. */
const BALLOT_HEADER = 'embedded_id_party,embedded_id_id,embedded_id_issue,embedded_id_hangar_id,committee_report,rm,title,sub_title,'
  + 'end_number,org,created_date,public_date,ballot_id,decision_type,against_proposal_parties,against_proposal_number,winner,'
  + 'embedded_id_concern,ballot_type,label,vote_date,avg_born_year,total_votes,yes_votes,no_votes,abstain_votes,absent_votes,'
  + 'approved,no_winner,percentage_yes,percentage_no,percentage_absent,percentage_abstain,percentage_male,party_avg_born_year,'
  + 'party_total_votes,party_yes_votes,party_no_votes,party_abstain_votes,party_absent_votes,party_approved,party_no_winner,'
  + 'party_percentage_yes,party_percentage_no,party_percentage_absent,party_percentage_abstain,party_percentage_male';

/** The real header of `view_riksdagen_goverment_role_member_sample.csv`. */
const ROLE_HEADER = 'role_id,detail,role_code,first_name,last_name,from_date,to_date,person_id,party,total_days_served,active,'
  + 'total_documents,documents_last_year,total_propositions,total_government_bills,activity_level,role_type';

/** M and C govern from 2010 to 2014 (a government of several parties), S from 2014. */
const ROLES = [
  { role_id: 1, role_code: 'Statsminister', from_date: '2010-10-05', to_date: '2014-10-02', person_id: '0100000000001', party: 'M' },
  { role_id: 2, role_code: 'Statsråd', from_date: '2010-10-05', to_date: '2014-10-02', person_id: '0100000000002', party: 'C' },
  { role_id: 3, role_code: 'Statssekreterare', from_date: '2010-10-05', to_date: '2014-10-02', person_id: '0100000000003', party: 'SD' },
  { role_id: 4, role_code: 'Statsminister', from_date: '2014-10-03', to_date: '', person_id: '0100000000004', party: 'S' },
];

/** How a party votes in vote `i`: yes, no, or an even split (no majority). */
type Choice = 'yes' | 'no' | 'split';

interface PartyVote {
  readonly party: string;
  readonly seats: number;
  readonly choice: Choice;
}

interface Vote {
  readonly id: string;
  readonly rm: string;
  readonly date: string;
  readonly parties: readonly PartyVote[];
}

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

function partyRow(vote: Vote, p: PartyVote): string {
  const yes = p.choice === 'yes' ? p.seats : p.choice === 'split' ? p.seats / 2 : 0;
  const no = p.choice === 'no' ? p.seats : p.choice === 'split' ? p.seats / 2 : 0;
  return line(BALLOT_HEADER, {
    embedded_id_party: p.party, committee_report: 'KU1', rm: vote.rm, title: 'Fråga', ballot_id: vote.id,
    embedded_id_concern: 'SAKFRÅGAN', vote_date: vote.date, total_votes: 270, yes_votes: 0, no_votes: 0,
    abstain_votes: 0, absent_votes: 0, party_total_votes: p.seats, party_yes_votes: yes, party_no_votes: no,
    party_abstain_votes: 0, party_absent_votes: 0,
  });
}

/**
 * The parties in vote `i`: M and C always yes; S yes in every other vote; SD
 * yes except every third vote; V always no; one member outside a party yes.
 */
function parties(i: number, sSeats = 110): PartyVote[] {
  return [
    { party: 'M', seats: 100, choice: 'yes' },
    { party: 'C', seats: 20, choice: 'yes' },
    { party: 'S', seats: sSeats, choice: i % 2 === 0 ? 'yes' : 'no' },
    { party: 'SD', seats: 20, choice: i % 3 === 0 ? 'no' : 'yes' },
    { party: 'V', seats: 19, choice: 'no' },
    { party: '-', seats: 1, choice: 'yes' },
  ];
}

const day = (i: number): string => `2014-0${1 + Math.floor(i / 40)}-${String(1 + (i % 28)).padStart(2, '0')}`;

/**
 * 2013/14: 201 counted votes, the last on 2014-06-25 with S at 112 seats, and
 * one vote the government parties split evenly (not counted). 2016/17: 3
 * votes, a later thin session in the next term, when S governs alone.
 */
const VOTES: readonly Vote[] = [
  ...Array.from({ length: 200 }, (_v, i) => ({ id: `A-${i}`, rm: '2013/14', date: day(i), parties: parties(i) })),
  { id: 'A-200', rm: '2013/14', date: '2014-06-25', parties: parties(200, 112) },
  {
    id: 'TIE', rm: '2013/14', date: '2014-06-24',
    parties: parties(1).map((p) => (p.party === 'M' || p.party === 'C' ? { ...p, choice: 'split' as const } : p)),
  },
  ...Array.from({ length: 3 }, (_v, i) => ({ id: `B-${i}`, rm: '2016/17', date: `2016-11-2${i}`, parties: parties(i) })),
];

let ciaDir: string;
let outDir: string;

function writeExports(votes: readonly Vote[], ballotHeader = BALLOT_HEADER, roleHeader = ROLE_HEADER): void {
  // A renamed header column keeps its place, so the rows still line up.
  const ballots = votes.flatMap((vote) => vote.parties.map((p) => partyRow(vote, p)));
  writeFileSync(join(ciaDir, SOURCES.ballots), `${[ballotHeader, ...ballots].join('\n')}\n`, 'utf8');
  const roles = ROLES.map((role) => line(ROLE_HEADER, { ...role, detail: 'Departementet', first_name: 'Test', last_name: 'Person' }));
  writeFileSync(join(ciaDir, SOURCES.roles), `${[roleHeader, ...roles].join('\n')}\n`, 'utf8');
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'government-alignment-module-'));
  outDir = join(ciaDir, 'summaries');
  writeExports(VOTES);
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Government alignment builder module', () => {
  it('is found in modules/ by file pattern and writes its two files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('government-alignment');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(['government-alignment-terms.csv', 'government-alignment.csv']);
    expect([SUMMARY_OUTPUTS.governmentAlignment, SUMMARY_OUTPUTS.governmentAlignmentTerms])
      .toEqual(['government-alignment.csv', 'government-alignment-terms.csv']);
  });

  it('chooses the newest session with at least 200 counted votes, passing over a later thin session', () => {
    build();
    const [header, ...rows] = lines(SUMMARY_OUTPUTS.governmentAlignment).map((row) => row.split(','));
    expect(header).toEqual(['session', 'party', 'with_government', 'counted', 'ballots_counted', 'in_government', 'seats']);
    expect(new Set(rows.map((row) => row[0]))).toEqual(new Set(['2013/14']));
    // With no session that full, the session with the most counted votes is used, so the build still writes the file.
    writeExports(VOTES.filter((v) => v.rm === '2016/17'));
    build();
    expect(new Set(lines(SUMMARY_OUTPUTS.governmentAlignment).slice(1).map((row) => row.split(',')[0]))).toEqual(new Set(['2016/17']));
  });

  it('writes the session\'s parties with their counts, the government flag and the seats on the last vote, and no "no party" row', () => {
    build();
    expect(lines(SUMMARY_OUTPUTS.governmentAlignment).slice(1)).toEqual([
      '2013/14,C,201,201,201,1,20',
      '2013/14,M,201,201,201,1,100',
      '2013/14,S,101,201,201,0,112',
      '2013/14,SD,134,201,201,0,20',
      '2013/14,V,0,201,201,0,19',
    ]);
  });

  it('does not count a vote where the government parties split evenly', () => {
    build();
    const counted = lines(SUMMARY_OUTPUTS.governmentAlignment).slice(1).map((row) => row.split(',')[4]);
    expect(new Set(counted)).toEqual(new Set(['201']));
    // Without the split, the same vote counts.
    writeExports(VOTES.map((v) => (v.id === 'TIE' ? { ...v, parties: parties(1) } : v)));
    build();
    expect(lines(SUMMARY_OUTPUTS.governmentAlignment)[1]).toBe('2013/14,C,202,202,202,1,20');
  });

  it('writes one row per term and party, with the government flag, the seats and whether the term has full records', () => {
    build();
    expect(lines(SUMMARY_OUTPUTS.governmentAlignmentTerms)).toEqual([
      'term,party,with_government,counted,ballots_counted,in_government,seats,full_records',
      '2010–2014,C,201,201,201,1,20,1',
      '2010–2014,M,201,201,201,1,100,1',
      '2010–2014,S,101,201,201,0,112,1',
      '2010–2014,SD,134,201,201,0,20,1',
      '2010–2014,V,0,201,201,0,19,1',
      '2014–2018,C,2,3,3,0,20,0',
      '2014–2018,M,2,3,3,0,100,0',
      '2014–2018,S,3,3,3,1,110,0',
      '2014–2018,SD,1,3,3,0,20,0',
      '2014–2018,V,1,3,3,0,19,0',
    ]);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeExports(VOTES, BALLOT_HEADER.replace(',party_total_votes,', ',party_seats,'));
    expect(build).toThrow(SOURCES.ballots);
    expect(build).toThrow('missing column "party_total_votes"');
    writeExports(VOTES, BALLOT_HEADER, ROLE_HEADER.replace(',role_code,', ',role,'));
    expect(build).toThrow(SOURCES.roles);
    expect(build).toThrow('missing column "role_code"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of [SUMMARY_OUTPUTS.governmentAlignment, SUMMARY_OUTPUTS.governmentAlignmentTerms]) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates the session file by the chosen session\'s newest vote, and the terms file by the newest vote of the full-record terms', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    for (const file of [SUMMARY_OUTPUTS.governmentAlignment, SUMMARY_OUTPUTS.governmentAlignmentTerms]) {
      expect(dates[file], file).toEqual({ asOf: '2014-06-25', source: SOURCES.ballots, rule: 'newest-record' });
    }
  });
});
