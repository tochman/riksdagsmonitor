/**
 * @file tests/dashboard-summaries/summaries.test.ts
 * @description The small per-view summaries the prebuild writes from the
 * 14 MB ballot export (U5, Step 17a, AC1.7.1). Each summary holds only the
 * columns and rows its view needs, and gives the same figures as U3's
 * analytics over the full rows: the same shares for votes with the
 * government (AC5.1.2), the same closest votes and counts, the same
 * attendance. On the real data each summary stays under 200 KB.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';

import {
  CLOSE_VOTES_LIMIT,
  NARROW_MARGIN,
  alignmentSummary,
  attendanceMembersSummary,
  attendanceSummary,
  closeVotesSummary,
  parseAlignmentSummary,
  parseAttendanceSummary,
  parseCloseVotesSummary,
  parseWorkloadSummary,
  summaryCsv,
  workloadSummary,
  type SummaryTable,
} from '../../src/browser/dashboard-views/summaries.js';
import { governmentAlignment } from '../../src/browser/shared/analytics/alignment.js';
import { partyAttendance } from '../../src/browser/shared/analytics/attendance.js';
import { closestVotes } from '../../src/browser/shared/analytics/close-votes.js';
import { periodOfVote } from '../../src/browser/shared/analytics/periods.js';
import { committeeWorkload } from '../../src/browser/shared/analytics/workload.js';
import {
  groupPartyRowsByVote,
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
  parsePoliticians,
  type BallotPartyRecord,
} from '../../src/browser/shared/analytics/records.js';
import { sessionRange } from '../../src/browser/dashboard-framework/periods.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { fixtureRows } from '../dashboard-framework/helpers.js';

const ROOT = join(import.meta.dirname, '..', '..');
const rows = parseBallotPartyRows(fixtureRows('analytics', 'ballots.csv')).records;
const roles = parseGovernmentRoles(fixtureRows('analytics', 'government-roles.csv')).records;

/** Parse a summary CSV the way the browser loader does (Papa Parse, header row, no typing). */
function reparse(table: SummaryTable): CSVRow[] {
  return Papa.parse<CSVRow>(summaryCsv(table), { header: true, skipEmptyLines: true }).data;
}

const sessions = [...new Set(rows.map((row) => periodOfVote(row, 'session')))].sort();
const terms = [...new Set(rows.map((row) => periodOfVote(row, 'term')))].sort();

describe('alignmentSummary (votes with the government)', () => {
  const table = alignmentSummary(rows, roles);
  const summary = parseAlignmentSummary(reparse(table));

  it('holds only the columns the view needs', () => {
    expect(table.columns).toEqual(['period_kind', 'period', 'latest', 'party', 'with_government', 'counted', 'ballots_counted']);
  });

  it('gives the same shares as governmentAlignment over the full rows, for every session and term (AC5.1.2)', () => {
    for (const [kind, periods] of [['session', sessions], ['term', terms]] as const) {
      for (const period of periods) {
        const full = governmentAlignment(rows.filter((row) => periodOfVote(row, kind) === period), roles, kind);
        const mine = summary.filter((row) => row.kind === kind && row.period === period);
        expect(mine.map((row) => [row.party, row.withGovernment, row.counted]))
          .toEqual(full.shares.map((share) => [share.party, share.withGovernment, share.counted]));
        for (const row of mine) expect(row.ballotsCounted).toBe(full.ballotsCounted);
      }
    }
  });

  it('marks the session and term of the newest vote as latest', () => {
    const latest = [...new Set(summary.filter((row) => row.latest).map((row) => `${row.kind}:${row.period}`))];
    expect(latest).toEqual(['session:2024/25', 'term:2022–2026']);
  });

  it('keeps the totals of the full rows: votes with the government and votes counted per term', () => {
    const full = governmentAlignment(rows, roles, 'term');
    const sum = (list: readonly { withGovernment: number; counted: number }[]) =>
      list.reduce((acc, s) => [acc[0]! + s.withGovernment, acc[1]! + s.counted], [0, 0]);
    expect(sum(summary.filter((row) => row.kind === 'term'))).toEqual(sum(full.shares));
  });
});

