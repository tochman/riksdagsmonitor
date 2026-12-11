/**
 * @file tests/dashboard-summaries/coalitions-module.test.ts
 * @description The Coalitions builder module (US-0106 U9, US8.1, AC8.1.1):
 * found in `modules/` by file pattern, it writes three prepared files.
 * `coalitions-pairs.csv` holds every real pair of parties from the pairs
 * export with its shared and agreed votes and the share worked out from the
 * counts. `coalitions-splits.csv` holds, for the newest session with full
 * vote-by-vote records, each pair's votes and agreements and the votes where
 * the two parties took opposite sides, newest first, and each pair's newest
 * split anywhere in the records. `coalitions-blocs.csv` holds, per session,
 * the pooled agreement between each pair of government parties and each pair
 * of opposition parties, with the government on each vote's date. Each file
 * is checked against the 1 MB limit and dated in `data-dates.json`. Fixtures
 * use the exports' real column names and made-up votes.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
import { COALITIONS_OUTPUTS, summaryModule } from '../../scripts/build-dashboard-summaries/modules/coalitions.js';
import { COALITIONS_EXPORTS as EXPORTS } from '../../src/browser/dashboard-views/summaries/coalitions.js';

const NOW = new Date('2026-12-10T12:00:00Z');

const PAIRS_HEADER = 'party1,party2,shared_votes,aligned_votes,opposed_votes,alignment_rate,coalition_likelihood,bloc_relationship';
const PAIRS = [
  PAIRS_HEADER,
  'KD,M,1000,845,155,0.84,STRONG_COALITION,N/A',
  'L,M,1000,830,170,0.83,STRONG_COALITION,N/A',
  'KD,L,1000,830,170,0.83,STRONG_COALITION,N/A',
  'MP,S,1000,700,300,0.70,MODERATE_COALITION,N/A',
  'KD,SD,800,484,316,0.61,MODERATE_COALITION,N/A',
  '-,SD,500,200,300,0.40,WEAK_ALIGNMENT,N/A',
  '-,M,600,300,300,0.50,WEAK_ALIGNMENT,N/A',
];

const BALLOTS_HEADER = [
  'embedded_id_party', 'committee_report', 'rm', 'title', 'sub_title', 'ballot_id', 'embedded_id_concern',
  'embedded_id_issue', 'vote_date', 'yes_votes', 'no_votes', 'party_total_votes', 'party_yes_votes',
  'party_no_votes', 'party_abstain_votes', 'party_absent_votes',
].join(',');

/** One vote: each party's yes and no votes. */
interface Vote {
  readonly ballot: string;
  readonly rm: string;
  readonly date: string;
  readonly report: string;
  readonly title: string;
  readonly sides: Readonly<Record<string, readonly [number, number]>>;
}

function voteRows(vote: Vote): string[] {
  const all = Object.values(vote.sides);
  const yes = all.reduce((sum, [y]) => sum + y, 0);
  const no = all.reduce((sum, [, n]) => sum + n, 0);
  return Object.entries(vote.sides).map(([party, [y, n]]) => [
    party, vote.report, vote.rm, vote.title, 'Delfråga', vote.ballot, 'SAKFRÅGAN', '1', vote.date, yes, no, y + n, y, n, 0, 0,
  ].join(','));
}

const YES: readonly [number, number] = [10, 0];
const NO: readonly [number, number] = [0, 10];
const TIED: readonly [number, number] = [5, 5];

/** The day `days` after 1 October 2013. */
function dayOf(days: number): string {
  return new Date(Date.UTC(2013, 9, 1 + days)).toISOString().slice(0, 10);
}

/**
 * Session 2013/14: 200 votes from 1 October 2013 to 18 April 2014 (full records). M, KD and L always vote yes,
 * S always no. MP votes yes in the first three votes (MP–S split three times), V is tied in the first vote and
 * no after. L leaves the government on 1 February 2014 (vote 123), so from then on it counts with the opposition.
 */
function fullSession(): Vote[] {
  return Array.from({ length: 200 }, (_v, i) => ({
    ballot: `B-13-${String(i).padStart(3, '0')}`,
    rm: '2013/14',
    date: dayOf(i),
    report: `FiU${i + 1}`,
    title: `Fråga ${i + 1}`,
    sides: { M: YES, KD: YES, L: YES, S: NO, MP: i < 3 ? YES : NO, V: i === 0 ? TIED : NO },
  }));
}

