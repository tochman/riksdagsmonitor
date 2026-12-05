/**
 * @file tests/dashboard-framework/model.test.ts
 * @description The dashboard model (U5, AC4.1.1, AC4.4.1): values written for
 * the reader, the change of a key figure against the previous period (and the
 * text when there is none), the finding as the heading with the descriptive
 * title as its fallback, and the empty result for a period with no data.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { formatChange, formatValue, headingFor, resolvePeriod } from '../../src/browser/dashboard-framework/model.js';
import type { DashboardView, Figure, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { echoText } from './helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };

function result(figures: readonly Figure[], finding = 'A finding'): ViewResult {
  return {
    finding,
    figures,
    explainer: 'What it shows',
    chart: { type: 'bar', labels: ['A'], series: [{ label: 'S', data: [1] }], unit: 'count', labelHeading: 'Party' },
  };
}

/** A view over years: 2023 and 2024 have data, 2022 has none. */
const yearView: DashboardView<Record<string, number>> = {
  id: 'test',
  sources: {},
  prepare: () => ({ '2023': 80, '2024': 91 }),
  periods: () => [{ id: '2023', label: '2023' }, { id: '2024', label: '2024' }],
  build: (data, period) => {
    const value = data[period];
    if (value === undefined) return { empty: true };
    return result([
      { key: 'share', label: 'Share', value, unit: 'percent' },
      { key: 'fixed', label: 'Fixed', value: 5, unit: 'count', previous: 2 },
      ...(period === '2024' ? [{ key: 'new', label: 'New', value: 1, unit: 'count' as const }] : []),
    ], `Finding for ${period}`);
  },
};

describe('formatValue', () => {
  it('writes counts with grouping, percentages with a percent sign and scores with one decimal', () => {
    expect(formatValue(12345, 'count', 'en')).toBe('12,345');
    expect(formatValue(91.24, 'percent', 'en')).toBe('91.2%');
    expect(formatValue(33.333, 'score', 'en')).toBe('33.3');
    expect(formatValue(91.24, 'percent', 'sv')).toMatch(/^91,2\s%$/u);
  });
});

describe('formatChange', () => {
  it('gives a rise in percentages as points with a plus sign', () => {
    expect(formatChange(91, 88, 'percent', echoText, 'en')).toBe('dashboardFramework.change.points change=+3');
  });

  it('gives a fall in counts with a minus sign', () => {
    expect(formatChange(100, 112, 'count', echoText, 'en')).toBe('dashboardFramework.change.value change=−12');
  });

  it('says there is no change when the values match after rounding', () => {
    expect(formatChange(50.01, 50.04, 'percent', echoText, 'en')).toBe('dashboardFramework.change.same');
  });

  it('says there is no earlier period when there is nothing to compare with', () => {
    expect(formatChange(10, null, 'count', echoText, 'en')).toBe('dashboardFramework.change.none');
    expect(formatChange(10, undefined, 'count', echoText, 'en')).toBe('dashboardFramework.change.none');
  });
});

describe('resolvePeriod', () => {
  it('takes each figure\'s earlier value from the previous period with the same key', () => {
    const data = yearView.prepare!({});
    const resolved = resolvePeriod(yearView, data, '2024', CONTEXT);
    expect(resolved.empty).toBe(false);
    if (resolved.empty) return;
    expect(resolved.result.finding).toBe('Finding for 2024');
    expect(resolved.figures.map((f) => [f.key, f.previous])).toEqual([
      ['share', 80],
      ['fixed', 2],
      ['new', null],
    ]);
  });

  it('gives no earlier value when the previous period has no data', () => {
    const data = yearView.prepare!({});
    const resolved = resolvePeriod(yearView, data, '2023', CONTEXT);
    if (resolved.empty) throw new Error('2023 has data');
    expect(resolved.figures.find((f) => f.key === 'share')?.previous).toBeNull();
  });

  it('is empty for a period with no data, and the heading falls back to the descriptive title', () => {
    const data = yearView.prepare!({});
    const resolved = resolvePeriod(yearView, data, '2021', CONTEXT);
    expect(resolved).toEqual({ empty: true });
    expect(headingFor(resolved, 'Votes by party')).toBe('Votes by party');
    const full = resolvePeriod(yearView, data, '2024', CONTEXT);
    expect(headingFor(full, 'Votes by party')).toBe('Finding for 2024');
  });

  it('falls back to the title when a view gives no finding', () => {
    const view: DashboardView = {
      id: 'blank',
      sources: {},
      periods: () => [{ id: '2024', label: '2024' }],
      build: () => result([], '  '),
    };
    const resolved = resolvePeriod(view, {}, '2024', CONTEXT);
    expect(headingFor(resolved, 'Descriptive title')).toBe('Descriptive title');
  });
});
