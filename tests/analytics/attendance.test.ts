/**
 * @module Tests/Analytics/Attendance
 * @description Attendance by party (weighted by votes) and by member (U3, US5.3, AC5.3.1, AC5.3.2).
 *
 * Worked values for `ballots.csv`, session 2024/25 (B-0004..B-0006): S absent 5+7+5 of 100+107+100,
 * M 2+3+8 of 68×3, KD 0+1+2 of 19×3, SD 3+2+3 of 73×3. Session 2019/20 (B-0001, B-0002): S 10+5 of 200,
 * MP 1+6 of 32, M 5+2 of 140, SD 2+2 of 124.
 * `member-behaviour.csv`: member …001 has 90 ballots at 4.5 % absence in May 2026 and 93 at 10.25 % in
 * June; member …002 has 0 ballots in June.
 */
import { describe, expect, it } from 'vitest';

import { memberAttendance, partyAttendance } from '../../src/browser/shared/analytics/attendance.js';
import { parseBallotPartyRows, parseMemberBehaviour } from '../../src/browser/shared/analytics/records.js';
import { loadFixture } from './fixture-loader.js';

const rows = parseBallotPartyRows(loadFixture('ballots.csv')).records;
const behaviour = parseMemberBehaviour(loadFixture('member-behaviour.csv')).records;

describe('partyAttendance', () => {
  it('weights party attendance by votes per session', () => {
    const session = partyAttendance(rows, 'session').filter(a => a.period === '2024/25');
    expect(session.map(a => a.party)).toEqual(['KD', 'M', 'S', 'SD']);
    const byParty = Object.fromEntries(session.map(a => [a.party, a]));
    expect(byParty.S.presentShare).toBeCloseTo(290 / 307, 10);
    expect(byParty.M.presentShare).toBeCloseTo(191 / 204, 10);
    expect(byParty.KD.presentShare).toBeCloseTo(54 / 57, 10);
    expect(byParty.SD.presentShare).toBeCloseTo(211 / 219, 10);
    expect(session.every(a => a.votes === 3)).toBe(true);
  });

  it('works per term and counts a fully absent party as 0 present, not missing', () => {
    const term = partyAttendance(rows, 'term');
    const s2018 = term.find(a => a.party === 'S' && a.period === '2018–2022');
    expect(s2018?.presentShare).toBeCloseTo(185 / 200, 10);
    expect(term.find(a => a.party === 'MP')?.presentShare).toBeCloseTo(25 / 32, 10);
    expect(term.find(a => a.party === 'L')).toEqual({ party: 'L', period: '2022–2026', presentShare: 0, votes: 1 });
  });

  it('counts a duplicated party row of one ballot once', () => {
    const m = partyAttendance(rows, 'session').find(a => a.party === 'M' && a.period === '2022/23');
    expect(m).toEqual({ party: 'M', period: '2022/23', presentShare: 66 / 68, votes: 1 });
  });
});

describe('memberAttendance', () => {
  it('gives 100 minus the ballot-weighted absence rate for the period', () => {
    expect(memberAttendance(behaviour, '0100000000001', { start: '2026-06-01', end: '2026-06-30' })).toBeCloseTo(89.75, 10);
    expect(memberAttendance(behaviour, '0100000000001', { start: '2026-05-01', end: '2026-06-30' }))
      .toBeCloseTo(100 - (90 * 4.5 + 93 * 10.25) / 183, 10);
  });

  it('gives "no data" (null), never 0, for a member with no row or zero ballots', () => {
    expect(memberAttendance(behaviour, '0100000000002', { start: '2026-06-01', end: '2026-06-30' })).toBeNull();
    expect(memberAttendance(behaviour, '0999999999999', { start: '2026-06-01', end: '2026-06-30' })).toBeNull();
    expect(memberAttendance(behaviour, '0100000000001', { start: '2025-01-01', end: '2025-12-31' })).toBeNull();
  });
});
