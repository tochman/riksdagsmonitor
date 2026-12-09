/**
 * @file tests/dashboard-summaries/close-votes-module.test.ts
 * @description The Close votes builder module (US-0106 U5, US4.1,
 * AC4.1.1–AC4.1.4): found in `modules/` by file pattern, it writes two
 * prepared files from the per-vote ballot export. `close-votes.csv` holds
 * the 7 closest votes of the newest session with full vote-by-vote records
 * (at least 200 recorded votes), smallest margin first, equal margins newest
 * first; a vote where fewer than half the seats voted yes or no is left out
 * (open point 1, choice A). `close-votes-sessions.csv` holds every session's
 * votes, close votes (margin under 10) and whether it has full records. Each
 * file is checked against the 1 MB limit and dated in `data-dates.json` by
 * the chosen session's newest vote. Fixtures use the export's real header;
 * the ballots and counts are made up.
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
import { summaryModule } from '../../scripts/build-dashboard-summaries/modules/close-votes.js';

const NOW = new Date('2026-12-09T12:00:00Z');

/** The real header of `view_riksdagen_committee_ballot_decision_party_summary.csv`. */
const HEADER = 'embedded_id_party,embedded_id_id,embedded_id_issue,embedded_id_hangar_id,committee_report,rm,title,sub_title,'
  + 'end_number,org,created_date,public_date,ballot_id,decision_type,against_proposal_parties,against_proposal_number,winner,'
  + 'embedded_id_concern,ballot_type,label,vote_date,avg_born_year,total_votes,yes_votes,no_votes,abstain_votes,absent_votes,'
  + 'approved,no_winner,percentage_yes,percentage_no,percentage_absent,percentage_abstain,percentage_male,party_avg_born_year,'
  + 'party_total_votes,party_yes_votes,party_no_votes,party_abstain_votes,party_absent_votes,party_approved,party_no_winner,'
  + 'party_percentage_yes,party_percentage_no,party_percentage_absent,party_percentage_abstain,party_percentage_male';

const SEATS = 349;

interface Vote {
  readonly id: string;
  readonly report: string;
  readonly title: string;
  readonly rm: string;
  readonly date: string;
  readonly yes: number;
  readonly no: number;
}

/** A CSV line under `header` with the given cells set and every other cell empty. */
function line(header: string, cells: Readonly<Record<string, string | number>>): string {
  return header.split(',').map((column) => String(cells[column] ?? '')).join(',');
}

/**
 * The vote as two party rows (S and M) whose party totals add up to the 349
 * seats; the members who did not vote yes or no abstained.
 */
function partyRows(vote: Vote): string[] {
  const abstain = SEATS - vote.yes - vote.no;
  const common = {
    committee_report: vote.report, rm: vote.rm, title: vote.title, ballot_id: vote.id, embedded_id_concern: 'SAKFRÅGAN',
    vote_date: vote.date, total_votes: SEATS, yes_votes: vote.yes, no_votes: vote.no, abstain_votes: abstain, absent_votes: 0,
  };
  return [
    line(HEADER, { ...common, embedded_id_party: 'S', party_total_votes: 200, party_yes_votes: vote.yes, party_no_votes: 0,
      party_abstain_votes: 200 - vote.yes, party_absent_votes: 0 }),
    line(HEADER, { ...common, embedded_id_party: 'M', party_total_votes: SEATS - 200, party_yes_votes: 0, party_no_votes: vote.no,
      party_abstain_votes: SEATS - 200 - vote.no, party_absent_votes: 0 }),
  ];
}

const vote = (id: string, report: string, title: string, date: string, yes: number, no: number, rm = '2013/14'): Vote =>
  ({ id, report, title, rm, date, yes, no });

/** Filler votes with a margin of 100 (never close). */
function filler(prefix: string, count: number, rm: string, date: string): Vote[] {
  return Array.from({ length: count }, (_v, i) => vote(`${prefix}-${i}`, 'XU1', 'Utfyllnad', date, 200, 100, rm));
}

/**
 * 2012/13: 201 votes, two of them close. 2013/14: 205 votes, the newest
 * session with full records; its closest votes as on the board, TU18 eighth,
 * FiU18 (21–18, 268 abstaining) left out, and a filler vote on 2014-06-25,
 * the session's last. 2016/17: 3 votes, a later thin session with a tie.
 */
const VOTES: readonly Vote[] = [
  ...filler('F12', 199, '2012/13', '2013-02-14'),
  vote('C12-1', 'SkU3', 'Skatt', '2013-03-07', 150, 145, '2012/13'),
  vote('C12-2', 'JuU5', 'Straff', '2013-04-11', 151, 142, '2012/13'),
  vote('FIU15', 'FiU15', 'Höjd skiktgräns', '2013-10-24', 153, 154),
  vote('FIU16', 'FiU16', 'Nedre skiktgräns', '2013-12-11', 159, 156),
  vote('AU5', 'AU5', 'Arbetsmiljö', '2014-03-26', 160, 156),
  vote('CU10', 'CU10', 'Planering och byggande', '2014-03-27', 144, 141),
  vote('FIU14', 'FiU14', 'Viss kreditgivning till konsumenter', '2014-04-10', 141, 140),
  vote('FIU18', 'FiU18', 'Statlig förvaltning', '2014-05-14', 21, 18),
  vote('UU20', 'UU20', 'Biståndspolitisk plattform', '2014-06-10', 155, 141),
  vote('TU17', 'TU17', 'Luftartsfrågor', '2014-06-17', 159, 156),
  vote('TU18', 'TU18', 'Taxifrågor', '2014-06-24', 160, 143),
  ...filler('F13', 195, '2013/14', '2014-01-15'),
  vote('LAST', 'KU1', 'Sista voteringen', '2014-06-25', 250, 50),
  vote('T17-1', 'FiU1', 'Budget', '2016-11-23', 100, 100, '2016/17'),
  vote('T17-2', 'FiU2', 'Budget', '2016-12-14', 150, 120, '2016/17'),
  vote('T17-3', 'FiU3', 'Budget', '2017-01-25', 160, 120, '2016/17'),
];