describe('closeVotesSummary (closest votes)', () => {
  const table = closeVotesSummary(rows);
  const summary = parseCloseVotesSummary(reparse(table));

  it('holds only the columns the view needs', () => {
    expect(table.columns).toEqual([
      'session', 'rank', 'vote_id', 'ballot_id', 'committee_report', 'title', 'vote_date',
      'yes', 'no', 'margin', 'session_votes', 'session_narrow',
    ]);
  });

  it('keeps each session\'s closest votes in order, with the session\'s vote and narrow-vote counts', () => {
    for (const session of sessions) {
      const range = sessionRange(session)!;
      const full = closestVotes(rows, { from: range.start, to: range.end });
      const mine = summary.filter((row) => row.session === session);
      expect(mine.map((row) => [row.voteId, row.ballotId, row.committeeReport, row.title, row.voteDate, row.yes, row.no, row.margin]))
        .toEqual(full.slice(0, CLOSE_VOTES_LIMIT)
          .map((v) => [v.voteId, v.ballotId, v.committeeReport, v.title, v.voteDate, v.yes, v.no, v.margin]));
      expect(mine.map((row) => row.rank)).toEqual(mine.map((_row, i) => i + 1));
      for (const row of mine) {
        expect(row.sessionVotes).toBe(full.length);
        expect(row.sessionNarrow).toBe(full.filter((v) => v.margin <= NARROW_MARGIN).length);
      }
    }
  });

  it('keeps no more than the votes the view lists per session', () => {
    const many: BallotPartyRecord[] = Array.from({ length: CLOSE_VOTES_LIMIT + 5 }, (_v, i) => ({
      ...rows[0]!,
      voteId: `X-${i}`,
      ballotId: `X-${i}`,
      yesVotes: 150 + i,
      noVotes: 150,
    }));
    const kept = parseCloseVotesSummary(reparse(closeVotesSummary(many)));
    expect(kept).toHaveLength(CLOSE_VOTES_LIMIT);
    expect(kept[0]?.sessionVotes).toBe(CLOSE_VOTES_LIMIT + 5);
  });

  it('survives titles with commas, quotes and line breaks', () => {
    const odd = { ...rows[0]!, voteId: 'Q-1', ballotId: 'Q-1', title: 'Skatt, "avdrag"\noch mer' };
    const [row] = parseCloseVotesSummary(reparse(closeVotesSummary([odd])));
    expect(row?.title).toBe('Skatt, "avdrag"\noch mer');
  });
});

describe('attendanceSummary (attendance)', () => {
  const table = attendanceSummary(rows);
  const summary = parseAttendanceSummary(reparse(table));

  it('holds only the columns the view needs', () => {
    expect(table.columns).toEqual(['session', 'party', 'present_share', 'party_votes', 'session_votes']);
  });

  it('gives the same attendance as partyAttendance over the full rows, with the session\'s vote count', () => {
    for (const session of sessions) {
      const sessionRows = rows.filter((row) => periodOfVote(row, 'session') === session);
      const full = partyAttendance(sessionRows, 'session');
      const mine = summary.filter((row) => row.session === session);
      expect(mine.map((row) => [row.party, row.presentShare, row.partyVotes]))
        .toEqual(full.map((p) => [p.party, p.presentShare, p.votes]));
      for (const row of mine) expect(row.sessionVotes).toBe(groupPartyRowsByVote(sessionRows).size);
    }
  });
});

// Step 17b (Build and Test loop-back 1): committee workload read the 11 MB
// committee-decisions export in the browser. Its summary keeps one row per
// committee and year with the two counts the view shows.
describe('workloadSummary (committee workload)', () => {
  const documents = parseAnnualCommitteeDocuments(fixtureRows('analytics', 'annual-committee-documents.csv')).records;
  const decisions = parseCommitteeDecisions(fixtureRows('analytics', 'committee-decisions.csv')).records;
  const table = workloadSummary(documents, decisions);
  const summary = parseWorkloadSummary(reparse(table));

  it('holds only the counts per committee and year', () => {
    expect(table.columns).toEqual(['year', 'committee', 'received', 'reported']);
  });

  it('gives the same rows as committeeWorkload over the full sources', () => {
    expect(summary).toEqual(committeeWorkload(documents, decisions));
  });

  it('keeps the totals of the sources: every document counted, every committee report once', () => {
    const received = summary.reduce((sum, row) => sum + row.received, 0);
    const reported = summary.reduce((sum, row) => sum + row.reported, 0);
    expect(received).toBe(documents.reduce((sum, doc) => sum + doc.docCount, 0));
    expect(reported).toBe(new Set(decisions.map((d) => `${d.rm}|${d.committeeReport}`)).size);
  });

  it('skips rows whose counts cannot be read, instead of counting them as 0', () => {
    expect(parseWorkloadSummary([{ year: '2024', committee: 'FIU', received: 'x', reported: '1' }])).toEqual([]);
    expect(parseWorkloadSummary([{ year: '', committee: 'FIU', received: '1', reported: '1' }])).toEqual([]);
    expect(parseWorkloadSummary([{ year: '2024', committee: '', received: '1', reported: '1' }])).toEqual([]);
  });
});

