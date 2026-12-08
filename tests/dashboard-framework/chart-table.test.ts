/**
 * @file tests/dashboard-framework/chart-table.test.ts
 * @description Every chart value as text (U5, AC4.2.1): `chartTable` turns a
 * Chart.js configuration into a table with one row per label and one column
 * per series, so line and bar charts with several series, gaps and point data
 * all reach the table; `specTable` does the same for a view's chart.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { chartTable, specTable } from '../../src/browser/dashboard-framework/chart.js';

describe('chartTable', () => {
  it('gives a bar chart with one series a row per label', () => {
    const table = chartTable(
      { type: 'bar', data: { labels: ['S', 'SD'], datasets: [{ label: 'Seats', data: [107, 72] }] } },
      { caption: 'Seats by party', labelHeading: 'Party' },
    );
    expect(table).toEqual({
      caption: 'Seats by party',
      columns: ['Party', 'Seats'],
      rows: [['S', 107], ['SD', 72]],
      unit: undefined,
    });
  });

  it('gives a line chart with several series a column per series', () => {
    const table = chartTable({
      type: 'line',
      data: {
        labels: ['2023', '2024', '2025'],
        datasets: [
          { label: 'S', data: [30, 31, 32] },
          { label: 'M', data: [20, 19, 18] },
          { label: 'SD', data: [18, 20, 21] },
        ],
      },
    }, { caption: 'Share over time', labelHeading: 'Year', unit: 'percent' });
    expect(table.columns).toEqual(['Year', 'S', 'M', 'SD']);
    expect(table.rows).toEqual([['2023', 30, 20, 18], ['2024', 31, 19, 20], ['2025', 32, 18, 21]]);
    expect(table.unit).toBe('percent');
  });

  it('keeps a gap as a dash rather than a zero', () => {
    const table = chartTable(
      { type: 'line', data: { labels: ['Q1', 'Q2'], datasets: [{ label: 'Votes', data: [12, null] }] } },
      { caption: 'c', labelHeading: 'Quarter' },
    );
    expect(table.rows).toEqual([['Q1', 12], ['Q2', '—']]);
  });

  it('reads point objects, taking the y value and naming the row after x when there are no labels', () => {
    const table = chartTable({
      type: 'scatter',
      data: { datasets: [{ label: 'Risk', data: [{ x: 10, y: 3 }, { x: 20, y: 4 }] }] },
    }, { caption: 'c', labelHeading: 'Absence' });
    expect(table.rows).toEqual([['10', 3], ['20', 4]]);
  });

  it('names an unlabelled series and gives a short series an empty cell', () => {
    const table = chartTable({
      type: 'bar',
      data: { labels: ['A', 'B'], datasets: [{ data: [1, 2] }, { label: 'Two', data: [3] }] },
    }, { caption: 'c', labelHeading: 'Item', seriesFallback: 'Values' });
    expect(table.columns).toEqual(['Item', 'Values', 'Two']);
    expect(table.rows).toEqual([['A', 1, 3], ['B', 2, '—']]);
  });
});

describe('specTable', () => {
  it('builds the table of a view chart with its heading and unit', () => {
    const table = specTable({
      type: 'bar',
      labels: ['FiU', 'TU'],
      series: [{ label: 'Received', data: [100, 30] }, { label: 'Reported', data: [1, 0] }],
      unit: 'count',
      labelHeading: 'Committee',
    }, 'Matters by committee');
    expect(table).toEqual({
      caption: 'Matters by committee',
      columns: ['Committee', 'Received', 'Reported'],
      rows: [['FiU', 100, 1], ['TU', 30, 0]],
      unit: 'count',
    });
  });
});
