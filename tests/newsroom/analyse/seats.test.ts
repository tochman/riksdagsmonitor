/**
 * @module tests/newsroom/analyse/seats
 * @description Which groups of parties have a majority, worked out from the
 * official result and not by a model (US-0207). An article of 2026-12-17 said
 * that no group of fewer than four parties had one; S, M and SD have 231 seats.
 */

import { describe, expect, it } from 'vitest';

import { MAX_SEAT_CHARS, majorityGroups, seatText } from '../../../scripts/newsroom/analyse/seats.js';
import type { ResultSummary } from '../../../scripts/newsroom/bundle/types.js';
import { makeResultSummary } from '../bundle/builders.js';

const resultOf = (seats: Readonly<Record<string, number>>): ResultSummary => ({
  ...makeResultSummary(),
  parties: Object.entries(seats).map(([party, count]) => ({ party, voteShare: 1, seats: count, seatChange: 0 })),
});

const RESULT_2026 = resultOf({ S: 99, C: 25, KD: 22, L: 19, MP: 22, M: 70, SD: 62, V: 30 });

describe('the groups with a majority', () => {
  const { total, majority, groups } = majorityGroups(RESULT_2026.parties);

  it('are counted from the seats of the result', () => {
    expect([total, majority]).toEqual([349, 175]);
    expect(groups).toHaveLength(25);
  });

  it('hold the groups of three that the article of 2026-12-17 denied, the largest parties first', () => {
    const three = groups.filter(({ parties }) => parties.length === 3);
    expect(three).toContainEqual({ parties: ['S', 'M', 'SD'], seats: 231 });
    expect(three).toContainEqual({ parties: ['S', 'M', 'V'], seats: 199 });
    expect(groups.filter(({ parties }) => parties.length < 3)).toEqual([]);
  });

  it('each reach the majority, and lose it without any one of their parties', () => {
    const seatsOf = new Map(RESULT_2026.parties.map(({ party, seats }) => [party, seats]));
    for (const { parties, seats } of groups) {
      expect(parties.reduce((sum, party) => sum + (seatsOf.get(party) ?? 0), 0)).toBe(seats);
      expect(seats).toBeGreaterThanOrEqual(majority);
      for (const party of parties) expect(seats - (seatsOf.get(party) ?? 0)).toBeLessThan(majority);
    }
  });

  it('are one party when one has a majority alone, and never hold a party without seats', () => {
    expect(majorityGroups(resultOf({ A: 60, B: 40, C: 0 }).parties).groups).toEqual([{ parties: ['A'], seats: 60 }]);
  });

  it('do not count half the seats as a majority', () => {
    expect(majorityGroups(resultOf({ A: 50, B: 30, C: 20 }).parties).groups).toEqual([{ parties: ['A', 'B'], seats: 80 }, { parties: ['A', 'C'], seats: 70 }]);
  });
});

describe('the text for the specialists, the writer and the source reviewer', () => {
  it('gives the majority, the fewest parties that reach it, and every group with its sum', () => {
    const text = seatText(RESULT_2026) ?? '';
    expect(text).toContain('349 seats');
    expect(text).toContain('175');
    expect(text).toContain('at least 3 parties');
    expect(text).toContain('S+M+SD 231');
    expect(text.length).toBeLessThanOrEqual(MAX_SEAT_CHARS);
  });

  it('fits its limit for the eight parties with the most groups', () => {
    const even = seatText(resultOf(Object.fromEntries([...'ABCDEFGH'].map((letter) => [`${letter}X`, 40]))));
    expect(even?.match(/\w+(?:\+\w+){4} 200/g)).toHaveLength(56);
    expect(even?.length).toBeLessThanOrEqual(MAX_SEAT_CHARS);
  });

  it('is absent for more parties than can be counted', () => {
    expect(seatText(resultOf(Object.fromEntries(Array.from({ length: 40 }, (_, index) => [`P${index}`, 10]))))).toBeUndefined();
  });

  it('is absent without a result, or with one that holds no seats', () => {
    expect(seatText(undefined)).toBeUndefined();
    expect(seatText(resultOf({ A: 0 }))).toBeUndefined();
  });
});
