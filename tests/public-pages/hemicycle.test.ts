/**
 * @module Tests/PublicPages/Hemicycle
 * @description The homepage hemicycle and its text alternative
 * (U4, US2.2: AC2.2.1, AC2.2.2, AC2.2.3).
 */
import { describe, it, expect } from 'vitest';

import { renderHemicycle, renderSeatSummary, seatPositions } from '../../scripts/generate-homepage/hemicycle.js';
import { seatSplit } from '../../scripts/generate-homepage/seats.js';

const FULL = seatSplit(new Map([
  ['V', 21], ['S', 106], ['MP', 18], ['C', 24], ['L', 16], ['KD', 19], ['M', 66], ['SD', 70], ['-', 9],
]));
const WITH_VACANCIES = seatSplit(new Map([['S', 100], ['SD', 40], ['NYD', 0]]));

function seats(svg: string): Array<{ party: string; cls: string }> {
  return [...svg.matchAll(/<circle\b[^>]*\bdata-seat="([^"]+)"[^>]*\bclass="([^"]+)"/g)]
    .map((m) => ({ party: m[1]!, cls: m[2]! }));
}

function textOf(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

describe('seatPositions', () => {
  it('places 349 seats in nine rows, from the left end of the arc to the right', () => {
    const points = seatPositions(349);
    expect(points).toHaveLength(349);
    expect(new Set(points.map((p) => p.row)).size).toBe(9);
    for (let i = 1; i < points.length; i++) {
      expect(points[i]!.angle).toBeLessThanOrEqual(points[i - 1]!.angle);
    }
  });
});

describe('renderHemicycle', () => {
  it('draws exactly 349 seats as an image named by the seat summary', () => {
    const svg = renderHemicycle(FULL, { summaryId: 'rm-seats-summary' });
    expect(seats(svg)).toHaveLength(349);
    expect(svg).toMatch(/<svg\b[^>]*\brole="img"[^>]*\baria-labelledby="rm-seats-summary"/);
  });

  it('colours the seats in party order, left to right', () => {
    const order = seats(renderHemicycle(FULL, { summaryId: 's' })).map((s) => s.party);
    expect(order.slice(0, 21).every((p) => p === 'V')).toBe(true);
    expect(order[21]).toBe('S');
    expect(order.at(-1)).toBe('-');
    expect(order.filter((p) => p === 'SD')).toHaveLength(70);
  });

  it('draws seats short of 349 as grey vacant seats', () => {
    const drawn = seats(renderHemicycle(WITH_VACANCIES, { summaryId: 's' }));
    const vacant = drawn.filter((s) => s.party === 'vacant');
    expect(vacant).toHaveLength(209);
    expect(vacant.every((s) => s.cls.includes('rm-seat--vacant'))).toBe(true);
  });

  it('leaves out a party with no seats', () => {
    const svg = renderHemicycle(WITH_VACANCIES, { summaryId: 's' });
    expect(svg).not.toContain('data-seat="NYD"');
  });
});

describe('renderSeatSummary', () => {
  it('names every party with its seat count, and the independents', () => {
    const text = textOf(renderSeatSummary(FULL, { id: 'rm-seats-summary' }));
    for (const part of ['Left Party (V) 21', 'Social Democrats (S) 106', 'Sweden Democrats (SD) 70', 'Independent 9']) {
      expect(text).toContain(part);
    }
    expect(text).toContain('349');
  });

  it('draws independents in the independent colour, and a single seat in the middle of the arc', () => {
    const split = seatSplit(new Map([['-', 349]]));
    const svg = renderHemicycle(split, { summaryId: 's' });
    expect(new Set(seats(svg).map((s) => s.party))).toEqual(new Set(['-']));
    const one = seatPositions(1, 1);
    expect(one).toHaveLength(1);
    expect(one[0]!.angle).toBeCloseTo(Math.PI / 2, 10);
  });

  it('names the independents in the seat summary with their own text key', () => {
    const html = renderSeatSummary(seatSplit(new Map([['S', 300], ['-', 49]])), { id: 'y' });
    expect(html).toContain('data-i18n="home.seats.independent"');
    expect(textOf(html)).toContain('Independent 49');
  });

  it('names the vacant seats when there are some, and gives each label its text key', () => {
    const html = renderSeatSummary(WITH_VACANCIES, { id: 'x' });
    expect(textOf(html)).toContain('Vacant 209');
    expect(html).toContain('data-i18n="home.seats.vacant"');
    expect(html).toContain('data-i18n="home.parties.S"');
    expect(html).toMatch(/<p id="x"/);
  });
});