// Step 17b: attendance read the 554 KB member export (60 columns) for a list
// of names. Its summary keeps the serving members and the columns the lookup reads.
describe('attendanceMembersSummary (attendance member lookup)', () => {
  const politicians = parsePoliticians(fixtureRows('analytics', 'politicians.csv')).records;
  const table = attendanceMembersSummary(politicians);
  const members = parsePoliticians(reparse(table)).records;

  it('holds only the columns the member lookup reads', () => {
    expect(table.columns).toEqual(['person_id', 'first_name', 'last_name', 'party', 'active']);
  });

  it('keeps every serving member, and only those, with their ids as written', () => {
    const serving = politicians.filter((p) => p.active);
    expect(serving.length).toBeLessThan(politicians.length);
    expect(members.map((m) => [m.personId, m.firstName, m.lastName, m.party, m.active]))
      .toEqual(serving.map((m) => [m.personId, m.firstName, m.lastName, m.party, true]));
  });

  it('is empty, not an error, when no member is serving', () => {
    expect(attendanceMembersSummary(politicians.filter((p) => !p.active)).rows).toEqual([]);
  });
});

describe('parsers', () => {
  it('skip rows whose numbers cannot be read, instead of counting them as 0', () => {
    expect(parseAttendanceSummary([{ session: '2024/25', party: 'S', present_share: 'x', party_votes: '1', session_votes: '1' }]))
      .toEqual([]);
    expect(parseAlignmentSummary([{ period_kind: 'year', period: '2024', latest: '0', party: 'S',
      with_government: '1', counted: '1', ballots_counted: '1' }])).toEqual([]);
    expect(parseCloseVotesSummary([{ session: '2024/25', rank: '', vote_id: 'A' }])).toEqual([]);
  });
});

const REAL_BALLOTS = join(ROOT, 'cia-data', 'view_riksdagen_committee_ballot_decision_party_summary.csv');
const REAL_ROLES = join(ROOT, 'cia-data', 'view_riksdagen_goverment_role_member_sample.csv');

describe.runIf(existsSync(REAL_BALLOTS) && existsSync(REAL_ROLES))('on the real CIA export', () => {
  const parse = (path: string): CSVRow[] => Papa.parse<CSVRow>(readFileSync(path, 'utf8'), { header: true, skipEmptyLines: true }).data;
  const realRows = parseBallotPartyRows(parse(REAL_BALLOTS)).records;
  const realRoles = parseGovernmentRoles(parse(REAL_ROLES)).records;

  it.each([
    ['government-alignment', () => alignmentSummary(realRows, realRoles)],
    ['close-votes', () => closeVotesSummary(realRows)],
    ['attendance', () => attendanceSummary(realRows)],
  ] as const)('%s stays under 200 KB', (_name, make) => {
    const csv = summaryCsv(make());
    expect(csv.split('\n').length).toBeGreaterThan(2);
    expect(Buffer.byteLength(csv, 'utf8')).toBeLessThan(200 * 1024);
  });
});

const REAL_DOCUMENTS = join(ROOT, 'cia-data', 'distribution_annual_committee_documents.csv');
const REAL_DECISIONS = join(ROOT, 'cia-data', 'view_riksdagen_committee_decisions.csv');
const REAL_MEMBERS = join(ROOT, 'cia-data', 'view_riksdagen_politician_sample.csv');

describe.runIf([REAL_DOCUMENTS, REAL_DECISIONS, REAL_MEMBERS].every(existsSync))('on the real committee and member exports (Step 17b)', () => {
  const parse = (path: string): CSVRow[] => Papa.parse<CSVRow>(readFileSync(path, 'utf8'), { header: true, skipEmptyLines: true }).data;

  it('committee-workload stays under 200 KB, holding years and committees', () => {
    const table = workloadSummary(
      parseAnnualCommitteeDocuments(parse(REAL_DOCUMENTS)).records,
      parseCommitteeDecisions(parse(REAL_DECISIONS)).records,
    );
    const csv = summaryCsv(table);
    expect(table.rows.length).toBeGreaterThan(10);
    expect(Buffer.byteLength(csv, 'utf8')).toBeLessThan(200 * 1024);
  });

  it('attendance-members stays under 200 KB, holding the serving members', () => {
    const table = attendanceMembersSummary(parsePoliticians(parse(REAL_MEMBERS)).records);
    expect(table.rows.length).toBeGreaterThan(100);
    expect(Buffer.byteLength(summaryCsv(table), 'utf8')).toBeLessThan(200 * 1024);
  });
});
