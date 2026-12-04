/**
 * @module Tests/Analytics/Periods
 * @description Session, term and ISO-week helpers (U3, US5.1, US8.11).
 */
import { describe, it, expect } from 'vitest';

import {
  addDays,
  daysBetween,
  isoWeek,
  sessionFor,
  termFor,
  toIsoDate,
} from '../../src/browser/shared/analytics/periods.js';

describe('termFor', () => {
  it('assigns dates on either side of a term start', () => {
    expect(termFor('2018-09-23')?.id).toBe('2014–2018');
    expect(termFor('2018-09-24')?.id).toBe('2018–2022');
    expect(termFor('2022-09-26')).toEqual({ id: '2022–2026', start: '2022-09-26', end: '2026-09-27' });
  });

  it('returns null before the first known term', () => {
    expect(termFor('1990-01-01')).toBeNull();
  });
});

describe('sessionFor', () => {
  it('switches session at the term start in an election year', () => {
    expect(sessionFor('2018-09-23')).toBe('2017/18');
    expect(sessionFor('2018-09-24')).toBe('2018/19');
  });

  it('switches session on 1 September in other years and handles the century digits', () => {
    expect(sessionFor('2019-08-31')).toBe('2018/19');
    expect(sessionFor('2019-09-01')).toBe('2019/20');
    expect(sessionFor('2099-10-01')).toBe('2099/00');
  });
});

describe('isoWeek', () => {
  it('is right at the turn of the year', () => {
    expect(isoWeek('2024-12-30')).toEqual({ year: 2025, week: 1, label: '2025-W01' });
    expect(isoWeek('2021-01-03')).toEqual({ year: 2020, week: 53, label: '2020-W53' });
    expect(isoWeek('2026-01-01').label).toBe('2026-W01');
    expect(isoWeek('2027-01-01').label).toBe('2026-W53');
    expect(isoWeek('2025-06-18').label).toBe('2025-W25');
  });
});

describe('date helpers', () => {
  it('reads the date part of a date or timestamp and rejects impossible dates', () => {
    expect(toIsoDate('2026-06-01 00:00:00+02')).toBe('2026-06-01');
    expect(toIsoDate('2024-02-29')).toBe('2024-02-29');
    expect(toIsoDate('2024-02-30')).toBeNull();
    expect(toIsoDate('not a date')).toBeNull();
    expect(toIsoDate(20240101)).toBeNull();
    expect(toIsoDate(undefined)).toBeNull();
  });

  it('adds days and counts days between dates across month ends', () => {
    expect(addDays('2024-02-27', 3)).toBe('2024-03-01');
    expect(daysBetween('2024-02-27', '2024-03-01')).toBe(3);
    expect(daysBetween('2025-01-10', '2025-01-01')).toBe(-9);
  });
});
