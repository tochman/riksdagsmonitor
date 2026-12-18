/**
 * @module Tests/PublicPages/Seats
 * @description Seats per party for the homepage hemicycle and seat list
 * (U4, US2.2: AC2.2.1, AC2.2.3).
 */
import { describe, it, expect } from 'vitest';

import {
  INDEPENDENT_CODE,
  RIKSDAG_SEATS,
  seatSplit,
  seatsFromPartyRows,
} from '../../scripts/generate-homepage/seats.js';
import { loadCsvFixture } from './fixtures.js';

describe('seatsFromPartyRows', () => {
  it('gives each party with seats its number from the party summary', () => {
    const seats = seatsFromPartyRows(loadCsvFixture('party-summary.csv'));
    expect(seats.get('S')).toBe(106);
    expect(seats.get('SD')).toBe(70);
    expect(seats.get('KD')).toBe(19);
    expect(seats.has('NYD')).toBe(false);
    expect(seats.has('PP')).toBe(false);
  });

  it('fails with the party named when a seat count is not a number', () => {
    expect(() => seatsFromPartyRows([{ party: 'S', total_active_parliament: 'many' }]))
      .toThrow(/S.*many/);
  });
});

describe('seatSplit', () => {
  it('lists the parties in chamber order, then independents', () => {
    const split = seatSplit(seatsFromPartyRows(loadCsvFixture('party-summary.csv')));
    expect(split.shares.map((s) => s.code)).toEqual(['V', 'S', 'MP', 'C', 'L', 'KD', 'M', 'SD', INDEPENDENT_CODE]);
    expect(split.shares.at(-1)).toEqual({ code: INDEPENDENT_CODE, kind: 'independent', seats: 9 });
  });

  it('has no vacant seats when the parties fill all 349', () => {
    const split = seatSplit(seatsFromPartyRows(loadCsvFixture('party-summary.csv')));
    expect(split.vacant).toBe(0);
    expect(split.filled).toBe(RIKSDAG_SEATS);
    expect(split.shares.some((s) => s.kind === 'vacant')).toBe(false);
  });

  it('shows seats short of 349 as vacant, last', () => {
    const split = seatSplit(new Map([['S', 100], ['M', 60], ['-', 2]]));
    expect(split.vacant).toBe(187);
    expect(split.shares.at(-1)).toEqual({ code: 'vacant', kind: 'vacant', seats: 187 });
  });

  it('always adds up to 349', () => {
    for (const seats of [new Map([['S', 349]]), new Map([['V', 1]]), new Map<string, number>()]) {
      const split = seatSplit(seats);
      expect(split.shares.reduce((sum, s) => sum + s.seats, 0)).toBe(RIKSDAG_SEATS);
      expect(split.total).toBe(RIKSDAG_SEATS);
    }
  });

  it('puts a party it does not know after the known parties, before independents', () => {
    const split = seatSplit(new Map([['-', 1], ['XY', 3], ['S', 10]]));
    expect(split.shares.map((s) => s.code)).toEqual(['S', 'XY', '-', 'vacant']);
  });

  it('draws seat data over 349 as given, with no vacant seats, and says how many seats too many', () => {
    const split = seatSplit(new Map([['S', 300], ['M', 75]]));
    expect(split.total).toBe(375);
    expect(split.filled).toBe(375);
    expect(split.vacant).toBe(0);
    expect(split.excess).toBe(26);
    expect(split.shares.map((s) => [s.code, s.seats])).toEqual([['S', 300], ['M', 75]]);
  });

  it('has no excess when the seat data fits the 349 seats', () => {
    expect(seatSplit(new Map([['S', 100]])).excess).toBe(0);
  });
});
