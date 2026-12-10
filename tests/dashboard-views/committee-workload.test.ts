/**
 * @file tests/dashboard-views/committee-workload.test.ts
 * @description The free Committee workload dashboard's main view (US-0106
 * U7, US6.1, AC6.1.1, AC6.1.2), as its refined board draws it: one bar per
 * standing committee for the newest full year in the prepared file, the
 * reports it delivered, most first and equal counts in committee-code order,
 * labelled with the committee's name and code (FiU, JuU, FöU for the export's
 * upper-case codes), with the value beside each bar. The joint UFöU is left
 * out. The finding names the committee with the most reports by its formal
 * name; the chart note names the year from the data. No period picker, key
 * figures, summary, comparison or drill-down (FR3.1). The fixture counts are
 * made up; 2026 is a partial year at the test date.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadedTables, LoadResult, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { committeeWorkloadView } from '../../src/browser/dashboard-views/committee-workload.js';
import { committeeWorkloadYearsView } from '../../src/browser/dashboard-views/committee-workload-years.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const NOW = new Date('2026-12-10T12:00:00Z');
const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'year,committee,received,reported';

function rows(lines: readonly string[]): CSVRow[] {
  const columns = HEADER.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/**
 * 2024 and 2025 are full years; 2026 is partial and its KU count would top
 * the chart. UFÖU's made-up 40 reports would top 2025 if it were shown.
 * FIU and MJU tie at 29, AU and KRU at 10.
 */
const LINES = [
  '2024,KU,300,1',
  '2024,FIU,150,25',
  '2025,AU,141,10',
  '2025,FIU,174,29',
  '2025,FÖU,137,12',
  '2025,JUU,378,32',
  '2025,KRU,157,10',
  '2025,KU,321,37',
  '2025,MJU,429,29',
  '2025,TU,498,17',
  '2025,UFÖU,3,40',
  '2026,KU,100,50',
];
const TABLES: LoadedTables = { summary: rows(LINES) };

function built(tables: LoadedTables = TABLES, period = '2025'): ViewResult {
  const result = committeeWorkloadView.build(committeeWorkloadView.prepare!(tables), period, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

const DATES = parseDataDates({ files: { 'committee-workload.csv': { asOf: '2025-12-29', source: 'x.csv', rule: 'newest-record' } } });

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Committee workload</h2>';
  document.body.append(container);
  return renderDashboard(committeeWorkloadView, container, {
    text: CONTEXT.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/dashboards/committee-workload.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('committeeWorkloadView — the free Committee workload board', () => {
  it('has no period picker: it offers only the newest full year, passing over a later partial year', async () => {
    const data = committeeWorkloadView.prepare!(TABLES);
    expect(committeeWorkloadView.periods(data, CONTEXT)).toEqual([{ id: '2025', label: '2025' }]);
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('select')).toBeNull();
  });

  it('draws one bar per standing committee, most reports first and equal counts in code order, names with codes and values beside the bars, without UFöU', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', horizontal: true, valuesBesideBars: true, labelHeading: 'Committee' });
    expect(chart.labels).toEqual([
      'Constitution (KU)', 'Justice (JuU)', 'Finance (FiU)', 'Environment and Agriculture (MJU)',
      'Transport and Communications (TU)', 'Defence (FöU)', 'Labour Market (AU)', 'Cultural Affairs (KrU)',
    ]);
    expect(chart.series).toEqual([{ label: 'Reports delivered in 2025', data: [37, 32, 29, 29, 17, 12, 10, 10] }]);
    expect(chart.labels.join(' ')).not.toMatch(/UFöU|Foreign Affairs and Defence/);
  });

  it('names the committee with the most reports by its formal name, with the year and the count', () => {
    expect(built().finding).toBe('The Committee on the Constitution delivered the most reports in 2025: 37');
    const justice = LINES.map((line) => (line === '2025,JUU,378,32' ? '2025,JUU,378,41' : line));
    expect(built({ summary: rows(justice) }).finding).toBe('The Committee on Justice delivered the most reports in 2025: 41');
  });

  it('has no key figures, summary, comparison or drill-down (AC6.1.1)', () => {
    const result = built();
    expect(result.figures).toEqual([]);
    expect(result.summary).toBeUndefined();
    expect(result.comparison).toBeUndefined();
    expect(result.drill).toBeUndefined();
  });

  it('gives each committee\'s reports delivered in the table', () => {
    const table = built().table!;
    expect(table.caption).toBe('Reports each committee delivered in 2025');
    expect(table.columns).toEqual(['Committee', 'Reports delivered']);
    expect(table.columnUnits).toEqual([null, 'count']);
    expect(table.rows).toEqual([
      ['Constitution (KU)', 37], ['Justice (JuU)', 32], ['Finance (FiU)', 29], ['Environment and Agriculture (MJU)', 29],
      ['Transport and Communications (TU)', 17], ['Defence (FöU)', 12], ['Labour Market (AU)', 10], ['Cultural Affairs (KrU)', 10],
    ]);
  });

  it('names the year from the data in the chart note, and shows the data date of the prepared file', async () => {
    expect(built().explainer).toBe('Committee reports published in 2025, per committee, as recorded in the CIA committee decisions export. '
      + 'The data date is the newest report of 2025, the newest full year in the data (2026 is not complete yet).');
    const older = { summary: rows(LINES.filter((line) => line.startsWith('2024'))) };
    expect(built(older, '2024').explainer).toMatch(/^Committee reports published in 2024, per committee/);
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of December 29, 2025.');
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent)
      .toBe('The Committee on the Constitution delivered the most reports in 2025: 37');
  });

  it('gives the empty result without data, for another year, or for a year with no reports', () => {
    const none = committeeWorkloadView.prepare!({ summary: [] });
    expect(committeeWorkloadView.periods(none, CONTEXT)).toEqual([]);
    expect(committeeWorkloadView.build(none, '2025', CONTEXT)).toEqual({ empty: true });
    expect(committeeWorkloadView.build(committeeWorkloadView.prepare!(TABLES), '2024', CONTEXT)).toEqual({ empty: true });
    const noReports = committeeWorkloadView.prepare!({ summary: rows(['2025,KU,321,0', '2025,FIU,174,0']) });
    expect(committeeWorkloadView.build(noReports, '2025', CONTEXT)).toEqual({ empty: true });
  });

  it('gives the framework\'s failed state, with Try again, when the file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: '/cia-data/summaries/committee-workload.csv' }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent).toBe('Committee workload');
  });

  it('reads the prepared file only, in both views, and links the full decisions export', () => {
    const paths = (sources: Readonly<Record<string, { path: string }>>): string[] => Object.values(sources).map((s) => s.path);
    expect(paths(committeeWorkloadView.sources)).toEqual(['/cia-data/summaries/committee-workload.csv']);
    expect(paths(committeeWorkloadYearsView.sources)).toEqual(['/cia-data/summaries/committee-workload.csv']);
    expect(committeeWorkloadView.fullSource?.path).toBe('/cia-data/view_riksdagen_committee_decisions.csv');
  });
});
