/**
 * @file tests/dashboard-views/attendance-years.test.ts
 * @description "How has each party's attendance changed since 2002?"
 * (US-0106 U4, US3.1, AC3.1.4): the year-by-year "More charts" view on the
 * Attendance page, its own framework view in its own section. One line per
 * party from the first year of the party file to the newest full year, the
 * present share to one decimal, every value in its table; a year a party has
 * no row for is a gap, never 0. The counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { attendanceYearsView } from '../../src/browser/dashboard-views/attendance-years.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'year,party,votes,absent,present_share';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** Out of order on purpose; SD has no 2002 row (not yet in the Riksdag). */
const data = attendanceYearsView.prepare!({
  parties: rows(HEADER, [
    '2025,S,2000,300,85',
    '2002,S,1000,100,90',
    '2010,SD,200,20,90',
    '2002,M,500,100,80',
    '2025,M,1000,120,88',
    '2010,S,1000,200,80',
    '2025,SD,1000,140,86',
    '2010,M,600,59,90.1667',
  ]),
});

function built(): ViewResult {
  const options = attendanceYearsView.periods(data, CONTEXT);
  const result = attendanceYearsView.build(data, options[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

describe('attendanceYearsView — each party\'s attendance year by year', () => {
  it('draws one line per party from the first year to the newest full year, ordered as the main chart', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'line', unit: 'percent' });
    expect(chart.labels).toEqual(['2002', '2010', '2025']);
    expect(chart.series).toEqual([
      { label: 'Moderates (M)', data: [80, 90.2, 88] },
      { label: 'Sweden Democrats (SD)', data: [null, 90, 86] },
      { label: 'Social Democrats (S)', data: [90, 80, 85] },
    ]);
  });

  it('lists every value in its table, with "n/a" for a year a party has no row for', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Year', 'Moderates (M)', 'Sweden Democrats (SD)', 'Social Democrats (S)']);
    expect(table.rows).toEqual([['2002', 80, 'n/a', 90], ['2010', 90.2, 90, 80], ['2025', 88, 86, 85]]);
    expect(table.unit).toBe('percent');
  });

  it('is titled with the board\'s question and line, and has no key figures', () => {
    const result = built();
    expect(result.finding).toBe('How has each party’s attendance changed since 2002?');
    expect(CONTEXT.text('dashboardViews.attendanceYears.lead'))
      .toBe('One line per party, year by year; 2020–21 dip during the pandemic pairing agreement.');
    expect(result.figures).toEqual([]);
    expect(result.explainer).toContain('from 2002 to 2025');
  });

  it('gives the empty result without data', () => {
    const none = attendanceYearsView.prepare!({ parties: [] });
    expect(attendanceYearsView.periods(none, CONTEXT)).toEqual([]);
    expect(attendanceYearsView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
