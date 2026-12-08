/**
 * @file tests/dashboard-framework/secondary-charts.test.ts
 * @description Values for every secondary chart (U5, AC4.2.1, AC4.2.2). The
 * values-table Chart.js plugin, registered for every chart the dashboards
 * draw (also those made with `new Chart` directly), puts a "Show the values"
 * table after each chart and gives each series its own dash pattern and point
 * style. The framework's own main chart is left alone: it has its table.
 * `d3ValuesTable` does the same for the D3 charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createValuesTablePlugin, d3ValuesTable, type ValuesChart } from '../../src/browser/dashboard-framework/values-table.js';
import { seriesStyle } from '../../src/browser/dashboard-framework/chart.js';
import { echoText } from './helpers.js';

const plugin = createValuesTablePlugin(echoText);

function chartIn(host: HTMLElement, overrides: Partial<ValuesChart['config']> = {}): ValuesChart {
  const canvas = document.createElement('canvas');
  canvas.id = 'votesChart';
  canvas.setAttribute('aria-label', 'Votes per party');
  host.append(canvas);
  const config: ValuesChart['config'] = {
    type: 'line',
    data: {
      labels: ['2024', '2025'],
      datasets: [{ label: 'S', data: [10, 12] }, { label: 'M', data: [8, null] }],
    },
    ...overrides,
  };
  return { canvas, config, data: config.data };
}

const rows = (root: ParentNode): string[][] =>
  [...root.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent ?? ''));

afterEach(() => {
  document.body.replaceChildren();
});

describe('values-table plugin', () => {
  it('puts a "Show the values" table with every value right after the chart', () => {
    const card = document.createElement('div');
    card.className = 'chart-card';
    document.body.append(card);
    const chart = chartIn(card);
    plugin.afterUpdate(chart);
    const details = card.querySelector('details.rm-values');
    expect(details?.previousElementSibling).toBe(chart.canvas);
    expect(details?.querySelector('summary')?.textContent).toBe('dashboardFramework.showValues');
    expect(details?.querySelector('caption')?.textContent).toBe('Votes per party');
    expect([...(details?.querySelectorAll('thead th') ?? [])].map((th) => th.textContent))
      .toEqual(['dashboardFramework.labels.category', 'S', 'M']);
    expect(rows(details!)).toEqual([['2024', '10', '8'], ['2025', '12', '—']]);
  });

  it('places the table after a wrapper that holds only the canvas, and refreshes it on update', () => {
    const wrapper = document.createElement('div');
    wrapper.className = 'chart-container';
    document.body.append(wrapper);
    const chart = chartIn(wrapper);
    plugin.afterUpdate(chart);
    expect(wrapper.nextElementSibling?.matches('details.rm-values')).toBe(true);
    (chart.data.datasets[0]!.data as (number | null)[])[0] = 99;
    plugin.afterUpdate(chart);
    expect(document.querySelectorAll('details.rm-values')).toHaveLength(1);
    expect(rows(document.body)[0]).toEqual(['2024', '99', '8']);
  });

  it('gives line and bar series their own dash pattern and point style, keeping any they set', () => {
    const chart = chartIn(document.body, {
      type: 'bar',
      data: { labels: ['a'], datasets: [{ label: 'One', data: [1] }, { label: 'Two', data: [2], borderDash: [9, 9] }] },
    });
    plugin.beforeInit(chart);
    const [one, two] = chart.config.data.datasets;
    expect(one?.borderDash).toEqual(seriesStyle(0).borderDash);
    expect(one?.pointStyle).toBe(seriesStyle(0).pointStyle);
    expect(two?.borderDash).toEqual([9, 9]);
  });

  it('leaves the framework main chart and pie slices alone', () => {
    const section = document.createElement('section');
    section.setAttribute('data-rm-dashboard', 'x');
    document.body.append(section);
    const main = chartIn(section);
    plugin.afterUpdate(main);
    expect(section.querySelector('details')).toBeNull();

    const pie = chartIn(document.body, { type: 'doughnut', data: { labels: ['A'], datasets: [{ data: [1] }] } });
    plugin.beforeInit(pie);
    expect(pie.config.data.datasets[0]?.borderDash).toBeUndefined();
    plugin.afterUpdate(pie);
    expect(rows(document.body)).toEqual([['A', '1']]);
  });

  it('never leaves "Show the values" empty when a chart draws before the texts have loaded', () => {
    const early = createValuesTablePlugin(() => '');
    const chart = chartIn(document.body);
    early.afterUpdate(chart);
    const summary = document.querySelector('details.rm-values summary');
    // English until the texts arrive; data-i18n lets the page's translator
    // fill in the reader's language then (axe summary-name, AC1.7.2).
    expect(summary?.textContent).toBe('Show the values');
    expect(summary?.getAttribute('data-i18n')).toBe('dashboardFramework.showValues');
  });

  it('falls back to the card heading when the canvas has no label', () => {
    const card = document.createElement('div');
    card.className = 'chart-card';
    card.innerHTML = '<h3>Momentum</h3>';
    document.body.append(card);
    const chart = chartIn(card);
    chart.canvas.removeAttribute('aria-label');
    plugin.afterUpdate(chart);
    expect(card.querySelector('caption')?.textContent).toBe('Momentum');
  });
});

describe('registration', () => {
  it('registers the plugin once for every chart the dashboards draw', async () => {
    const { registerBrowserGlobals } = await import('../../src/browser/shared/register-globals.js');
    registerBrowserGlobals();
    registerBrowserGlobals();
    const { Chart } = await import('chart.js/auto');
    expect(Chart.registry.plugins.get('rmValuesTable')).toBeDefined();
  });
});

describe('d3ValuesTable', () => {
  it('lists every row the D3 chart draws after its container, once', () => {
    const host = document.createElement('div');
    host.id = 'coalitionAlignmentChart';
    document.body.append(host);
    const spec = { caption: 'Coalition alignment', columns: ['Pair', 'Share'], rows: [['KD–M', 84], ['MP–S', 70]], unit: 'percent' as const };
    d3ValuesTable(host, spec, echoText, 'en');
    d3ValuesTable(host, spec, echoText, 'en');
    expect(document.querySelectorAll('details.rm-values')).toHaveLength(1);
    expect(host.nextElementSibling?.getAttribute('data-rm-values-for')).toBe('coalitionAlignmentChart');
    expect(rows(document.body)).toEqual([['KD–M', '84%'], ['MP–S', '70%']]);
  });

  it('builds a very large table only when the reader opens it', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const build = vi.fn(() => ({ caption: 'Big', columns: ['Name', 'Score'], rows: [['A', 1], ['B', 2]], unit: 'score' as const }));
    d3ValuesTable(host, build, echoText, 'en');
    const details = host.nextElementSibling as HTMLDetailsElement;
    expect(details.querySelector('summary')?.textContent).toBe('dashboardFramework.showValues');
    expect(build).not.toHaveBeenCalled();
    expect(details.querySelector('table')).toBeNull();
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    details.dispatchEvent(new Event('toggle'));
    expect(build).toHaveBeenCalledOnce();
    expect(rows(details)).toEqual([['A', '1'], ['B', '2']]);
  });
});
