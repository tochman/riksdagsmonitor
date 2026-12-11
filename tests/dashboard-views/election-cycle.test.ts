/**
 * @file tests/dashboard-views/election-cycle.test.ts
 * @description The Election cycle main view (US-0106 U13, US12.1, AC12.1.1),
 * built as its refined board draws it: the votes in each year of the picked
 * year's term as wide columns, with a narrow column for the same year of the
 * last term, the "In short" summary, four key figures, the table, and a
 * drill-down to the year in figures. A year counts in the term it starts in.
 * Fixture tables are rows of the prepared yearly file with made-up counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { electionCycleView } from '../../src/browser/dashboard-views/existing/election-cycle.js';
import { ELECTION_CYCLE_SOURCES } from '../../src/browser/dashboard-views/summaries/election-cycle.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const HEADER = 'year,votes,documents,motions,government_bills,attendance,months';

/** 2023 has no government bills (0), 2024 no attendance, and 2026 holds January–June only. */
function tables(): LoadedTables {
  return {
    years: rows(HEADER, [
      '2018,450,3800,3200,250,85.6,12',
      '2019,400,4100,3500,200,89.8,12',
      '2020,410,4200,3900,210,30.5,12',
      '2021,500,5000,4500,240,22.1,12',
      '2022,600,3000,2700,270,83.9,12',
      '2023,300,3100,2800,0,86.04,12',
      '2024,350,3200,3400,210,,12',
      '2025,380,4000,4000,220,85.37,12',
      '2026,390,700,300,200,89.4,6',
    ]),
  };
}

const data = electionCycleView.prepare!(tables());

