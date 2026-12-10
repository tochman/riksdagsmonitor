/**
 * @file tests/dashboard-views/committees-more-charts.test.ts
 * @description The two "More charts" kept on the Committees page (US-0106
 * U10, US9.1, AC9.1.3), each its own framework view in its own section
 * (ADR-002): documents per committee year by year since 2002, and reports per
 * committee by quarter of the picked year. Each is titled with the board's
 * question and is empty without data.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { committeesQuartersView } from '../../src/browser/dashboard-views/existing/committees-quarters.js';
import { committeesYearlyView } from '../../src/browser/dashboard-views/existing/committees-yearly.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

function built<D>(view: DashboardView<D>, data: D, period: string): ViewResult {
  const result = view.build(data, period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

const yearly = committeesYearlyView.prepare!({
  documents: rows('committee,year,documents', ['SoU,2000,400', 'SoU,2002,410', 'TU,2002,300', 'SoU,2004,420', 'TU,2003,310', 'TU,2004,320']),
});

const quarters = committeesQuartersView.prepare!({
  quarters: rows('committee,year,quarter,reports', [
    'SoU,2025,1,4', 'SoU,2025,2,6', 'SoU,2025,4,9', 'TU,2025,3,20', 'TU,2024,1,2',
  ]),
});

describe('committeesYearlyView — documents per committee, year by year', () => {
  it('draws one series per committee over the years since 2002, a missing year as a gap', () => {
    const options = committeesYearlyView.periods(yearly, CONTEXT);
    expect(options).toHaveLength(1);
    const result = built(committeesYearlyView, yearly, options[0]!.id);
    expect(result.chart.type).toBe('line');
    expect(result.chart.labels).toEqual(['2002', '2003', '2004']);
    expect(result.chart.series).toEqual([
      { label: 'Health and Welfare (SoU)', data: [410, null, 420] },
      { label: 'Transport and Communications (TU)', data: [300, 310, 320] },
    ]);
  });

  it('is titled with the board\'s question', () => {
    const result = built(committeesYearlyView, yearly, committeesYearlyView.periods(yearly, CONTEXT)[0]!.id);
    expect(result.finding).toBe('How much does each committee deliver, year by year?');
    expect(result.explainer).toBe('Documents each committee handled per year, 2002 to 2004.');
  });

  it('is empty without data', () => {
    const none = committeesYearlyView.prepare!({ documents: [] });
    expect(committeesYearlyView.periods(none, CONTEXT)).toEqual([]);
    expect(committeesYearlyView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});

describe('committeesQuartersView — reports per committee by quarter', () => {
  it('gives the reports of each committee in each quarter of the picked year, newest year first', () => {
    const options = committeesQuartersView.periods(quarters, CONTEXT);
    expect(options.map((o) => o.id)).toEqual(['2025', '2024']);
    expect(committeesQuartersView.defaultPeriod?.(options)).toBe('2025');
    const result = built(committeesQuartersView, quarters, '2025');
    expect(result.chart.labels).toEqual(['Transport and Communications (TU)', 'Health and Welfare (SoU)']);
    expect(result.chart.series).toEqual([
      { label: 'Quarter 1', data: [0, 4] },
      { label: 'Quarter 2', data: [0, 6] },
      { label: 'Quarter 3', data: [20, 0] },
      { label: 'Quarter 4', data: [0, 9] },
    ]);
  });

  it('is titled with the board\'s question', () => {
    const result = built(committeesQuartersView, quarters, '2025');
    expect(result.finding).toBe('When are committees busiest?');
    expect(result.explainer).toBe('Reports per committee in each quarter of 2025, by the date each report was created. Reports counted: 39.');
  });

  it('is empty without data and for a year with no reports', () => {
    const none = committeesQuartersView.prepare!({ quarters: [] });
    expect(committeesQuartersView.periods(none, CONTEXT)).toEqual([]);
    expect(committeesQuartersView.build(quarters, '2019', CONTEXT)).toEqual({ empty: true });
  });
});
