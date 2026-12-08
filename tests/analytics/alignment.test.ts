/**
 * @module Tests/Analytics/Alignment
 * @description Votes with the government, per party, session and term (U3, US5.1, AC5.1.2).
 *
 * Worked values for `ballots.csv` with `government-roles.csv`:
 * - B-0000 (2010): no minister on the date, so the ballot is skipped.
 * - B-0001 (gov S+MP, side yes): S yes, MP yes, M no, SD no.
 * - B-0002 (gov S+MP, side no: 10 yes v 95 no): S no, MP yes, M no, SD yes.
 * - B-0003 (gov M+KD, L's role ended 2022-12-31, side yes): S no, M yes (row duplicated), KD yes,
 *   SD yes, L cast no yes or no vote so is left out.
 * - B-0004..B-0006 (gov M+KD, side yes): S no, M yes, KD yes, SD yes (B-0005 52 v 19, B-0006 36 v 34).
 */
import { describe, expect, it } from 'vitest';

import { governmentAlignment } from '../../src/browser/shared/analytics/alignment.js';
import type { AlignmentShare } from '../../src/browser/shared/analytics/alignment.js';
import { parseBallotPartyRows, parseGovernmentRoles } from '../../src/browser/shared/analytics/records.js';
import type { BallotPartyRecord } from '../../src/browser/shared/analytics/records.js';
import { loadFixture } from './fixture-loader.js';

const rows = parseBallotPartyRows(loadFixture('ballots.csv')).records;
const roles = parseGovernmentRoles(loadFixture('government-roles.csv')).records;

function share(party: string, period: string, withGovernment: number, counted: number): AlignmentShare {
  return { party, period, withGovernment, counted, share: withGovernment / counted };
}

describe('governmentAlignment', () => {
  it('gives the share per party and session that matches the fixture', () => {
    const result = governmentAlignment(rows, roles, 'session');
    expect(result.shares).toEqual([
      share('M', '2019/20', 1, 2),
      share('MP', '2019/20', 1, 2),
      share('S', '2019/20', 2, 2),
      share('SD', '2019/20', 0, 2),
      share('KD', '2022/23', 1, 1),
      share('M', '2022/23', 1, 1),
      share('S', '2022/23', 0, 1),
      share('SD', '2022/23', 1, 1),
      share('KD', '2024/25', 3, 3),
      share('M', '2024/25', 3, 3),
      share('S', '2024/25', 0, 3),
      share('SD', '2024/25', 3, 3),
    ]);
    expect(result.ballotsCounted).toBe(6);
  });

  it('gives the share per party and term', () => {
    const { shares } = governmentAlignment(rows, roles, 'term');
    expect(shares.filter(s => s.period === '2022–2026')).toEqual([
      share('KD', '2022–2026', 4, 4),
      share('M', '2022–2026', 4, 4),
      share('S', '2022–2026', 0, 4),
      share('SD', '2022–2026', 4, 4),
    ]);
    expect(shares.find(s => s.party === 'MP' && s.period === '2018–2022')).toEqual(share('MP', '2018–2022', 1, 2));
  });

  it('leaves a party out of a ballot where it cast no yes or no vote, and counts a duplicated row once', () => {
    const { shares } = governmentAlignment(rows, roles, 'session');
    expect(shares.some(s => s.party === 'L')).toBe(false);
    expect(shares.find(s => s.party === 'M' && s.period === '2022/23')?.counted).toBe(1);
  });

  it('skips and counts a ballot with no government data for its date', () => {
    const result = governmentAlignment(rows, roles, 'session');
    expect(result.skipped).toEqual({ noGovernment: 1, noGovernmentSide: 0 });
    expect(result.shares.some(s => s.period === '2009/10')).toBe(false);
  });

  it('skips a ballot where the government parties split evenly or cast no vote', () => {
    const base = rows.find(r => r.ballotId === 'B-0004' && r.party === 'M') as BallotPartyRecord;
    const tied: BallotPartyRecord[] = [
      { ...base, party: 'M', partyYesVotes: 10, partyNoVotes: 0 },
      { ...base, party: 'KD', partyYesVotes: 0, partyNoVotes: 10 },
      { ...base, party: 'S', partyYesVotes: 0, partyNoVotes: 90 },
    ];
    const result = governmentAlignment(tied, roles, 'session');
    expect(result.shares).toEqual([]);
    expect(result.skipped).toEqual({ noGovernment: 0, noGovernmentSide: 1 });
  });

  it('returns no shares for no rows', () => {
    expect(governmentAlignment([], roles, 'term')).toEqual({
      shares: [],
      ballotsCounted: 0,
      skipped: { noGovernment: 0, noGovernmentSide: 0 },
    });
  });
});
