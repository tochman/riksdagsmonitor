/**
 * @module Tests/PublicPages/Seats
 * @description Seats per party for the homepage hemicycle and seat list
 * (U4, US2.2: AC2.2.1, AC2.2.3).
 */
import { describe, it, expect } from 'vitest';

import {
  INDEPENDENT_CODE,
  RIKSDAG_SEATS,
  SeatDataError,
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

  it('refuses seat data that adds up to more than 349, naming the total', () => {
    expect(() => seatSplit(new Map([['S', 300], ['M', 75]]))).toThrow(SeatDataError);
    expect(() => seatSplit(new Map([['S', 300], ['M', 75]]))).toThrow(/375/);
  });
});
