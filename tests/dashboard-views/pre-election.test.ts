/**
 * @file tests/dashboard-views/pre-election.test.ts
 * @description The Pre-election main view (US-0106 U14, US13.1, AC13.1.1),
 * built as its refined board draws it: one wide column per election autumn
 * (October–December of each election year) with a narrow column for a usual
 * autumn, a Votes / Documents switch named "Measure", the "In short"
 * summary, four key figures for the newest election autumn, the table, and a
 * drill-down to that autumn in figures. Fixture tables are rows of the
 * prepared files with made-up counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { preElectionView } from '../../src/browser/dashboard-views/existing/pre-election.js';
import { PRE_ELECTION_SOURCES } from '../../src/browser/dashboard-views/summaries/pre-election.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const AUTUMNS = 'year,election_year,votes,documents,attendance,usual_votes,usual_documents,votes_change,documents_change,how_unusual';
const QUARTERS = 'year,quarter,votes,documents';

/**
 * Four election autumns: 2010 above usual, then 2014–2022 below usual. 2018
 * has no attendance. Non-election autumns run 2011–2023; 2026 is an election
 * year with spring quarters only.
 */
function tables(): LoadedTables {
  return {
    autumns: rows(AUTUMNS, [
      '2010,yes,100,3300,90.94,90.4,3000,10.62,10,NORMAL',
      '2011,no,110,2700,88.2,90.4,3000,21.68,-10,NORMAL',
      '2014,yes,30,3100,86.93,90.4,3000,-66.81,3.33,ELEVATED',
      '2018,yes,50,3050,,90.4,3000,-44.69,1.67,NOTABLE',
      '2022,yes,30,2550,85.19,90.4,3000,-66.81,-15,ELEVATED',
      '2023,no,40,2400,84.93,90.4,3000,-55.75,-20,ELEVATED',
    ]),
    quarters: rows(QUARTERS, ['2022,1,220,480', '2022,4,30,2550', '2026,1,210,470', '2026,2,230,300']),
  };
}

const data = preElectionView.prepare!(tables());

function build(measure: string, context: ViewContext = ENGLISH, from = data): ViewResult {
  const result = preElectionView.build(from, measure, context);
  if (result.empty) throw new Error(`no data for ${measure}`);
  return result;
}

