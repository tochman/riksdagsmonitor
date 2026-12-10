/**
 * @file tests/dashboard-views/committee-workload-years.test.ts
 * @description "How much does each committee receive, and deliver?"
 * (US-0106 U7, US6.1): the "More charts" view on the Committee workload
 * page. A year picker inside the section offers the full years, newest
 * first; for the chosen year, one bar per standing committee with the
 * documents it received, most first, and "N reports delivered" beside each
 * value (the chart's `details`). The joint UFöU is left out. The table gives
 * both counts. The fixture counts are made up; 2026 is a partial year at the
 * test date.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { committeeWorkloadYearsView } from '../../src/browser/dashboard-views/committee-workload-years.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const NOW = new Date('2026-12-10T12:00:00Z');
const text = englishText();
const CONTEXT: ViewContext = { text, lang: 'en' };
const HEADER = 'year,committee,received,reported';

function rows(lines: readonly string[]): CSVRow[] {
  const columns = HEADER.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const LINES = [
  '2024,KU,300,1',
  '2024,FIU,150,25',
  '2025,AU,141,10',
  '2025,FIU,174,29',
  '2025,FÖU,137,12',
  '2025,JUU,378,32',
  '2025,KU,321,37',
  '2025,TU,498,17',
  '2025,UFÖU,600,3',
  '2026,KU,100,50',
];
const TABLES: LoadedTables = { summary: rows(LINES) };

function built(period: string, tables: LoadedTables = TABLES): ViewResult {
  const result = committeeWorkloadYearsView.build(committeeWorkloadYearsView.prepare!(tables), period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('committeeWorkloadYearsView — receive and deliver, by year', () => {
  it('offers the full years in its own picker, newest first and shown first, and no partial year', () => {
    const periods = committeeWorkloadYearsView.periods(committeeWorkloadYearsView.prepare!(TABLES), CONTEXT);
    expect(periods).toEqual([{ id: '2025', label: '2025' }, { id: '2024', label: '2024' }]);
    expect(committeeWorkloadYearsView.defaultPeriod?.(periods)).toBe('2025');
    expect(committeeWorkloadYearsView.periodLabel).toBe('dashboardFramework.labels.year');
    expect(committeeWorkloadYearsView.slug).toBe('committee-workload');
  });

  it('draws one bar per standing committee for the chosen year, most received first, with "N reports delivered" beside each value', () => {
    const { chart } = built('2025');
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', horizontal: true, valuesBesideBars: true, labelHeading: 'Committee' });
    expect(chart.labels).toEqual([
      'Transport and Communications (TU)', 'Justice (JuU)', 'Constitution (KU)', 'Finance (FiU)', 'Labour Market (AU)', 'Defence (FöU)',
    ]);
    expect(chart.series).toEqual([{ label: 'Documents received in 2025', data: [498, 378, 321, 174, 141, 137] }]);
    expect(chart.details).toEqual([
      '17 reports delivered', '32 reports delivered', '37 reports delivered', '29 reports delivered', '10 reports delivered', '12 reports delivered',
    ]);
    const earlier = built('2024').chart;
    expect(earlier.labels).toEqual(['Constitution (KU)', 'Finance (FiU)']);
    expect(earlier.details).toEqual(['1 report delivered', '25 reports delivered']);
  });

  it('lists the documents received and the reports delivered per committee in the table', () => {
    const table = built('2024').table!;
    expect(table.caption).toBe('Documents received and reports delivered per committee in 2024');
    expect(table.columns).toEqual(['Committee', 'Documents received', 'Reports delivered']);
    expect(table.columnUnits).toEqual([null, 'count', 'count']);
    expect(table.rows).toEqual([['Constitution (KU)', 300, 1], ['Finance (FiU)', 150, 25]]);
  });

  it('keeps the board\'s question as its title, and the board\'s line under it', () => {
    expect(built('2025').finding).toBe('How much does each committee receive, and deliver?');
    expect(text('dashboardViews.committeeWorkloadYears.lead')).toBe('Documents received against reports delivered, per committee, by year.');
    expect(built('2025').explainer).toBe('The documents each standing committee received in 2025, from the CIA annual committee documents export, '
      + 'and the reports it delivered, as recorded in the CIA committee decisions export. The joint committees are left out.');
  });

  it('gives the empty result without data, or for a year with no documents received', () => {
    const none = committeeWorkloadYearsView.prepare!({ summary: [] });
    expect(committeeWorkloadYearsView.periods(none, CONTEXT)).toEqual([]);
    expect(committeeWorkloadYearsView.build(none, '2025', CONTEXT)).toEqual({ empty: true });
    const reportsOnly = committeeWorkloadYearsView.prepare!({ summary: rows(['2025,KU,0,37']) });
    expect(committeeWorkloadYearsView.build(reportsOnly, '2025', CONTEXT)).toEqual({ empty: true });
  });
});
