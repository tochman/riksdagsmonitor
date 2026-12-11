/**
 * @file tests/dashboard-views/seasonal-patterns.test.ts
 * @description The Seasonal patterns main view (US-0106 U15, US14.1,
 * AC14.1.1), built as its refined board draws it: one wide column per
 * quarter of the newest full year with a narrow column for the average of
 * that quarter since the data starts, no picker, the "In short" summary,
 * four key figures, the table, and a drill-down to the quarter in figures.
 * Fixture tables are rows of the prepared quarters file with made-up counts:
 * 2002 starts at October–December, 2004 has no July–September row, 2005 is
 * the newest full year and 2006 holds January–June only.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { seasonalPatternsView } from '../../src/browser/dashboard-views/existing/seasonal-patterns.js';
import { SEASONAL_PATTERNS_SOURCES } from '../../src/browser/dashboard-views/summaries/seasonal-patterns.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

const HEADER = 'year,quarter,election_year,votes,documents';

/** CSV rows the way the loader gives them: every cell a string. */
function rows(lines: readonly string[]): CSVRow[] {
  const columns = HEADER.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const QUARTERS = [
  '2002,4,yes,100,2000',
  '2003,1,no,140,400', '2003,2,no,200,260', '2003,3,no,4,800', '2003,4,no,80,2900',
  '2004,1,no,160,350', '2004,2,no,220,240', '2004,4,no,90,3000',
  '2005,1,no,150,250', '2005,2,no,250,200', '2005,3,no,2,700', '2005,4,no,50,3400',
  '2006,1,yes,210,480', '2006,2,yes,230,300',
];

function tables(lines: readonly string[] = QUARTERS): LoadedTables {
  return { quarters: rows(lines) };
}

const data = seasonalPatternsView.prepare!(tables());

function build(context: ViewContext = ENGLISH, from = data, period = '2005'): ViewResult {
  const result = seasonalPatternsView.build(from, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

/** The fixture with 2005's April–June replaced. */
const withAprilToJune2005 = (line: string): readonly string[] => QUARTERS.map((l) => (l.startsWith('2005,2,') ? line : l));

describe('seasonalPatternsView — the Seasonal patterns dashboard', () => {
  it('has one period, the newest full year, so the framework shows no picker', () => {
    const options = seasonalPatternsView.periods(data, ENGLISH);
    expect(options).toEqual([{ id: '2005', label: '2005' }]);
    expect(seasonalPatternsView.periodLabel).toBeUndefined();
  });

  it('charts one column per quarter, January–March first, for the newest year with an October–December row', () => {
    const chart = build().chart;
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', labelHeading: 'Quarter' });
    expect(chart.horizontal).toBeFalsy();
    expect(chart.labels).toEqual(['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec']);
    expect(chart.series).toEqual([{ label: '2005', data: [150, 250, 2, 50] }]);
  });

  it('compares each column with the average of the years up to that year that have a row, leaving out the partial year', () => {
    // January–March 2006 (210) and April–June 2006 (230) are not in the averages.
    expect(build().comparison).toEqual({ label: 'Average 2002–2005', data: [150, 223, 3, 80] });
  });

  it('finds the quarter with the most votes on average and whether the newest full year was above or below it', () => {
    expect(build().finding).toBe('Votes peak before the summer break; 2005 had more than usual');
    const fewer = seasonalPatternsView.prepare!(tables(withAprilToJune2005('2005,2,no,100,200')));
    expect(build(ENGLISH, fewer).finding).toBe('Votes peak before the summer break; 2005 had fewer than usual');
    expect(build(ECHO).finding).toBe('dashboardViews.seasonalPatterns.finding.more when=dashboardViews.seasonalPatterns.quarters.peak.2 year=2005');
  });

  it('gives the 4 key figures: the busiest quarter, its average, the busiest documents quarter and the quietest quarter', () => {
    const figures = build().figures;
    expect(figures.map((f) => [f.key, f.value, f.unit, f.previous])).toEqual([
      ['busiest', 250, 'count', null],
      ['average', 223, 'count', null],
      ['documents', 3400, 'count', null],
      ['quietest', 2, 'count', null],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Votes in April–June 2005',
      'Votes in an average April–June since 2002',
      'Documents in October–December 2005, the motion period',
      'Votes in July–September 2005, the summer break',
    ]);
  });

  it('shows "n/a" with a reason, never 0, for a zero or missing value (FR2.4)', async () => {
    // 2005: no January–March row, no votes in July–September, no document count for April–June.
    const lines = QUARTERS.filter((l) => !l.startsWith('2005,1,'))
      .map((l) => (l.startsWith('2005,3,') ? '2005,3,no,0,700' : l))
      .map((l) => (l.startsWith('2005,2,') ? '2005,2,no,250,' : l));
    const gaps = seasonalPatternsView.prepare!(tables(lines));
    const result = build(ECHO, gaps);
    expect(result.figures.find((f) => f.key === 'quietest'))
      .toMatchObject({ value: null, reason: 'dashboardViews.seasonalPatterns.na.noValue' });
    expect(result.figures.find((f) => f.key === 'busiest')?.value).toBe(250);
    expect(result.chart.series[0]!.data).toEqual([null, 250, null, 50]);
    const items = await build(ENGLISH, gaps).drill!.load({ index: 1, label: 'Apr–Jun' });
    expect(items.items.map((i) => i.detail)).toEqual(['250 (average 223)', 'n/a (average 250)']);
    expect(build(ENGLISH, gaps).table!.rows[0]).toEqual(['Jan–Mar', 'n/a', 150]);
  });

  it('writes the "In short" summary from the numbers, with "fewer than usual" when the newest year is below the average', () => {
    expect(build().summary).toBe([
      'Most votes fall in April to June, before the summer break, and 2005 had more than usual: 250 against an average of 223.',
      'Autumn is for writing: October to December brings most of the year’s documents.',
      'Pick a quarter for its figures.',
    ].join(' '));
    const fewer = seasonalPatternsView.prepare!(tables(withAprilToJune2005('2005,2,no,100,200')));
    expect(build(ENGLISH, fewer).summary).toContain('and 2005 had fewer than usual: 100 against an average of 173.');
    const spread = seasonalPatternsView.prepare!(tables(QUARTERS.map((l) => (l.startsWith('2005,4,') ? '2005,4,no,50,900' : l))));
    expect(build(ENGLISH, spread).summary).toContain('In 2005, October to December brought more documents than any other quarter.');
  });

  it('lists the quarter in figures behind a column: votes and documents, each with its average', async () => {
    const drill = build().drill!;
    expect(drill.title).toBe('the quarter in figures');
    expect(drill.what).toBe('the quarter in figures');
    expect(drill.link).toEqual({ text: 'Open every quarter since 2002', href: SEASONAL_PATTERNS_SOURCES.quarters.path });
    const items = await drill.load({ index: 3, label: 'Oct–Dec' });
    expect(items.more).toBe('Oct–Dec 2005 against the average since 2002.');
    expect(items.items).toEqual([
      { name: 'Votes', detail: '50 (average 80)' },
      { name: 'Documents', detail: '3,400 (average 2,825)' },
    ]);
    expect((await drill.load({ index: 9, label: '?' })).why).toBe('The data has no figures for this quarter.');
  });

  it('has the busiest quarter, the one the board draws open, as the second column with its figures', async () => {
    const result = build();
    expect(result.chart.labels[1]).toBe('Apr–Jun');
    const items = await result.drill!.load({ index: 1, label: 'Apr–Jun' });
    expect(items.items).toEqual([
      { name: 'Votes', detail: '250 (average 223)' },
      { name: 'Documents', detail: '200 (average 233)' },
    ]);
  });

  it('names the newest full year and what the partial year holds in the chart note, and tabulates every quarter', () => {
    expect(build().explainer).toBe([
      'Votes in the chamber per quarter. Wide column 2005, narrow column the average since 2002.',
      'The figures run to the end of 2005, the newest full year (2006 holds January–June).',
      'Each average is of the years with a row for that quarter; July–September has a row for 2 of the years 2002–2005.',
    ].join(' '));
    const noPartial = seasonalPatternsView.prepare!(tables(QUARTERS.filter((l) => !l.startsWith('2006,'))));
    expect(build(ENGLISH, noPartial).explainer).toContain('The figures run to the end of 2005, the newest full year.');
    const table = build().table!;
    expect(table.columns).toEqual(['Quarter', '2005', 'Average 2002–2005']);
    expect(table.rows[0]).toEqual(['Jan–Mar', 150, 150]);
    expect(table.columnUnits).toEqual([null, 'count', 'count']);
  });

  it('gives the empty result for no data, for data with no full year and for a period it does not know', () => {
    const none = seasonalPatternsView.prepare!({ quarters: [] });
    expect(seasonalPatternsView.periods(none, ENGLISH)).toEqual([]);
    expect(seasonalPatternsView.build(none, '2005', ENGLISH)).toEqual({ empty: true });
    const partial = seasonalPatternsView.prepare!(tables(['2006,1,yes,210,480']));
    expect(seasonalPatternsView.periods(partial, ENGLISH)).toEqual([]);
    expect(seasonalPatternsView.build(data, '2004', ENGLISH)).toEqual({ empty: true });
  });

  it('downloads the quarters file, whose date in the dates file is the chart\'s and the figures\' date', () => {
    const first = Object.values(seasonalPatternsView.sources)[0]!;
    expect(first.path).toBe(SEASONAL_PATTERNS_SOURCES.quarters.path);
    expect(first.path).toBe('/cia-data/summaries/seasonal-quarters.csv');
    const dates = parseDataDates({ files: { 'seasonal-quarters.csv': { asOf: '2026-06-30' } } });
    expect(dataDateFor(dates, first.path)).toBe('2026-06-30');
    expect(seasonalPatternsView.slug).toBe('seasonal-patterns');
    expect(seasonalPatternsView.fullSource?.path).toBe('/cia-data/seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv');
  });
});
