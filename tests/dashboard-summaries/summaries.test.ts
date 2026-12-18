/**
 * @file tests/dashboard-summaries/summaries.test.ts
 * @description The small per-view summaries the prebuild writes from the
 * 14 MB ballot export (U5, Step 17a, AC1.7.1). Each summary holds only the
 * columns and rows its view needs, and gives the same figures as U3's
 * analytics over the full rows: the same shares for votes with the
 * government (AC5.1.2), the same closest votes and counts. On the real data
 * each summary stays under 200 KB. US-0106 U4: attendance reads the yearly
 * party votes export and the member risk summary instead. US-0106 U5: the
 * closest votes are those of one session, with every session's counts.
 * US-0106 U6: votes with the government likewise, with every term's counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';

import {
  CLOSE_MARGIN,
  CLOSE_VOTES_SHOWN,
  FULL_RECORDS_VOTES,
  alignmentSummary,
  alignmentTermsSummary,
  analyseAlignment,
  analyseCloseVotes,
  attendanceMembersSummary,
  attendanceSummary,
  closeVotesSessionsSummary,
  closeVotesSummary,
  parseAlignmentSummary,
  parseAlignmentTerms,
  parseAttendanceMembersSummary,
  parseAttendanceSummary,
  parseCloseVotesSessions,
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

// US-0106 U6: the chosen session's alignment, and every term's.
describe('alignmentSummary and alignmentTermsSummary (votes with the government)', () => {
  const analysis = analyseAlignment(rows, roles);
  const summary = parseAlignmentSummary(reparse(alignmentSummary(analysis)));
  const perTerm = parseAlignmentTerms(reparse(alignmentTermsSummary(analysis)));

  it('hold only the columns the views need', () => {
    expect(alignmentSummary(analysis).columns)
      .toEqual(['session', 'party', 'with_government', 'counted', 'ballots_counted', 'in_government', 'seats']);
    expect(alignmentTermsSummary(analysis).columns)
      .toEqual(['term', 'party', 'with_government', 'counted', 'ballots_counted', 'in_government', 'seats', 'full_records']);
  });

  it('give the chosen session the same shares as governmentAlignment over its rows (AC5.1.2)', () => {
    // No fixture session has full records, so the one with the most counted votes is chosen.
    expect(analysis.chosen?.period).toBe('2024/25');
    const full = governmentAlignment(rows.filter((row) => periodOfVote(row, 'session') === '2024/25'), roles, 'session');
    expect(summary.map((row) => [row.session, row.party, row.withGovernment, row.counted, row.ballotsCounted]))
      .toEqual(full.shares.map((share) => ['2024/25', share.party, share.withGovernment, share.counted, full.ballotsCounted]));
  });

  it('flag the parties in government on the session\'s last vote, with each party\'s seats on that vote', () => {
    expect(summary.map((row) => [row.party, row.inGovernment, row.seats]))
      .toEqual([['KD', true, 19], ['M', true, 68], ['S', false, 100], ['SD', false, 73]]);
  });

  it('give every term the same shares as governmentAlignment, and mark none of the thin fixture terms as full', () => {
    // A term with no counted vote (2006–2010 has no minister on its vote's date) has no rows.
    expect([...new Set(perTerm.map((row) => row.term))]).toEqual(['2018–2022', '2022–2026']);
    for (const term of terms) {
      const full = governmentAlignment(rows.filter((row) => periodOfVote(row, 'term') === term), roles, 'term');
      const mine = perTerm.filter((row) => row.term === term);
      expect(mine.map((row) => [row.party, row.withGovernment, row.counted, row.ballotsCounted]), term)
        .toEqual(full.shares.map((share) => [share.party, share.withGovernment, share.counted, full.ballotsCounted]));
    }
    expect(perTerm.some((row) => row.fullRecords)).toBe(false);
  });
});

// US-0106 U5: the closest votes of one session, and every session's counts.
describe('closeVotesSummary and closeVotesSessionsSummary (closest votes)', () => {
  const analysis = analyseCloseVotes(rows);
  const summary = parseCloseVotesSummary(reparse(closeVotesSummary(analysis)));
  const perSession = parseCloseVotesSessions(reparse(closeVotesSessionsSummary(analysis)));

  it('hold only the columns the views need', () => {
    expect(closeVotesSummary(analysis).columns).toEqual([
      'session', 'rank', 'vote_id', 'ballot_id', 'committee_report', 'title', 'vote_date', 'yes', 'no', 'margin',
    ]);
    expect(closeVotesSessionsSummary(analysis).columns).toEqual(['session', 'votes', 'close_votes', 'full_records',
      'left_out', 'left_out_report', 'left_out_yes', 'left_out_no', 'left_out_abstain']);
  });

  it('keep the chosen session\'s closest votes as closestVotes orders them, at most the votes the chart shows', () => {
    // No fixture session has full records, so the one with the most votes is chosen.
    expect(FULL_RECORDS_VOTES).toBe(200);
    expect(analysis.chosen?.session).toBe('2024/25');
    const range = sessionRange('2024/25')!;
    const full = closestVotes(rows, { from: range.start, to: range.end });
    expect(summary.map((row) => [row.session, row.voteId, row.ballotId, row.committeeReport, row.title, row.voteDate, row.yes, row.no, row.margin]))
      .toEqual(full.slice(0, CLOSE_VOTES_SHOWN)
        .map((v) => ['2024/25', v.voteId, v.ballotId, v.committeeReport, v.title, v.voteDate, v.yes, v.no, v.margin]));
    expect(summary.map((row) => row.rank)).toEqual(summary.map((_row, i) => i + 1));
    const many: BallotPartyRecord[] = Array.from({ length: CLOSE_VOTES_SHOWN + 5 }, (_v, i) => ({
      ...rows[0]!, voteId: `X-${i}`, ballotId: `X-${i}`, yesVotes: 150 + i, noVotes: 150, partyTotalVotes: 349,
    }));
    expect(parseCloseVotesSummary(reparse(closeVotesSummary(analyseCloseVotes(many))))).toHaveLength(CLOSE_VOTES_SHOWN);
  });

  it('count every session\'s votes and its close votes, under a margin of 10', () => {
    expect(CLOSE_MARGIN).toBe(10);
    expect(perSession.map((s) => s.session)).toEqual(sessions);
    for (const row of perSession) {
      const range = sessionRange(row.session)!;
      const full = closestVotes(rows, { from: range.start, to: range.end });
      expect(row.votes, row.session).toBe(full.length);
      expect(row.closeVotes, row.session).toBe(full.filter((v) => v.margin < CLOSE_MARGIN).length);
      expect(row.fullRecords, row.session).toBe(false);
    }
  });

  it('survives titles with commas, quotes and line breaks', () => {
    const odd = { ...rows[0]!, voteId: 'Q-1', ballotId: 'Q-1', title: 'Skatt, "avdrag"\noch mer' };
    const [row] = parseCloseVotesSummary(reparse(closeVotesSummary(analyseCloseVotes([odd]))));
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
    expect(parseAlignmentSummary([{ session: '2013/14', party: 'S', with_government: 'x', counted: '1', ballots_counted: '1',
      in_government: '0', seats: '112' }])).toEqual([]);
    expect(parseAlignmentTerms([{ term: '2010–2014', party: '', with_government: '1', counted: '1', ballots_counted: '1',
      in_government: '0', seats: '112', full_records: '1' }])).toEqual([]);
    expect(parseCloseVotesSummary([{ session: '2024/25', rank: '', vote_id: 'A' }])).toEqual([]);
    expect(parseCloseVotesSessions([{ session: '2013/14', votes: 'x', close_votes: '6', full_records: '1' }])).toEqual([]);
  });

  it('read the left-out votes of a session, and no left-out vote from a row without them', () => {
    expect(parseCloseVotesSessions([{ session: '2013/14', votes: '488', close_votes: '6', full_records: '1', left_out: '12',
      left_out_report: 'FiU18', left_out_yes: '21', left_out_no: '18', left_out_abstain: '268' }])).toEqual([{
      session: '2013/14', votes: 488, closeVotes: 6, fullRecords: true, leftOut: 12,
      leftOutClosest: { report: 'FiU18', yes: 21, no: 18, abstain: 268 },
    }]);
    expect(parseCloseVotesSessions([{ session: '2002/03', votes: '435', close_votes: '10', full_records: '1' }])).toEqual([{
      session: '2002/03', votes: 435, closeVotes: 10, fullRecords: true, leftOut: 0, leftOutClosest: null,
    }]);
  });
});

const REAL_BALLOTS = join(ROOT, 'cia-data', 'view_riksdagen_committee_ballot_decision_party_summary.csv');
const REAL_ROLES = join(ROOT, 'cia-data', 'view_riksdagen_goverment_role_member_sample.csv');

describe.runIf(existsSync(REAL_BALLOTS) && existsSync(REAL_ROLES))('on the real CIA export', () => {
  const parse = (path: string): CSVRow[] => Papa.parse<CSVRow>(readFileSync(path, 'utf8'), { header: true, skipEmptyLines: true }).data;
  const realRows = parseBallotPartyRows(parse(REAL_BALLOTS)).records;
  const realRoles = parseGovernmentRoles(parse(REAL_ROLES)).records;

  it.each([
    ['government-alignment', () => alignmentSummary(analyseAlignment(realRows, realRoles))],
    ['government-alignment-terms', () => alignmentTermsSummary(analyseAlignment(realRows, realRoles))],
    ['close-votes', () => closeVotesSummary(analyseCloseVotes(realRows))],
    ['close-votes-sessions', () => closeVotesSessionsSummary(analyseCloseVotes(realRows))],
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
    const rows = parse(REAL_MEMBERS);
    const table = attendanceMembersSummary(parseRiskMemberRows(rows).records);
    expect(rows.length).toBeGreaterThan(300);
    expect(table.rows.length).toBe(rows.length);
    expect(Buffer.byteLength(summaryCsv(table), 'utf8')).toBeLessThan(200 * 1024);
  });
});