let ciaDir: string;
let outDir: string;

function writeExport(votes: readonly Vote[], header: string = HEADER): void {
  // A renamed header column keeps its place, so the rows still line up.
  const rows = votes.flatMap(partyRows);
  writeFileSync(join(ciaDir, SOURCES.ballots), `${[header, ...rows].join('\n')}\n`, 'utf8');
}

function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule] });
}

/** The vote columns of `close-votes.csv` that tell the votes apart: committee report, date, yes, no, margin. */
function closest(): string[] {
  const [header, ...rows] = lines(SUMMARY_OUTPUTS.closeVotes).map((row) => row.split(','));
  const at = (name: string): number => header!.indexOf(name);
  return rows.map((row) => ['committee_report', 'vote_date', 'yes', 'no', 'margin'].map((name) => row[at(name)]).join(' '));
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'close-votes-module-'));
  outDir = join(ciaDir, 'summaries');
  writeExport(VOTES);
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Close votes builder module', () => {
  it('is found in modules/ by file pattern and writes its two files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('close-votes');
    const written = build();
    expect(written.map((w) => w.file).sort()).toEqual(['close-votes-sessions.csv', 'close-votes.csv']);
    expect([SUMMARY_OUTPUTS.closeVotes, SUMMARY_OUTPUTS.closeVotesSessions]).toEqual(['close-votes.csv', 'close-votes-sessions.csv']);
  });

  it('chooses the newest session with at least 200 recorded votes, passing over a later thin session', () => {
    build();
    const [header, ...rows] = lines(SUMMARY_OUTPUTS.closeVotes).map((row) => row.split(','));
    expect(header).toEqual(['session', 'rank', 'vote_id', 'ballot_id', 'committee_report', 'title', 'vote_date', 'yes', 'no', 'margin']);
    expect(new Set(rows.map((row) => row[0]))).toEqual(new Set(['2013/14']));
    // With no session that full, the session with the most recorded votes is used, so the build still writes the file.
    writeExport(VOTES.filter((v) => v.rm === '2016/17'));
    build();
    expect(new Set(lines(SUMMARY_OUTPUTS.closeVotes).slice(1).map((row) => row.split(',')[0]))).toEqual(new Set(['2016/17']));
  });

  it('writes the 7 closest votes of that session, smallest margin first, equal margins newest first', () => {
    build();
    expect(closest()).toEqual([
      'FiU14 2014-04-10 141 140 1',
      'FiU15 2013-10-24 153 154 1',
      'TU17 2014-06-17 159 156 3',
      'CU10 2014-03-27 144 141 3',
      'FiU16 2013-12-11 159 156 3',
      'AU5 2014-03-26 160 156 4',
      'UU20 2014-06-10 155 141 14',
    ]);
    expect(lines(SUMMARY_OUTPUTS.closeVotes)[1]).toBe(
      '2013/14,1,FIU14:SAKFRÅGAN,FIU14,FiU14,Viss kreditgivning till konsumenter,2014-04-10,141,140,1');
  });

  it('leaves out a vote where fewer than half the seats voted yes or no', () => {
    build();
    expect(closest().some((row) => row.startsWith('FiU18'))).toBe(false);
    // With 175 of the 349 seats voting yes or no, the same vote counts.
    writeExport(VOTES.map((v) => (v.id === 'FIU18' ? { ...v, yes: 89, no: 86 } : v)));
    build();
    expect(closest()).toContain('FiU18 2014-05-14 89 86 3');
  });

  it('writes one row per session with its votes, its close votes under a margin of 10 and whether it has full records', () => {
    build();
    expect(lines(SUMMARY_OUTPUTS.closeVotesSessions)).toEqual([
      'session,votes,close_votes,full_records,left_out,left_out_report,left_out_yes,left_out_no,left_out_abstain',
      '2012/13,201,2,1,0,,,,',
      '2013/14,205,6,1,1,FiU18,21,18,310',
      '2016/17,3,1,0,0,,,,',
    ]);
  });

  it('counts the left-out votes per session and names the closest of them with its yes, no and abstentions', () => {
    // A second left-out vote with a wider margin: FiU18 (margin 3) stays the closest one named.
    writeExport([...VOTES, vote('NU9', 'NU9', 'Energi', '2014-02-12', 148, 19)]);
    build();
    expect(lines(SUMMARY_OUTPUTS.closeVotesSessions)[2]).toBe('2013/14,206,6,1,2,FiU18,21,18,310');
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeExport(VOTES, HEADER.replace(',party_total_votes,', ',party_seats,'));
    expect(build).toThrow(SOURCES.ballots);
    expect(build).toThrow('missing column "party_total_votes"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    for (const file of [SUMMARY_OUTPUTS.closeVotes, SUMMARY_OUTPUTS.closeVotesSessions]) {
      const entry = written.find((w) => w.file === file);
      expect(entry, file).toBeDefined();
      expect(entry!.bytes).toBeLessThan(MAX_PREPARED_BYTES);
    }
  });

  it('dates both files in data-dates.json by the chosen session\'s newest vote', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    for (const file of [SUMMARY_OUTPUTS.closeVotes, SUMMARY_OUTPUTS.closeVotesSessions]) {
      expect(dates[file], file).toEqual({ asOf: '2014-06-25', source: SOURCES.ballots, rule: 'newest-record' });
    }
  });
});
