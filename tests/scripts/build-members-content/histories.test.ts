/**
 * @module tests/scripts/build-members-content/histories
 * @description Members' voting histories (unit U8, AC8.6.1, AC8.6.2): the
 * members seated this term, the sessions of the term, every vote of the
 * term newest first with its date, matter and vote, a mid-term member's
 * history starting at their first vote with the date they took their seat,
 * duplicates across pages removed, and the picker index.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseCSV } from '../../../src/browser/cia/csv-utils.js';
import { termFor } from '../../../src/browser/shared/analytics/periods.js';
import {
  buildHistory,
  buildHistoryIndex,
  seatedMembers,
  termSessions,
} from '../../../scripts/build-members-content/histories.js';
import type { RiksdagVote } from '../../../scripts/build-members-content/riksdag-votes.js';

const TODAY = '2028-06-01';
const TERM = termFor(TODAY)!;
const GENERATED_AT = '2028-06-01T04:30:00.000Z';
const ROWS = parseCSV(readFileSync(resolve(process.cwd(), 'tests/fixtures/members/politicians.csv'), 'utf8'));

function vote(overrides: Partial<RiksdagVote>): RiksdagVote {
  return { voteId: 'v1', date: '2027-03-01', session: '2026/27', matter: 'FiU1', point: '1', subject: 'sakfrågan', vote: 'yes', ...overrides };
}

describe('seatedMembers', () => {
  it('lists the members seated now, with their party and the restored leading zero of the id', () => {
    const members = seatedMembers(ROWS, TERM);
    expect(members.map((member) => member.personId)).toEqual(['0999000000001', '0999000000002']);
    expect(members[0]).toEqual({ personId: '0999000000001', name: 'Test Ledamot', party: 'S', tookSeatOn: null });
  });

  it('gives a mid-term member the date they took their seat (AC8.6.2)', () => {
    expect(seatedMembers(ROWS, TERM)[1]).toEqual({ personId: '0999000000002', name: 'Mitt Iperioden', party: 'M', tookSeatOn: '2028-03-01' });
  });
});

describe('termSessions', () => {
  it('lists every session from the start of the term to today', () => {
    expect(termSessions(TERM, TODAY)).toEqual(['2026/27', '2027/28']);
    expect(termSessions(termFor('2022-12-01')!, '2026-05-01')).toEqual(['2022/23', '2023/24', '2024/25', '2025/26']);
  });
});

describe('buildHistory', () => {
  const member = { personId: '0999000000001', name: 'Test Ledamot', party: 'S', tookSeatOn: null };

  it('lists every vote of the term newest first, with date, matter and vote (AC8.6.1)', () => {
    const history = buildHistory(member, [
      vote({ voteId: 'a', date: '2026-10-14', matter: 'JuU5', vote: 'absent' }),
      vote({ voteId: 'b', date: '2027-12-02', matter: 'UbU3', vote: 'no' }),
      vote({ voteId: 'c', date: '2027-02-25', matter: 'FiU1', vote: 'yes' }),
    ], { term: TERM, generatedAt: GENERATED_AT });
    expect(history.votes.map((entry) => entry.date)).toEqual(['2027-12-02', '2027-02-25', '2026-10-14']);
    expect(history.votes[0]).toEqual({ voteId: 'b', date: '2027-12-02', session: '2026/27', matter: 'UbU3', point: '1', subject: 'sakfrågan', vote: 'no' });
    expect(history).toMatchObject({ version: 1, personId: '0999000000001', name: 'Test Ledamot', party: 'S', term: TERM.id, termStart: TERM.start, generatedAt: GENERATED_AT, firstVoteDate: '2026-10-14' });
  });

  it("starts a mid-term member's history at their first vote, with the seat date (AC8.6.2)", () => {
    const midTerm = { personId: '0999000000002', name: 'Mitt Iperioden', party: 'M', tookSeatOn: '2028-03-01' };
    const history = buildHistory(midTerm, [vote({ voteId: 'x', date: '2028-03-08' }), vote({ voteId: 'y', date: '2028-05-20' })], { term: TERM, generatedAt: GENERATED_AT });
    expect(history.tookSeatOn).toBe('2028-03-01');
    expect(history.firstVoteDate).toBe('2028-03-08');
    expect(history.votes.at(-1)?.date).toBe('2028-03-08');
  });

  it('removes duplicates across pages and leaves out votes from before the term', () => {
    const history = buildHistory(member, [
      vote({ voteId: 'same', date: '2027-01-10' }),
      vote({ voteId: 'same', date: '2027-01-10' }),
      vote({ voteId: 'old', date: '2026-05-10', session: '2025/26' }),
    ], { term: TERM, generatedAt: GENERATED_AT });
    expect(history.votes.map((entry) => entry.voteId)).toEqual(['same']);
  });

  it('has no first vote date for a member without votes', () => {
    const history = buildHistory(member, [], { term: TERM, generatedAt: GENERATED_AT });
    expect(history.votes).toEqual([]);
    expect(history.firstVoteDate).toBeNull();
  });
});

describe('buildHistoryIndex', () => {
  it('lists every member with id, name and party, sorted by name for the picker', () => {
    const index = buildHistoryIndex(seatedMembers(ROWS, TERM), { term: TERM, generatedAt: GENERATED_AT });
    expect(index).toEqual({
      version: 1,
      generatedAt: GENERATED_AT,
      term: TERM.id,
      members: [
        { id: '0999000000002', name: 'Mitt Iperioden', party: 'M' },
        { id: '0999000000001', name: 'Test Ledamot', party: 'S' },
      ],
    });
  });
});
