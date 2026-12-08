/**
 * @module DashboardFramework/ValuesTable
 * @description Values for every secondary chart (U5, AC4.2.1, AC4.2.2). The
 * values-table Chart.js plugin is registered once, for every chart the
 * dashboards draw, including those made with `new Chart` directly. Before a
 * chart is set up it gives each line and bar series its own dash pattern and
 * point style; after each update it puts, right after the chart, a "Show the
 * values" disclosure with a table of every value. The framework's main chart
 * is left alone, as it has its own table. {@link d3ValuesTable} does the same
 * for the D3 charts from the rows they draw.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { chartTable, seriesStyle, type DatasetLike } from './chart.js';
import { renderTable } from './render.js';
import type { TableSpec, Translate } from './types.js';

/** The parts of a Chart.js chart the plugin reads. */
export interface ValuesChart {
  readonly canvas: HTMLCanvasElement;
  readonly config: {
    type?: string;
    data: { labels?: readonly (string | number)[]; datasets: DatasetLike[] };
  };
  readonly data: { labels?: readonly (string | number)[]; datasets: DatasetLike[] };
}

/** The values-table plugin. */
export interface ValuesTablePlugin {
  readonly id: 'rmValuesTable';
  beforeInit(chart: ValuesChart): void;
  afterUpdate(chart: ValuesChart): void;
}

const PATTERNED_TYPES = new Set(['line', 'bar', 'radar']);
let tableCount = 0;

function captionFor(canvas: HTMLCanvasElement, text: Translate): string {
  const label = canvas.getAttribute('aria-label')?.trim();
  return label || headingCaption(canvas, text('dashboardFramework.showValues'));
}

/** The heading of the card or section a chart sits in, for a table caption; `fallback` without one. */
export function headingCaption(chart: Element, fallback: string): string {
  const heading = chart.closest('.chart-card, section, figure')?.querySelector('h2, h3, h4, figcaption');
  return heading?.textContent?.trim() || fallback;
}

/**
 * Put (or replace) the "Show the values" disclosure for `owner` right after
 * `anchor`. A function for `table` is called only when the reader first
 * opens the disclosure, for tables too large to build up front.
 */
function placeDisclosure(anchor: Element, owner: string, table: HTMLElement | (() => HTMLElement), text: Translate): void {
  const parent = anchor.parentElement;
  if (!parent) return;
  const existing = parent.querySelector(`:scope > details.rm-values[data-rm-values-for="${CSS.escape(owner)}"]`);
  const details = existing ?? document.createElement('details');
  details.className = 'rm-values';
  details.setAttribute('data-rm-values-for', owner);
  const summary = document.createElement('summary');
  // A chart can draw before the texts have loaded (the hub starts both at
  // once): English until then, and data-i18n lets the page's translator put
  // in the reader's language when they arrive, so the summary is never empty.
  summary.setAttribute('data-i18n', 'dashboardFramework.showValues');
  summary.textContent = text('dashboardFramework.showValues') || 'Show the values';
  if (typeof table === 'function') {
    details.replaceChildren(summary);
    const build = (): void => {
      if (!(details as HTMLDetailsElement).open || details.querySelector('table')) return;
      details.append(table());
      details.removeEventListener('toggle', build);
    };
    details.addEventListener('toggle', build);
  } else {
    details.replaceChildren(summary, table);
  }
  if (!existing) anchor.after(details);
}

function ownerId(element: Element): string {
  if (!element.id) element.id = `rm-values-owner-${++tableCount}`;
  return element.id;
}

/** The plugin, writing its texts with `text`. */
export function createValuesTablePlugin(text: Translate, language: string | (() => string) = 'en'): ValuesTablePlugin {
  const lang = (): string => (typeof language === 'function' ? language() : language);
  return {
    id: 'rmValuesTable',
    beforeInit(chart: ValuesChart): void {
      if (!PATTERNED_TYPES.has(chart.config.type ?? '')) return;
      chart.config.data.datasets.forEach((dataset, i) => {
        const style = seriesStyle(i);
        dataset.borderDash ??= style.borderDash;
        dataset.pointStyle ??= style.pointStyle;
      });
    },
    afterUpdate(chart: ValuesChart): void {
      const canvas = chart.canvas;
      if (!canvas?.isConnected || canvas.closest('[data-rm-dashboard]')) return;
      const spec = chartTable(
        { type: chart.config.type ?? 'bar', data: { labels: chart.data.labels, datasets: chart.data.datasets } },
        {
          caption: captionFor(canvas, text),
          labelHeading: text('dashboardFramework.labels.category'),
          seriesFallback: text('dashboardFramework.labels.value'),
        },
      );
      const wrapper = canvas.parentElement;
      const anchor = wrapper && wrapper.children.length === 1 && !wrapper.matches('.chart-card, section, figure, main, body')
        ? wrapper
        : canvas;
      placeDisclosure(anchor, ownerId(canvas), renderTable(spec, lang()), text);
    },
  };
}

/**
 * A values table for a D3 chart, after its container, from the rows it draws
 * (AC4.2.1). Pass a function for a very large table: it is built when the
 * reader opens "Show the values".
 */
export function d3ValuesTable(
  host: Element,
  spec: TableSpec | (() => TableSpec),
  text: Translate = (key, values) => t(key, values),
  lang = pageLanguage(),
): void {
  const table = typeof spec === 'function' ? () => renderTable(spec(), lang) : renderTable(spec, lang);
  placeDisclosure(host, ownerId(host), table, text);
}

function pageLanguage(): string {
  return typeof document === 'undefined' ? 'en' : currentLanguage();
}

/** The plugin the dashboards register, with the page's texts. */
export const valuesTablePlugin = createValuesTablePlugin((key, values) => t(key, values), pageLanguage);