/** An older session with one vote and a later thin session with three: KD and M split in both. */
const OTHER_VOTES: readonly Vote[] = [
  { ballot: 'B-12-000', rm: '2012/13', date: '2013-03-14', report: 'FiU49', title: 'Äldre fråga', sides: { M: YES, KD: NO, S: NO } },
  { ballot: 'B-17-000', rm: '2017/18', date: '2018-01-10', report: 'SkU1', title: 'Skatt', sides: { M: YES, KD: YES, S: NO } },
  { ballot: 'B-17-001', rm: '2017/18', date: '2018-02-01', report: 'TU6', title: 'Trafik', sides: { M: YES, KD: NO, S: NO } },
  { ballot: 'B-17-002', rm: '2017/18', date: '2018-03-01', report: 'UU2', title: 'Utrikes', sides: { M: NO, KD: NO, S: YES } },
];

const ROLES = [
  'role_id,detail,role_code,first_name,last_name,from_date,to_date,person_id,party,active,total_days_served',
  '1,Statsrådsberedningen,Statsminister,Ulf,Ett,2006-10-06,2014-10-03,0100000000010,M,f,2900',
  '2,Socialdepartementet,Statsråd,Göran,Två,2006-10-06,2014-10-03,0100000000011,KD,f,2900',
  '3,Utbildningsdepartementet,Utbildningsminister,Jan,Tre,2006-10-06,2014-01-31,0100000000012,L,f,2600',
  '4,Finansdepartementet,Statssekreterare,Per,Fyra,2006-10-06,2014-10-03,0100000000013,S,f,2900',
];

let ciaDir: string;
let outDir: string;

