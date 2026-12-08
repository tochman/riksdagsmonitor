/**
 * @module Tests/Analytics/CloseVotes
 * @description The closest votes, smallest margin first (U3, US5.2, AC5.2.1).
 *
 * Margins in `ballots.csv`: B-0006 16 (2025-06-18), B-0005 16 (2025-03-12), B-0001 20, B-0003 58,
 * B-0004 60, B-0000 90, B-0002 93.
 */
import { describe, expect, it } from 'vitest';

import { closestVotes } from '../../src/browser/shared/analytics/close-votes.js';
import type { CloseVote } from '../../src/browser/shared/analytics/close-votes.js';
import { parseBallotPartyRows } from '../../src/browser/shared/analytics/records.js';
import type { BallotPartyRecord } from '../../src/browser/shared/analytics/records.js';
import { loadFixture } from './fixture-loader.js';

const rows = parseBallotPartyRows(loadFixture('ballots.csv')).records;

describe('closestVotes', () => {
  it('orders by smallest margin first, breaking ties by date, newest first', () => {
    expect(closestVotes(rows).map(v => v.ballotId)).toEqual([
      'B-0006', 'B-0005', 'B-0001', 'B-0003', 'B-0004', 'B-0000', 'B-0002',
    ]);
  });

  it('carries yes, no, margin, title and committee report for the vote details link', () => {
    const expected: CloseVote = {
      voteId: 'B-0005:SAKFRÅGAN',
      ballotId: 'B-0005',
      title: 'Riksbankens förvaltning',
      committeeReport: 'FiU23',
      rm: '2024/25',
      voteDate: '2025-03-12',
      yes: 135,
      no: 119,
      margin: 16,
    };
    expect(closestVotes(rows)[1]).toEqual(expected);
  });

  it('counts the party rows of one ballot, including a duplicated row, as one vote', () => {
    const votes = closestVotes(rows);
    expect(votes).toHaveLength(7);
    expect(votes.filter(v => v.ballotId === 'B-0003')).toHaveLength(1);
  });

  it('keeps the two votes of one ballot apart when it holds two concerns', () => {
    const base = rows.find(r => r.ballotId === 'B-0001') as BallotPartyRecord;
    const votes = closestVotes([
      base,
      { ...base, voteId: 'B-0001:MOTIVERING', concern: 'MOTIVERING', yesVotes: 120, noVotes: 119 },
    ]);
    expect(votes.map(v => [v.voteId, v.margin])).toEqual([['B-0001:MOTIVERING', 1], ['B-0001:SAKFRÅGAN', 20]]);
  });

  it('limits the list and filters by date range', () => {
    expect(closestVotes(rows, { limit: 2 }).map(v => v.ballotId)).toEqual(['B-0006', 'B-0005']);
    expect(closestVotes(rows, { from: '2020-01-01', to: '2023-12-31' }).map(v => v.ballotId))
      .toEqual(['B-0001', 'B-0003', 'B-0002']);
    expect(closestVotes([])).toEqual([]);
  });
});