describe('preElectionView — the Pre-election dashboard', () => {
  it('offers Votes and Documents in a picker named "Measure", Votes first shown', () => {
    const options = preElectionView.periods(data, ENGLISH);
    expect(options).toEqual([{ id: 'votes', label: 'Votes' }, { id: 'documents', label: 'Documents' }]);
    expect(preElectionView.defaultPeriod?.(options)).toBe('votes');
    expect(preElectionView.periodLabel).toBe('dashboardViews.preElection.measure');
    expect(ENGLISH.text(preElectionView.periodLabel!)).toBe('Measure');
  });

  it('charts one column per election autumn, oldest first, labelled by year', () => {
    const chart = build('votes').chart;
    expect(chart).toMatchObject({ type: 'bar', unit: 'count' });
    expect(chart.horizontal).toBeFalsy();
    expect(chart.labels).toEqual(['2010', '2014', '2018', '2022']);
    expect(chart.series).toEqual([{ label: 'Election autumn', data: [100, 30, 50, 30] }]);
  });

  it('compares each column with a usual autumn, whose value the framework states in words', () => {
    expect(build('votes').comparison).toEqual({ label: 'Usual autumn', data: [90.4, 90.4, 90.4, 90.4] });
  });

  it('draws documents in the columns and the comparison when Documents is picked', () => {
    const result = build('documents');
    expect(result.chart.series).toEqual([{ label: 'Election autumn', data: [3300, 3100, 3050, 2550] }]);
    expect(result.comparison).toEqual({ label: 'Usual autumn', data: [3000, 3000, 3000, 3000] });
    expect(result.finding).toBe('In 2022, the election autumn brought fewer documents than usual');
    expect(result.summary?.startsWith('In 2022 the election autumn brought 2,550 documents, fewer than the 3,000 of a usual autumn.')).toBe(true);
  });

  it('finds the first year of the newest unbroken run of election autumns below usual', () => {
    expect(build('votes').finding).toBe('Since 2014, election autumns have brought far fewer votes than usual');
    const mild = preElectionView.prepare!({
      ...tables(),
      autumns: rows(AUTUMNS, ['2014,yes,80,3000,86,90.4,3000,-11.5,0,NORMAL', '2018,yes,70,3000,86,90.4,3000,-22.57,0,NORMAL']),
    });
    expect(build('votes', ECHO, mild).finding).toBe('dashboardViews.preElection.finding.votes.since year=2014');
  });

  it('gives the 4 key figures of the newest election autumn with their values, units and labels', () => {
    const figures = build('votes').figures;
    expect(figures.map((f) => [f.key, f.value, f.unit, f.previous])).toEqual([
      ['votes', 30, 'count', null],
      ['usual', 90, 'count', null],
      ['change', -67, 'percent', null],
      ['attendance', 85.2, 'percent', null],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Votes in October–December 2022, the last election autumn',
      'Votes in a usual October–December',
      '2022 against a usual autumn',
      'Members present for votes in autumn 2022',
    ]);
  });

  it('shows "n/a" with a reason, never 0, for a zero or missing value (FR2.4)', async () => {
    const zero = preElectionView.prepare!({
      ...tables(),
      autumns: rows(AUTUMNS, ['2018,yes,50,3050,90,90.4,3000,-44.69,1.67,NOTABLE', '2022,yes,0,2550,,90.4,3000,,-15,']),
    });
    const figures = build('votes', ECHO, zero).figures;
    expect(figures.find((f) => f.key === 'votes')).toMatchObject({ value: null, reason: 'dashboardViews.preElection.na.noValue' });
    expect(figures.find((f) => f.key === 'change')?.value).toBeNull();
    expect(figures.find((f) => f.key === 'attendance')?.value).toBeNull();
    const items = await build('votes', ENGLISH, zero).drill!.load({ index: 1, label: '2022' });
    expect(items.items.map((i) => i.detail)).toEqual(['n/a', '2,550', 'n/a', 'n/a']);
    const table = build('votes', ENGLISH, zero).table!;
    expect(table.rows[1]).toEqual(['2022', 'n/a', 90.4, 'n/a']);
  });

  it('writes the "In short" summary from the numbers, saying the newest election year\'s autumn is not in the data yet', () => {
    expect(build('votes').summary).toBe([
      'Since 2014 the chamber has held far fewer votes in election autumns than in a usual autumn: 30 in 2022 against 90.',
      'Documents hold up better.',
      'The autumn of 2026 is not in the data yet.',
      'Pick an election to see how its autumn compared.',
    ].join(' '));
    const noSpring = preElectionView.prepare!({ ...tables(), quarters: rows(QUARTERS, ['2022,4,30,2550']) });
    expect(build('votes', ENGLISH, noSpring).summary).not.toContain('not in the data yet');
    expect(build('documents').summary).toContain('In 2022, votes changed by -67% and documents by -15% against a usual autumn.');
  });

  it('lists that autumn in figures behind a column: votes with its change against usual, documents, attendance and how unusual', async () => {
    const drill = build('votes').drill!;
    expect(drill.title).toBe('that autumn against a usual one');
    expect(drill.what).toBe('that autumn in figures');
    expect(drill.link).toEqual({ text: 'Open every autumn since 2010', href: PRE_ELECTION_SOURCES.autumns.path });
    const items = await drill.load({ index: 0, label: '2010' });
    expect(items.more).toBe('October–December 2010 against the average autumn.');
    expect(items.items).toEqual([
      { name: 'Votes', detail: '100 (+11% against usual)' },
      { name: 'Documents', detail: '3,300' },
      { name: 'Attendance', detail: '90.9%' },
      { name: 'How unusual', detail: 'Normal' },
    ]);
    expect((await drill.load({ index: 9, label: '?' })).why).toBe('The data has no figures for this autumn.');
  });

  it('has the newest election autumn, the one the board draws open, as the last column with its figures', async () => {
    const result = build('votes');
    expect(result.chart.labels.at(-1)).toBe('2022');
    const items = await result.drill!.load({ index: result.chart.labels.length - 1, label: '2022' });
    expect(items.items[0]).toEqual({ name: 'Votes', detail: '30 (-67% against usual)' });
    expect(items.items[3]).toEqual({ name: 'How unusual', detail: 'Elevated' });
  });

  it('gives the empty result for a measure it does not know, and for no data at all', () => {
    expect(preElectionView.build(data, 'seats', ENGLISH)).toEqual({ empty: true });
    const none = preElectionView.prepare!({ autumns: [], quarters: [] });
    expect(preElectionView.periods(none, ENGLISH)).toEqual([]);
    expect(preElectionView.build(none, 'votes', ENGLISH)).toEqual({ empty: true });
  });

  it('downloads the autumns file, whose date in the dates file is the chart\'s and the figures\' date', () => {
    const first = Object.values(preElectionView.sources)[0]!;
    expect(first.path).toBe(PRE_ELECTION_SOURCES.autumns.path);
    const dates = parseDataDates({ files: { 'pre-election-autumns.csv': { asOf: '2025-12-31' } } });
    expect(dataDateFor(dates, first.path)).toBe('2025-12-31');
    expect(preElectionView.slug).toBe('pre-election');
    expect(preElectionView.fullSource?.path).toBe('/cia-data/pre-election/view_riksdagen_q4_election_year_comparison_sample.csv');
  });

  it('explains the usual autumn, the missing autumn and the data\'s own labels, and tabulates every election autumn', () => {
    expect(build('votes').explainer).toBe([
      'Votes in the chamber in October–December of each election year. Wide column the election autumn, narrow column a usual autumn.',
      'A usual autumn: the average October–December of years without an election, 2011–2023.',
      'October–December 2026 is not in the data yet.',
      '“How unusual” is the data’s own classification.',
    ].join(' '));
    const table = build('votes').table!;
    expect(table.columns).toEqual(['Election year', 'Election autumn', 'Usual autumn', 'Against usual']);
    expect(table.rows[0]).toEqual(['2010', 100, 90.4, 11]);
    expect(table.columnUnits).toEqual([null, 'count', 'count', 'percent']);
  });
});
