/**
 * @file tests/dashboard-views/committees.test.ts
 * @description The Committees main view (US-0106 U10, US9.1, AC9.1.1), built
 * as its refined board draws it: the documents each committee handled in the
 * picked year against four years earlier, the "In short" summary, four key
 * figures, the top 10 committees in the chart and all of them in the table,
 * and a drill-down to each committee's newest decided reports. Fixture tables
 * are the prepared files' rows; committees are public bodies, and the
 * reports have made-up titles.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { committeesView } from '../../src/browser/dashboard-views/existing/committees.js';
import { COMMITTEES_SOURCES } from '../../src/browser/dashboard-views/summaries/committees.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const DOCS_2025: Readonly<Record<string, number>> = {
  SoU: 557, TU: 498, MJU: 429, JuU: 378, UbU: 334, KU: 321, CU: 316, NU: 249,
  SkU: 248, UU: 219, FiU: 175, SfU: 174, KrU: 157, AU: 141, FöU: 137, UFöU: 3,
};
const DOCS_2021: Readonly<Record<string, number>> = {
  SoU: 617, TU: 538, MJU: 533, JuU: 464, UbU: 364, KU: 319, CU: 327, NU: 308,
  SkU: 345, UU: 182, FiU: 202, SfU: 281, KrU: 186, AU: 152, FöU: 107,
};

function tables(): LoadedTables {
  const documents = [
    ...Object.entries(DOCS_2021).map(([code, n]) => `${code},2021,${n}`),
    'SoU,2023,450',
    'SoU,2024,500',
    ...Object.entries(DOCS_2025).map(([code, n]) => `${code},2025,${n}`),
  ];
  return {
    documents: rows('committee,year,documents', documents),
    decisions: rows('year,reports_decided,decisions,by_vote,committee_won', [
      '2023,0,0,0,0', '2024,312,1961,531,1960', '2025,225,1076,306,1076',
    ]),
    latest: rows('committee,report,title,date,decided,committee_won,link', [
      'SoU,SoU37,Report A,2026-03-26,acclamation,yes,https://data.riksdagen.se/dokument/HD01SoU37.html',
      'SoU,SoU19,Report B,2025-10-07,vote,no,',
    ]),
  };
}

const data = committeesView.prepare!(tables());

function build(period: string, context: ViewContext = ENGLISH): ViewResult {
  const result = committeesView.build(data, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

describe('committeesView — the Committees dashboard', () => {
  it('offers the years with data, newest first, and shows the newest', () => {
    const options = committeesView.periods(data, ENGLISH);
    expect(options.map((o) => o.id)).toEqual(['2025', '2024', '2023', '2021']);
    expect(committeesView.defaultPeriod?.(options)).toBe('2025');
  });

  it('names the busiest committee in the finding, and says most committees handle fewer than four years ago', () => {
    expect(build('2025').finding).toBe('Health and Welfare handles the most documents; most committees handle fewer than four years ago');
    expect(build('2024').finding).toBe('Health and Welfare handles the most documents');
  });

  it('gives the 4 key figures of the board with their values and units', () => {
    const result = build('2025');
    expect(result.figures.map((f) => [f.key, f.value, f.unit])).toEqual([
      ['busiest', 557, 'count'],
      ['reports', 225, 'count'],
      ['byVote', 28.4, 'percent'],
      ['largestFall', -38.1, 'percent'],
    ]);
    expect(result.figures.map((f) => f.label)).toEqual([
      'Documents the Health and Welfare Committee handled in 2025, the most',
      'Committee reports the chamber decided in 2025',
      'Decisions in 2025 settled by a vote rather than acclamation',
      'Fall in the Social Insurance Committee’s documents since 2021, the largest',
    ]);
    expect(result.figures[0]?.previous).toBe(500);
  });

  it('shows "n/a" with a reason, never 0, when a share has no decisions or there is nothing to compare (FR2.4)', () => {
    const figures = build('2023').figures;
    const byVote = figures.find((f) => f.key === 'byVote')!;
    const fall = figures.find((f) => f.key === 'largestFall')!;
    expect(byVote.value).toBeNull();
    expect(byVote.reason).toBe('dashboardViews.committees.na.noDecisions');
    expect(fall.value).toBeNull();
    expect(fall.reason).toBe('dashboardViews.committees.na.noCompare');
    expect(figures.find((f) => f.key === 'reports')?.value).toBe(0);
  });

  it('writes the "In short" summary as 3 sentences built from the numbers', () => {
    expect(build('2025').summary).toBe([
      'The Health and Welfare Committee handled the most documents in 2025, 557, though fewer than in 2021.',
      'Most committees handled less than four years ago; Constitution, Foreign Affairs, and Defence handled more.',
      'The chamber backed the committee in every decision; 28.4% were settled by a vote.',
    ].join(' '));
    expect(build('2024').summary).toBe([
      'The Health and Welfare Committee handled the most documents in 2024, 500.',
      'The chamber backed the committee in nearly every decision; 27.1% were settled by a vote.',
    ].join(' '));
  });

  it('compares each committee with the same committee four years earlier, as a gap when that year has no value', () => {
    const result = build('2025');
    expect(result.comparison?.label).toBe('2021');
    expect(result.comparison?.data).toEqual([617, 538, 533, 464, 364, 319, 327, 308, 345, 182]);
    const none = build('2024');
    expect(none.comparison?.label).toBe('2020');
    expect(none.comparison?.data).toEqual([null]);
  });

  it('charts the top 10 committees with their names and codes, and lists all 16 in the table', () => {
    const result = build('2025');
    expect(result.chart.labels).toHaveLength(10);
    expect(result.chart.labels.slice(0, 2)).toEqual(['Health and Welfare (SoU)', 'Transport and Communications (TU)']);
    expect(result.chart.series[0]).toEqual({ label: '2025', data: [557, 498, 429, 378, 334, 321, 316, 249, 248, 219] });
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, unit: 'count' });
    expect(result.table?.rows).toHaveLength(16);
    expect(result.table?.columns).toEqual(['Committee', '2025', '2021']);
    expect(result.table?.rows.at(-1)).toEqual(['Foreign Affairs and Defence (UFöU)', 3, 'n/a']);
    expect(result.explainer).toBe('Documents each committee handled. Thick bar 2025, thin bar 2021. Top 10 of 16 committees. Joint committees are not included.');
  });

  it('opens a committee\'s newest decided reports from the latest file, linking a report only when it has a link', async () => {
    const drill = build('2025').drill!;
    expect(drill.title).toBe('latest reports and how the chamber decided');
    expect(drill.what).toBe('the latest reports');
    const items = await drill.load({ index: 0, label: 'Health and Welfare (SoU)' });
    expect(items.more).toBe('The 2 newest reports the chamber has decided.');
    expect(items.items).toEqual([
      { name: 'Report A (SoU37)', detail: 'Mar 26, 2026 · by acclamation, the committee’s proposal won', href: 'https://data.riksdagen.se/dokument/HD01SoU37.html' },
      { name: 'Report B (SoU19)', detail: 'Oct 7, 2025 · by vote, the committee’s proposal did not win every point' },
    ]);
  });

  it('gives a committee with no decided reports the empty drill state with its reason', async () => {
    const items = await build('2025', ECHO).drill!.load({ index: 1, label: 'TU' });
    expect(items).toEqual({ items: [], why: 'dashboardViews.committees.drill.none' });
  });

  it('gives the empty result for a period with no data, and for no data at all', () => {
    expect(committeesView.build(data, '1999', ENGLISH)).toEqual({ empty: true });
    const none = committeesView.prepare!({ documents: [], decisions: [], latest: [] });
    expect(committeesView.periods(none, ENGLISH)).toEqual([]);
    expect(committeesView.build(none, '2025', ENGLISH)).toEqual({ empty: true });
  });

  it('downloads the documents file, whose date in the dates file is the chart\'s and the figures\' date', () => {
    const first = Object.values(committeesView.sources)[0]!;
    expect(first.path).toBe(COMMITTEES_SOURCES.documents.path);
    const dates = parseDataDates({ files: { 'committees-documents.csv': { asOf: '2025-12-31' } } });
    expect(dataDateFor(dates, first.path)).toBe('2025-12-31');
    expect(committeesView.slug).toBe('committees');
  });

  it('says no committee fell when every committee handled more, and most committees handle more in the finding', () => {
    const rising = committeesView.prepare!({
      documents: rows('committee,year,documents', ['SoU,2021,5', 'TU,2021,4', 'SoU,2025,10', 'TU,2025,8']),
      decisions: [],
      latest: [],
    });
    const result = committeesView.build(rising, '2025', ECHO);
    if (result.empty) throw new Error('no data');
    const fall = result.figures.find((f) => f.key === 'largestFall')!;
    expect(fall.value).toBeNull();
    expect(fall.reason).toBe('dashboardViews.committees.na.noFall');
    expect(result.finding).toBe('dashboardViews.committees.findingMore committee=dashboardViews.committees.names.sou');
    expect(result.figures.find((f) => f.key === 'reports')?.reason).toBe('dashboardViews.committees.na.noDecisions');
  });
});
