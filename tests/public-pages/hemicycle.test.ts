/**
 * @module Tests/PublicPages/Hemicycle
 * @description The homepage hemicycle and its text alternative
 * (U4, US2.2: AC2.2.1, AC2.2.2, AC2.2.3).
 */
import { describe, it, expect } from 'vitest';

import { renderHemicycle, renderSeatKey, renderSeatList, renderSeatSummary, seatPositions } from '../../scripts/generate-homepage/hemicycle.js';
import { PARTY_ORDER, SeatDataError, seatSplit } from '../../scripts/generate-homepage/seats.js';
import { LIGHT_THEME_COLORS } from '../../src/browser/shared/theme.js';

const FULL = seatSplit(new Map([
  ['V', 21], ['S', 106], ['MP', 18], ['C', 24], ['L', 16], ['KD', 19], ['M', 66], ['SD', 70], ['-', 9],
]));
const WITH_VACANCIES = seatSplit(new Map([['S', 100], ['SD', 40], ['NYD', 0]]));

function seats(svg: string): Array<{ party: string; cls: string }> {
  return [...svg.matchAll(/<circle\b[^>]*\bdata-seat="([^"]+)"[^>]*\bclass="([^"]+)"/g)]
    .map((m) => ({ party: m[1]!, cls: m[2]! }));
}

function textOf(html: string): string {
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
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

  it('keeps every one of the 349 seats fully inside the drawing area, the outer row included', () => {
    const svg = parse(renderHemicycle(FULL, { summaryId: 's' })).querySelector('svg.rm-hemicycle')!;
    const [minX, minY, width, height] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number) as [number, number, number, number];
    const circles = [...svg.querySelectorAll('circle')];
    expect(circles).toHaveLength(349);
    const outside = circles.filter((c) => {
      const cx = Number(c.getAttribute('cx'));
      const cy = Number(c.getAttribute('cy'));
      const r = Number(c.getAttribute('r'));
      return cx - r < minX || cy - r < minY || cx + r > minX + width || cy + r > minY + height;
    });
    expect(outside.map((c) => `${c.getAttribute('cx')},${c.getAttribute('cy')}`)).toEqual([]);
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

/* U3 (US1.6 AC1.6.2): the hemicycle beside the seat list, as on the board A-Home-Dark. */

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
}

const SUMMARY_ID = 'rm-home-seats-summary';
const chamber = parse(`${renderHemicycle(FULL, { summaryId: SUMMARY_ID })}${renderSeatKey(FULL, { term: '2022–2026', headingId: 'rm-home-seats-title' })}${renderSeatSummary(FULL, { id: SUMMARY_ID })}`);
const items = [...chamber.querySelectorAll('ul.rm-seat-list > li')];

describe('hemicycle and seat list (U3, AC1.6.2)', () => {
  it('is an image whose accessible name gives the seat count', () => {
    const svg = chamber.querySelector('svg.rm-hemicycle')!;
    expect(svg.getAttribute('role')).toBe('img');
    const nameIds = (svg.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    expect(nameIds.length).toBeGreaterThan(0);
    const name = nameIds.map((id) => textOf(chamber.getElementById(id)?.innerHTML ?? '')).join(' ');
    expect(name).toMatch(/\b349\b/);
    expect(name).toContain('Social Democrats (S) 106');
  });

  it('draws 349 seats in each party\'s colour, with the total and its label in the middle', () => {
    const circles = [...chamber.querySelectorAll('svg.rm-hemicycle circle')];
    expect(circles).toHaveLength(349);
    const fillOf = (code: string): Set<string | null> => new Set(circles.filter((c) => c.getAttribute('data-seat') === code).map((c) => c.getAttribute('fill')));
    for (const code of ['V', 'S', 'MP', 'C', 'L', 'KD', 'M', 'SD']) {
      expect(fillOf(code), code).toEqual(new Set([LIGHT_THEME_COLORS.parties[code]]));
    }
    expect(textOf(chamber.querySelector('.rm-hemicycle-total')?.outerHTML ?? '')).toBe('349');
    const unit = chamber.querySelector('.rm-hemicycle-unit');
    expect(unit?.getAttribute('data-i18n')).toBe('home.seats.unit');
    expect(textOf(unit?.outerHTML ?? '')).toBe('seats');
  });

  it('lists every party with its name, seats and share of the chamber, in seating order', () => {
    const list = chamber.querySelector('ul.rm-seat-list')!;
    expect(list.previousElementSibling?.tagName).toBe('H2');
    const parties = items.map((li) => li.getAttribute('data-seat-party')).filter((code) => PARTY_ORDER.includes(code!));
    expect(parties).toEqual(PARTY_ORDER.filter((code) => FULL.shares.some((s) => s.code === code)));
    const social = items.find((li) => li.getAttribute('data-seat-party') === 'S')!;
    expect(textOf(social.querySelector('.rm-seat-name')!.innerHTML)).toBe('Social Democrats (S)');
    expect(textOf(social.querySelector('.rm-seat-share')!.innerHTML)).toBe('30.4%');
    expect(textOf(social.querySelector('.rm-seat-count')!.innerHTML)).toBe('106');
    expect(textOf(social.innerHTML)).toMatch(/106$/);
  });

  it('pairs each colour with the party\'s name and number, never colour alone', () => {
    for (const li of items) {
      const code = li.getAttribute('data-seat-party')!;
      const swatch = li.querySelector('svg.rm-seat-swatch');
      expect(swatch?.getAttribute('aria-hidden'), code).toBe('true');
      if (PARTY_ORDER.includes(code)) {
        expect(swatch?.querySelector('circle')?.getAttribute('fill'), code).toBe(LIGHT_THEME_COLORS.parties[code]);
      }
      expect(textOf(li.querySelector('.rm-seat-name')?.innerHTML ?? ''), code).not.toBe('');
      expect(textOf(li.querySelector('.rm-seat-count')?.innerHTML ?? ''), code).toMatch(/^\d+$/);
    }
  });

  it('names the term in the seat list heading', () => {
    const heading = chamber.getElementById('rm-home-seats-title')!;
    expect(heading.tagName).toBe('H2');
    expect(heading.querySelector('[data-i18n="home.seats.caption"]')).not.toBeNull();
    expect(textOf(heading.innerHTML)).toBe('Seats by party 2022–2026');
    expect(heading.querySelector('[dir="ltr"]')?.textContent).toBe('2022–2026');
  });

  it('refuses a party it has no name or colour for, instead of drawing a wrong chamber', () => {
    const unknown = seatSplit(new Map([['S', 300], ['NYD', 49]]));
    expect(() => renderHemicycle(unknown, { summaryId: 's' })).toThrow(SeatDataError);
    expect(() => renderSeatList(unknown)).toThrow(/NYD/);
    expect(() => renderSeatList(WITH_VACANCIES)).not.toThrow();
  });
});
