/**
 * @file tests/dashboard-framework/periods.test.ts
 * @description Periods for the dashboard period control (U5, AC4.1.2): year,
 * session and term options from the data, `?period=` read and written, the
 * period shown first, the exact preceding period for a figure's change, and
 * the dates a session covers.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import {
  choosePeriod,
  periodLabel,
  previousPeriodId,
  readPeriodParam,
  sessionOptions,
  sessionRange,
  termOptions,
  withPeriodParam,
  yearOptions,
} from '../../src/browser/dashboard-framework/periods.js';
import { echoText } from './helpers.js';

describe('period options', () => {
  it('lists each year once, oldest first, and ignores values that are not years', () => {
    expect(yearOptions(['2024', 2023, '2024', 'x', '', 2025.5, 2022])).toEqual([
      { id: '2022', label: '2022' },
      { id: '2023', label: '2023' },
      { id: '2024', label: '2024' },
    ]);
  });

  it('labels sessions and terms and gives them stable ids', () => {
    expect(sessionOptions(['2024/25', '2022/23', '2024/25', ''], echoText)).toEqual([
      { id: 'session:2022/23', label: 'dashboardFramework.period.session session=2022/23' },
      { id: 'session:2024/25', label: 'dashboardFramework.period.session session=2024/25' },
    ]);
    expect(termOptions(['2022–2026', '2018–2022'], echoText)).toEqual([
      { id: 'term:2018–2022', label: 'dashboardFramework.period.term term=2018–2022' },
      { id: 'term:2022–2026', label: 'dashboardFramework.period.term term=2022–2026' },
    ]);
    expect(periodLabel('session:2024/25', echoText)).toBe('dashboardFramework.period.session session=2024/25');
    expect(periodLabel('all', echoText)).toBe('dashboardFramework.period.all');
    expect(periodLabel('2024', echoText)).toBe('2024');
  });
});

describe('?period= in the address', () => {
  it('reads the period from the query string', () => {
    expect(readPeriodParam('?period=2024')).toBe('2024');
    expect(readPeriodParam('?lang=sv&period=session%3A2024%2F25')).toBe('session:2024/25');
    expect(readPeriodParam('?lang=sv')).toBeNull();
    expect(readPeriodParam('')).toBeNull();
  });

  it('writes the period and keeps the other parameters', () => {
    expect(withPeriodParam('https://example.org/dashboards/parties.html?lang=sv', '2023'))
      .toBe('https://example.org/dashboards/parties.html?lang=sv&period=2023');
    expect(withPeriodParam('https://example.org/x.html?period=2020#top', 'session:2024/25'))
      .toBe('https://example.org/x.html?period=session%3A2024%2F25#top');
  });
});

describe('choosePeriod', () => {
  const options = [{ id: '2023', label: '2023' }, { id: '2024', label: '2024' }];

  it('uses the requested period when the data has it', () => {
    expect(choosePeriod(options, '2023')).toBe('2023');
  });

  it('falls back to the view default, then the newest period', () => {
    expect(choosePeriod(options, '1999', '2023')).toBe('2023');
    expect(choosePeriod(options, '1999', 'nope')).toBe('2024');
    expect(choosePeriod(options, null)).toBe('2024');
  });

  it('has no period when the data has none', () => {
    expect(choosePeriod([], '2024')).toBeUndefined();
  });
});

describe('previousPeriodId', () => {
  it('is the year, session or term just before, never an older gap', () => {
    expect(previousPeriodId('2024')).toBe('2023');
    expect(previousPeriodId('session:2024/25')).toBe('session:2023/24');
    expect(previousPeriodId('session:2000/01')).toBe('session:1999/00');
    expect(previousPeriodId('term:2022–2026')).toBe('term:2018–2022');
  });

  it('has none for a single period, the first known term or an unknown id', () => {
    expect(previousPeriodId('all')).toBeNull();
    expect(previousPeriodId('term:1998–2002')).toBeNull();
    expect(previousPeriodId('term:1990–1994')).toBeNull();
    expect(previousPeriodId('session:junk')).toBeNull();
  });
});

describe('sessionRange', () => {
  it('runs from 1 September to 31 August in a year without an election', () => {
    expect(sessionRange('2024/25')).toEqual({ start: '2024-09-01', end: '2025-08-31' });
  });

  it('starts when the new Riksdag meets in an election year, and ends before the next session', () => {
    expect(sessionRange('2022/23')).toEqual({ start: '2022-09-26', end: '2023-08-31' });
    expect(sessionRange('2021/22')).toEqual({ start: '2021-09-01', end: '2022-09-25' });
  });

  it('is null for an id that is not a session', () => {
    expect(sessionRange('2024')).toBeNull();
  });
});
