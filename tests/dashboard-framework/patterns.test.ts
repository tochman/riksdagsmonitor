/**
 * @file tests/dashboard-framework/patterns.test.ts
 * @description Series told apart without colour (U5, AC4.2.2): each series
 * gets its own dash pattern and point style, chart configurations carry them,
 * bars carry value labels and lines end in a direct label with the series name
 * and value.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';

import { applyPatterns, seriesStyle, toChartConfig, valueLabelsPlugin } from '../../src/browser/dashboard-framework/chart.js';
import type { ChartConfigLike, LabelledChart } from '../../src/browser/dashboard-framework/chart.js';

describe('seriesStyle', () => {
  it('gives the first six series six different dash patterns', () => {
    const dashes = [0, 1, 2, 3, 4, 5].map((i) => JSON.stringify(seriesStyle(i).borderDash));
    expect(new Set(dashes).size).toBe(6);
  });

  it('gives the first six series six different point styles, then repeats', () => {
    const points = [0, 1, 2, 3, 4, 5].map((i) => seriesStyle(i).pointStyle);
    expect(new Set(points).size).toBe(6);
    expect(seriesStyle(6)).toEqual(seriesStyle(0));
  });
});

describe('applyPatterns and toChartConfig', () => {
  it('adds a dash pattern and point style to every line series without losing its data', () => {
    const input: ChartConfigLike = {
      type: 'line',
      data: { labels: ['a'], datasets: [{ label: 'One', data: [1] }, { label: 'Two', data: [2], borderDash: [9, 9] }] },
    };
    const config = applyPatterns(input);
    const [one, two] = config.data.datasets;
    expect(one).toMatchObject({ label: 'One', data: [1], borderDash: seriesStyle(0).borderDash, pointStyle: seriesStyle(0).pointStyle });
    expect(two?.borderDash).toEqual([9, 9]);
    expect(two?.pointStyle).toBe(seriesStyle(1).pointStyle);
  });

  it('builds a bar configuration with outlined, patterned series and the value labels plugin', () => {
    const config = toChartConfig({
      type: 'bar',
      labels: ['FiU', 'TU'],
      series: [{ label: 'Received', data: [100, 30] }, { label: 'Reported', data: [1, 0] }],
      unit: 'count',
      labelHeading: 'Committee',
      horizontal: true,
    }, { lang: 'en', colours: ['#111111', '#222222'] });
    expect(config.type).toBe('bar');
    expect(config.options?.indexAxis).toBe('y');
    const datasets = config.data.datasets;
    expect(datasets.map((d) => d.borderDash)).toEqual([seriesStyle(0).borderDash, seriesStyle(1).borderDash]);
    expect(datasets.every((d) => (d.borderWidth ?? 0) > 0)).toBe(true);
    expect(datasets[0]?.borderColor).toBe('#111111');
    expect(config.plugins?.map((p) => p.id)).toContain('rmValueLabels');
  });

  it('builds a line configuration whose series keep their own colours, dashes and points', () => {
    const config = toChartConfig({
      type: 'line',
      labels: ['2023', '2024'],
      series: [{ label: 'S', data: [30, 31] }, { label: 'M', data: [20, null] }],
      unit: 'percent',
      labelHeading: 'Year',
    }, { lang: 'en', colours: ['#111111'] });
    expect(config.options?.indexAxis).toBe('x');
    expect(config.data.datasets[1]).toMatchObject({ label: 'M', data: [20, null], pointStyle: seriesStyle(1).pointStyle });
    expect(config.data.datasets[1]?.borderColor).toBe('#111111');
  });
});

function fakeChart(type: 'bar' | 'line', datasets: { label: string; data: (number | null)[] }[], points: { x: number; y: number }[][]): {
  chart: LabelledChart; fillText: ReturnType<typeof vi.fn>;
} {
  const fillText = vi.fn();
  const ctx = { save: vi.fn(), restore: vi.fn(), fillText, font: '', fillStyle: '', textAlign: '', textBaseline: '' };
  const chart: LabelledChart = {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    data: { datasets },
    options: { indexAxis: 'x' },
    config: { type },
    getDatasetMeta: (i: number) => ({ hidden: false, data: points[i] ?? [] }),
  };
  return { chart, fillText };
}

describe('valueLabelsPlugin', () => {
  it('writes each bar value next to its bar, skipping gaps', () => {
    const { chart, fillText } = fakeChart('bar', [{ label: 'Seats', data: [107, null, 72] }],
      [[{ x: 10, y: 50 }, { x: 20, y: 60 }, { x: 30, y: 70 }]]);
    valueLabelsPlugin((v) => `${v} seats`).afterDatasetsDraw(chart);
    expect(fillText.mock.calls.map((c) => c[0])).toEqual(['107 seats', '72 seats']);
  });

  it('ends each line with its series name and last value', () => {
    const { chart, fillText } = fakeChart('line', [
      { label: 'S', data: [30, 31, null] },
      { label: 'M', data: [20, 19, 18] },
    ], [
      [{ x: 0, y: 5 }, { x: 10, y: 6 }, { x: 20, y: 7 }],
      [{ x: 0, y: 8 }, { x: 10, y: 9 }, { x: 20, y: 10 }],
    ]);
    valueLabelsPlugin((v) => String(v)).afterDatasetsDraw(chart);
    // Six pixels after the last drawn point of each series.
    expect(fillText.mock.calls.map((c) => [c[0], c[1]])).toEqual([['S: 31', 16], ['M: 18', 26]]);
  });
});
