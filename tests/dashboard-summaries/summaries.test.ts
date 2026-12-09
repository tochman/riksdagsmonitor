/**
 * @file tests/dashboard-summaries/summaries.test.ts
 * @description The small per-view summaries the prebuild writes from the
 * 14 MB ballot export (U5, Step 17a, AC1.7.1). Each summary holds only the
 * columns and rows its view needs, and gives the same figures as U3's
 * analytics over the full rows: the same shares for votes with the
 * government (AC5.1.2), the same closest votes and counts. On the real data
 * each summary stays under 200 KB. US-0106 U4: attendance reads the yearly
 * party votes export and the member risk summary instead.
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
  parseAttendanceMembersSummary,
  parseAttendanceSummary,
  parseCloseVotesSummary,
  parsePartyVoteRows,
  parseRiskMemberRows,
  parseWorkloadSummary,
  summaryCsv,
  workloadSummary,
  type SummaryTable,
} from '../../src/browser/dashboard-views/summaries.js';
import { governmentAlignment } from '../../src/browser/shared/analytics/alignment.js';
import { closestVotes } from '../../src/browser/shared/analytics/close-votes.js';
import { periodOfVote } from '../../src/browser/shared/analytics/periods.js';
import { committeeWorkload } from '../../src/browser/shared/analytics/workload.js';
import {
  parseAnnualCommitteeDocuments,
  parseBallotPartyRows,
  parseCommitteeDecisions,
  parseGovernmentRoles,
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

// US-0106 U4: attendance per party and full year, from the yearly party votes export.
describe('attendanceSummary (attendance)', () => {
  const years = parsePartyVoteRows(fixtureRows('analytics', 'annual-party-votes.csv')).records;
  const table = attendanceSummary(years, 2025);
  const summary = parseAttendanceSummary(reparse(table));

  it('holds only the columns the views need', () => {
    expect(table.columns).toEqual(['year', 'party', 'votes', 'absent', 'present_share']);
  });

  it('keeps the votes and votes missed of every party and full year, without the no-party row', () => {
    expect(summary).toEqual([
      { year: 2024, party: 'M', votes: 800, absent: 200 },
      { year: 2024, party: 'S', votes: 1000, absent: 100 },
      { year: 2025, party: 'M', votes: 1000, absent: 120 },
      { year: 2025, party: 'S', votes: 2000, absent: 300 },
    ]);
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

// US-0106 U4: the member lookup reads the member risk summary, the figure the
// member's profile shows (attendance in the last year).
describe('attendanceMembersSummary (attendance member lookup)', () => {
  const risk = parseRiskMemberRows(fixtureRows('analytics', 'politician-risk-summary.csv')).records;
  const table = attendanceMembersSummary(risk);

  it('holds only the columns the member lookup reads', () => {
    expect(table.columns).toEqual(['person_id', 'first_name', 'last_name', 'party', 'votes', 'present_share']);
  });

  it('keeps every member with the ids as written, the votes in the last year and 100 − the absence rate', () => {
    expect(parseAttendanceMembersSummary(reparse(table))).toEqual([
      { personId: '0100000000001', firstName: 'Anna', lastName: 'Andersson', party: 'S', votes: 80, presentShare: 87.5 },
    ]);
  });
});

describe('parsers', () => {
  it('skip rows whose numbers cannot be read, instead of counting them as 0', () => {
    expect(parseAttendanceSummary([{ year: 'x', party: 'S', votes: '1', absent: '0', present_share: '100' }])).toEqual([]);
    expect(parseAttendanceMembersSummary([{ person_id: '', first_name: 'A', last_name: 'B', party: 'S', votes: '1', present_share: '9' }]))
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
  ] as const)('%s stays under 200 KB', (_name, make) => {
    const csv = summaryCsv(make());
    expect(csv.split('\n').length).toBeGreaterThan(2);
    expect(Buffer.byteLength(csv, 'utf8')).toBeLessThan(200 * 1024);
  });
});

const REAL_DOCUMENTS = join(ROOT, 'cia-data', 'distribution_annual_committee_documents.csv');
const REAL_DECISIONS = join(ROOT, 'cia-data', 'view_riksdagen_committee_decisions.csv');
const REAL_MEMBERS = join(ROOT, 'cia-data', 'risk', 'view_politician_risk_summary_sample.csv');

describe.runIf([REAL_DOCUMENTS, REAL_DECISIONS, REAL_MEMBERS].every(existsSync))('on the real committee and member exports (Step 17b; US-0106 U4)', () => {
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

  it('attendance-members stays under 200 KB, holding every member of the risk summary', () => {
    const table = attendanceMembersSummary(parseRiskMemberRows(parse(REAL_MEMBERS)).records);
    expect(table.rows.length).toBe(410);
    expect(Buffer.byteLength(summaryCsv(table), 'utf8')).toBeLessThan(200 * 1024);
  });
});