function write(file: string, lines: readonly string[]): void {
  const path = join(ciaDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join('\n')}\n`, 'utf8');
}

function writeSources(pairs: readonly string[] = PAIRS): void {
  write(EXPORTS.pairs, pairs);
  write(EXPORTS.ballots, [BALLOTS_HEADER, ...[...fullSession(), ...OTHER_VOTES].flatMap(voteRows)]);
  write(EXPORTS.roles, ROLES);
}

/** A written file's lines, header first. */
function lines(file: string): string[] {
  return readFileSync(join(outDir, file), 'utf8').trim().split('\n');
}

/** The rows of the splits file of one kind, as cells. */
function splitRows(kind: string): string[][] {
  return lines(COALITIONS_OUTPUTS.splits).slice(1).map((row) => row.split(',')).filter((cells) => cells[0] === kind);
}

const refreshed = (file: string): string | null => (file === EXPORTS.pairs ? '2026-06-30' : null);

function build(): ReturnType<typeof buildDashboardSummaries> {
  return buildDashboardSummaries({ ciaDir, outDir, now: NOW, modules: [summaryModule], refreshed });
}

beforeEach(() => {
  ciaDir = mkdtempSync(join(tmpdir(), 'coalitions-module-'));
  outDir = join(ciaDir, 'summaries');
  writeSources();
});

afterEach(() => {
  rmSync(ciaDir, { recursive: true, force: true });
});

describe('the Coalitions builder module', () => {
  it('is found in modules/ by file pattern and writes its 3 files', () => {
    expect(SUMMARY_MODULES.map((m) => m.id)).toContain('coalitions');
    const files = ['coalitions-blocs.csv', 'coalitions-pairs.csv', 'coalitions-splits.csv'];
    expect(build().map((w) => w.file).sort()).toEqual(files);
    expect(Object.values(COALITIONS_OUTPUTS).sort()).toEqual(files);
  });

  it('holds the real pairs with their counts and the share from the counts, highest first, and no "no party" pair', () => {
    build();
    expect(lines(COALITIONS_OUTPUTS.pairs)).toEqual([
      'party1,party2,shared_votes,agreed_votes,share',
      'KD,M,1000,845,84.5',
      'KD,L,1000,830,83',
      'L,M,1000,830,83',
      'MP,S,1000,700,70',
      'KD,SD,800,484,60.5',
    ]);
  });

  it('picks the newest session with at least 200 votes, passing over a later thin session', () => {
    build();
    expect(splitRows('session')).toEqual([['session', '', '', '2013/14', '200', '', '', '2014-04-18', '', '', '', '']]);
    expect(splitRows('pair').every((cells) => cells[3] === '2013/14')).toBe(true);
  });

  it('holds each pair\'s splits in the session, opposite majorities only, newest first, and its newest split in the records', () => {
    build();
    const pair = (one: string, two: string): string[] | undefined => splitRows('pair').find((c) => c[1] === one && c[2] === two);
    // Votes where both took a side, and agreed; V's tied first vote is not a side.
    expect(pair('MP', 'S')?.slice(4, 6)).toEqual(['200', '197']);
    expect(pair('S', 'V')?.slice(4, 6)).toEqual(['199', '199']);
    expect(pair('KD', 'M')?.slice(4, 6)).toEqual(['200', '200']);
    const splits = splitRows('split').filter((c) => c[1] === 'MP' && c[2] === 'S');
    expect(splits.map((c) => [c[6], c[7], c[8], c[9], c[10], c[11]])).toEqual([
      ['B-13-002', '2013-10-03', 'FiU3', 'Fråga 3', 'yes', 'no'],
      ['B-13-001', '2013-10-02', 'FiU2', 'Fråga 2', 'yes', 'no'],
      ['B-13-000', '2013-10-01', 'FiU1', 'Fråga 1', 'yes', 'no'],
    ]);
    expect(splitRows('split').filter((c) => c[1] === 'MP' && c[2] === 'V').map((c) => c[6])).toEqual(['B-13-002', 'B-13-001']);
    expect(splitRows('split').some((c) => c[1] === 'KD' && c[2] === 'M')).toBe(false);
    // KD and M never split in 2013/14; their newest split is in the later thin session.
    expect(splitRows('newest').find((c) => c[1] === 'KD' && c[2] === 'M')).toEqual(
      ['newest', 'KD', 'M', '2017/18', '', '', 'B-17-001', '2018-02-01', 'TU6', 'Trafik', 'no', 'yes'],
    );
  });

  it('holds, per session, the pooled agreement between each pair of parties on the same side, with the government on each vote\'s date', () => {
    build();
    expect(lines(COALITIONS_OUTPUTS.blocs)).toEqual([
      'session,bloc,parties,votes,agreed,share',
      // L is a government party until 31 January 2014 (votes 0–122) and votes yes with the opposition after it.
      // Government: 123 votes × 3 pairs (KD, L, M) + 77 votes × 1 pair (KD, M) = 446 comparisons, all agreed.
      '2013/14,government,KD L M,446,446,100',
      // Opposition: vote 0 compares MP–S only (V is tied, so no side): 1, none agreed. Votes 1–2: 3 pairs, only
      // S–V agree: 6, 2 agreed. Votes 3–122: 3 pairs all no: 360 agreed. Votes 123–199: L, MP, S, V make 6 pairs,
      // the 3 without L agree: 462, 231 agreed. 593 of 829 = 71.532 %.
      '2013/14,opposition,L MP S V,829,593,71.532',
    ]);
  });

  it('leaves out a bloc with fewer than two parties with a side, so a one-party government gets no row', () => {
    write(EXPORTS.roles, [ROLES[0]!, '9,Statsrådsberedningen,Statsminister,Ulf,Ett,2006-10-06,2014-10-03,0100000000010,M,f,2900']);
    build();
    const rows = lines(COALITIONS_OUTPUTS.blocs).slice(1);
    expect(rows.map((row) => row.split(',').slice(0, 2).join(','))).toEqual(['2013/14,opposition']);
  });

  it('fails the build when a column is missing, naming the file and the column', () => {
    writeSources([PAIRS_HEADER.replace('aligned_votes', 'aligned'), ...PAIRS.slice(1)]);
    expect(build).toThrow(EXPORTS.pairs);
    expect(build).toThrow('missing column "aligned_votes"');
  });

  it('keeps each file under 1 MB', () => {
    const written = build();
    expect(written).toHaveLength(3);
    for (const entry of written) expect(entry.bytes, entry.file).toBeLessThan(MAX_PREPARED_BYTES);
  });

  it('dates the pairs file by the export\'s last refresh and the vote files by the chosen session\'s newest vote', () => {
    build();
    const dates = (JSON.parse(readFileSync(join(outDir, DATA_DATES_FILE), 'utf8')) as DataDatesFile).files;
    expect(dates[COALITIONS_OUTPUTS.pairs]).toEqual({ asOf: '2026-06-30', source: EXPORTS.pairs, rule: 'export-refreshed' });
    expect(dates[COALITIONS_OUTPUTS.splits]).toEqual({ asOf: '2014-04-18', source: EXPORTS.ballots, rule: 'newest-record' });
    expect(dates[COALITIONS_OUTPUTS.blocs]).toEqual({ asOf: '2014-04-18', source: EXPORTS.ballots, rule: 'newest-record' });
  });

  it('never copies the vote-by-vote export whole', () => {
    build();
    expect(readdirSync(outDir).sort()).toEqual([DATA_DATES_FILE, ...Object.values(COALITIONS_OUTPUTS)].sort());
    for (const file of Object.values(COALITIONS_OUTPUTS)) {
      expect(lines(file)[0], file).not.toMatch(/party_yes_votes|embedded_id|yes_votes/);
    }
    // Only the chosen session's splits are kept, with one newest split per pair from any other session.
    expect(splitRows('split').every((cells) => cells[3] === '2013/14')).toBe(true);
    expect(splitRows('newest').filter((cells) => cells[3] !== '2013/14').map((cells) => `${cells[1]}–${cells[2]}`))
      .toEqual(['KD–M', 'KD–S', 'M–S']);
  });
});
