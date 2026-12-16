/**
 * @module tests/newsroom/review/weekly/week
 * @description ISO weeks, also around New Year (US-0209: FR8.1).
 */

import { describe, expect, it } from 'vitest';

import { WeekError, weekDates } from '../../../../scripts/newsroom/review/weekly/week.js';

describe('weekDates', () => {
  it.each([
    ['2026-W51', '2026-12-14', '2026-12-20'],
    ['2026-W01', '2025-12-29', '2026-01-04'],
    ['2026-W53', '2026-12-28', '2027-01-03'],
    ['2027-W01', '2027-01-04', '2027-01-10'],
    ['2028-W09', '2028-02-28', '2028-03-05'],
  ])('%s goes from Monday %s to Sunday %s', (week, monday, sunday) => {
    const dates = weekDates(week);
    expect(dates).toHaveLength(7);
    expect([dates[0], dates[6]]).toEqual([monday, sunday]);
    expect(new Date(`${dates[0]}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it.each(['', '2026-51', '2026-W5', '2026-w51', ' 2026-W51', '2026-W51\n', '2026-W00', '2026-W54', '2027-W53', '0026-W10', '2026-W51; rm -rf .'])('refuses %j', (week) => {
    expect(() => weekDates(week)).toThrow(WeekError);
  });
});