function build(period: string, context: ViewContext = ENGLISH): ViewResult {
  const result = electionCycleView.build(data, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

const FULL_EXPORT = '/cia-data/election-cycle/view_election_cycle_comparative_analysis_sample.csv';

describe('electionCycleView — the Election cycle dashboard', () => {
  it('offers the years with data, newest first, marks the year still running, and shows the newest full year', () => {
    const options = electionCycleView.periods(data, ENGLISH);
    expect(options.map((o) => o.id)).toEqual(['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']);
    expect(options[0]?.label).toBe('2026 (January–June)');
    expect(options[1]?.label).toBe('2025');
    expect(electionCycleView.defaultPeriod?.(options)).toBe('2025');
  });

  it('charts the 4 years of the picked year\'s term as columns, the newest part year marked', () => {
    const chart = build('2025').chart;
    expect(chart).toMatchObject({ type: 'bar', unit: 'count' });
    expect(chart.horizontal).toBeFalsy();
    expect(chart.labels).toEqual(['Year 1 (2023)', 'Year 2 (2024)', 'Year 3 (2025)', 'Year 4 (2026, January–June only)']);
    expect(chart.series).toEqual([{ label: 'This term (2023–2026)', data: [300, 350, 380, 390] }]);
  });

  it('compares each year with the same year of the last term, as a gap when that year has no data', () => {
    expect(build('2025').comparison).toEqual({ label: 'Last term (2019–2022)', data: [400, 410, 500, 600] });
    const older = build('2022');
    expect(older.chart.series[0]?.label).toBe('Term 2019–2022');
    expect(older.comparison).toEqual({ label: 'Term before (2015–2018)', data: [null, null, null, 450] });
  });

  it('finds whether votes rose each full year of the term and whether they stayed below the last term', () => {
    expect(build('2025').finding).toBe('Votes rose each full year of this term, but stayed below the last term');
    expect(build('2021').finding).toBe('Votes rose each full year of the 2019–2022 term');
    expect(build('2022', ECHO).finding).toBe('dashboardViews.electionCycle.findingRose term=dashboardViews.electionCycle.termNamed years=2019–2022');
  });

  it('gives the 4 key figures of the board with their values, units and labels', () => {
    const figures = build('2025').figures;
    expect(figures.map((f) => [f.key, f.value, f.unit])).toEqual([
      ['votes', 380, 'count'],
      ['documents', 4000, 'count'],
      ['attendance', 85.4, 'percent'],
      ['lastTerm', 500, 'count'],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Votes in 2025, the third year of the term',
      'Documents in 2025, the most since 2021',
      'Members present for votes in 2025',
      'Votes in 2021, year 3 of the last term',
    ]);
    expect(figures.find((f) => f.key === 'lastTerm')?.previous).toBeNull();
  });

  it('shows "n/a" with a reason, never 0, for a missing value or one with nothing to compare (FR2.4)', () => {
    const attendance = build('2024', ECHO).figures.find((f) => f.key === 'attendance')!;
    expect(attendance.value).toBeNull();
    expect(attendance.reason).toBe('dashboardViews.electionCycle.na.noValue');
    const lastTerm = build('2019', ECHO).figures.find((f) => f.key === 'lastTerm')!;
    expect(lastTerm.value).toBeNull();
    expect(lastTerm.reason).toBe('dashboardViews.electionCycle.na.noCompare');
  });

  it('writes the "In short" summary as 3 sentences built from the numbers', () => {
    expect(build('2025').summary).toBe([
      'The chamber held more votes in each full year of this term, from 300 in 2023 to 380 in 2025, but fewer than in the same years of the last term.',
      '2025 brought 4,000 documents, the most in a single year since 2021.',
      'Pick a year to compare it with last term.',
    ].join(' '));
  });

  it('lists the year in figures behind a column: votes with last term\'s value, documents, motions, bills and attendance', async () => {
    const drill = build('2025').drill!;
    expect(drill.title).toBe('the year in figures');
    expect(drill.what).toBe('the year in figures');
    expect(drill.link).toEqual({ text: 'Open every year since 2018', href: FULL_EXPORT });
    const items = await drill.load({ index: 2, label: 'Year 3 (2025)' });
    expect(items.more).toBe('2025 against 2021, the same year last term.');
    expect(items.items).toEqual([
      { name: 'Votes', detail: '380 (was 500)' },
      { name: 'Documents', detail: '4,000' },
      { name: 'Motions', detail: '4,000' },
      { name: 'Government bills', detail: '220' },
      { name: 'Attendance', detail: '85.4%' },
    ]);
    const first = await drill.load({ index: 0, label: 'Year 1 (2023)' });
    expect(first.items.find((i) => i.name === 'Government bills')?.detail).toBe('n/a');
  });

  it('names the pandemic when a year with pandemic attendance is shown', async () => {
    const result = build('2021');
    const pandemic = await result.drill!.load({ index: 1, label: 'Year 2 (2020)' });
    expect(pandemic.more).toContain('COVID-19');
    expect(result.explainer).toContain('COVID-19');
    const later = await build('2025').drill!.load({ index: 2, label: 'Year 3 (2025)' });
    expect(later.more).not.toContain('COVID-19');
    expect(build('2025').explainer).toBe('Votes in the chamber per year of the term. Wide column this term, narrow column the same year last term. '
      + '2026 holds the spring only; the autumn after the election is not in the data yet.');
  });

  it('gives the empty result for a year with no data, and for no data at all', () => {
    expect(electionCycleView.build(data, '1999', ENGLISH)).toEqual({ empty: true });
    const none = electionCycleView.prepare!({ years: [] });
    expect(electionCycleView.periods(none, ENGLISH)).toEqual([]);
    expect(electionCycleView.build(none, '2025', ENGLISH)).toEqual({ empty: true });
  });

  it('lists the 4 years of the term in the table with both terms\' values', () => {
    const table = build('2025').table!;
    expect(table.caption).toBe('Votes per year of the term, 2023–2026 against 2019–2022');
    expect(table.columns).toEqual(['Year of the term', 'This term (2023–2026)', 'Last term (2019–2022)']);
    expect(table.rows).toEqual([
      ['Year 1 (2023)', 300, 400],
      ['Year 2 (2024)', 350, 410],
      ['Year 3 (2025)', 380, 500],
      ['Year 4 (2026, January–June only)', 390, 600],
    ]);
    expect(build('2022').table?.rows[0]).toEqual(['Year 1 (2019)', 400, 'n/a']);
  });

  it('downloads the yearly file, whose date in the dates file is the chart\'s and the figures\' date', () => {
    const first = Object.values(electionCycleView.sources)[0]!;
    expect(first.path).toBe(ELECTION_CYCLE_SOURCES.years.path);
    const dates = parseDataDates({ files: { 'election-cycle-years.csv': { asOf: '2026-06-30' } } });
    expect(dataDateFor(dates, first.path)).toBe('2026-06-30');
    expect(electionCycleView.slug).toBe('election-cycle');
    expect(electionCycleView.fullSource?.path).toBe(FULL_EXPORT);
  });
});
