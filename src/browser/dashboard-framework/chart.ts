/**
 * @module DashboardFramework/Chart
 * @description Accessible charts for the dashboards (U5, US4.2). Every series
 * gets its own dash pattern and point style, bars carry value labels and line
 * ends carry the series name and value, so series are told apart without
 * colour (AC4.2.2). {@link chartTable} turns any Chart.js configuration into a
 * table of every value, which the framework shows under the main chart and the
 * chart factory under every secondary chart (AC4.2.1).
 *
 * US-0106 U1 adds {@link renderValueBars}: a bar chart drawn as text and
 * boxes, with the exact value beside every bar, an optional comparison bar
 * and, on a drill-down view, a button per bar. US-0106 U4: a free bar chart
 * gets them too when its spec sets `valuesBesideBars`. US-0106 U5: a short
 * detail beside each value when the spec gives `details`.
 *
 * Chart.js is reached through `globalThis.Chart`, which
 * `shared/register-globals.ts` sets before a dashboard loads.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { getActiveThemeColors, getChartPalette } from '../shared/theme.js';
import { el } from './dom.js';
import { formatValue } from './model.js';
import type {
  ChartSpec,
  ComparisonSeries,
  DrillBar,
  TableCell,
  TableSpec,
  ValueUnit,
  ViewContext,
  ViewResult,
} from './types.js';

/** A data point as Chart.js accepts it: a number, a gap, or a point object. */
export type DataPoint = number | null | undefined | { readonly x?: number | string; readonly y?: number | null; readonly r?: number };

/** One Chart.js dataset, with the style fields the framework sets. */
export interface DatasetLike {
  label?: string;
  data: readonly DataPoint[];
  borderDash?: number[];
  pointStyle?: string;
  borderWidth?: number;
  borderColor?: string;
  backgroundColor?: unknown;
  [key: string]: unknown;
}

/** The parts of a Chart.js plugin the framework uses. */
export interface ChartPlugin {
  readonly id: string;
  afterDatasetsDraw(chart: LabelledChart): void;
}

/** The parts of a Chart.js configuration the framework reads and writes. */
export interface ChartConfigLike {
  type: string;
  data: { labels?: readonly (string | number)[]; datasets: DatasetLike[] };
  options?: { indexAxis?: 'x' | 'y'; [key: string]: unknown };
  plugins?: ChartPlugin[];
}

/** The parts of a drawn Chart.js chart the value labels read. */
export interface LabelledChart {
  readonly ctx: CanvasRenderingContext2D;
  readonly data: { readonly datasets: readonly { readonly label?: string; readonly data: readonly unknown[] }[] };
  readonly options: { readonly indexAxis?: string };
  readonly config: { readonly type?: string };
  getDatasetMeta(index: number): { readonly hidden?: boolean | null; readonly data: readonly { readonly x: number; readonly y: number }[] };
}

/** A drawn chart the framework can remove again. */
export interface DrawnChart {
  destroy(): void;
}

/** How a series looks apart from its colour. */
export interface SeriesStyle {
  readonly borderDash: number[];
  readonly pointStyle: string;
}

const DASHES: readonly number[][] = [[], [8, 4], [2, 3], [12, 4, 2, 4], [4, 4], [16, 6]];
const POINTS: readonly string[] = ['circle', 'rect', 'triangle', 'rectRot', 'crossRot', 'star'];
const LABEL_GAP = 6;
const MISSING = '—';

/** The dash pattern and point style of the series at `index`; six of each, then repeating. */
export function seriesStyle(index: number): SeriesStyle {
  const i = index % DASHES.length;
  return { borderDash: [...DASHES[i]!], pointStyle: POINTS[i]! };
}

/** The configuration with a dash pattern and point style on every series that has none. */
export function applyPatterns<C extends ChartConfigLike>(config: C): C {
  const isBar = config.type === 'bar';
  const datasets = config.data.datasets.map((dataset, i) => {
    const style = seriesStyle(i);
    return {
      ...dataset,
      borderDash: dataset.borderDash ?? style.borderDash,
      pointStyle: dataset.pointStyle ?? style.pointStyle,
      ...(isBar ? { borderWidth: dataset.borderWidth ?? 2 } : {}),
    };
  });
  return { ...config, data: { ...config.data, datasets } };
}

function numericValue(point: DataPoint): number | null {
  if (typeof point === 'number') return Number.isFinite(point) ? point : null;
  if (point && typeof point === 'object' && typeof point.y === 'number') return point.y;
  return null;
}

/** Bar values beside their bars and line ends labelled with the series name and value. */
export function valueLabelsPlugin(format: (value: number) => string): ChartPlugin {
  const drawBars = (chart: LabelledChart, index: number, horizontal: boolean): void => {
    const points = chart.getDatasetMeta(index).data;
    chart.data.datasets[index]!.data.forEach((raw, j) => {
      const value = numericValue(raw as DataPoint);
      const point = points[j];
      if (value === null || !point) return;
      chart.ctx.textAlign = horizontal ? 'left' : 'center';
      chart.ctx.textBaseline = horizontal ? 'middle' : 'bottom';
      chart.ctx.fillText(format(value), horizontal ? point.x + LABEL_GAP : point.x, horizontal ? point.y : point.y - LABEL_GAP);
    });
  };
  const drawLineEnd = (chart: LabelledChart, index: number): void => {
    const dataset = chart.data.datasets[index]!;
    const values = dataset.data.map((raw) => numericValue(raw as DataPoint));
    const last = values.findLastIndex((v) => v !== null);
    const point = chart.getDatasetMeta(index).data[last];
    if (last < 0 || !point) return;
    chart.ctx.textAlign = 'left';
    chart.ctx.textBaseline = 'middle';
    chart.ctx.fillText(`${dataset.label ?? ''}: ${format(values[last]!)}`, point.x + LABEL_GAP, point.y);
  };
  return {
    id: 'rmValueLabels',
    afterDatasetsDraw(chart: LabelledChart): void {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = getActiveThemeColors().bodyText;
      const horizontal = chart.options.indexAxis === 'y';
      chart.data.datasets.forEach((_dataset, i) => {
        if (chart.getDatasetMeta(i).hidden) return;
        if (chart.config.type === 'line') drawLineEnd(chart, i);
        else drawBars(chart, i, horizontal);
      });
      ctx.restore();
    },
  };
}

/** Diagonal hatching over the colour, for bar series after the first; plain colour where canvas is missing. */
function hatched(colour: string): string | CanvasPattern {
  const tile = typeof document === 'undefined' ? null : document.createElement('canvas');
  const ctx = tile?.getContext?.('2d');
  if (!tile || !ctx) return colour;
  tile.width = 8;
  tile.height = 8;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 8, 8);
  ctx.strokeStyle = getActiveThemeColors().bodyText;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(8, 0);
  ctx.stroke();
  return ctx.createPattern(tile, 'repeat') ?? colour;
}

/** Settings for {@link toChartConfig}. */
export interface ChartOptions {
  readonly lang: string;
  /** Series colours; defaults to the active theme's palette. Patterns carry the meaning, not colour. */
  readonly colours?: readonly string[];
  /** Writes a value for labels, axis ticks and tooltips. */
  readonly format?: (value: number) => string;
}

/** The Chart.js configuration of a view's main chart. */
export function toChartConfig(spec: ChartSpec, options: ChartOptions): ChartConfigLike {
  const colours = options.colours && options.colours.length > 0 ? options.colours : getChartPalette();
  const format = options.format ?? ((value: number) => new Intl.NumberFormat(options.lang).format(value));
  const isBar = spec.type === 'bar';
  const datasets: DatasetLike[] = spec.series.map((series, i) => {
    const colour = colours[i % colours.length]!;
    return {
      label: series.label,
      data: [...series.data],
      borderColor: colour,
      backgroundColor: isBar && i > 0 ? hatched(colour) : colour,
      fill: false,
      spanGaps: false,
    };
  });
  const theme = getActiveThemeColors();
  const valueAxis = spec.horizontal ? 'x' : 'y';
  return applyPatterns({
    type: spec.type,
    data: { labels: [...spec.labels], datasets },
    options: {
      indexAxis: spec.horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      layout: { padding: { right: spec.type === 'line' || spec.horizontal ? 72 : 8, top: 20 } },
      plugins: {
        legend: { display: spec.series.length > 1, labels: { usePointStyle: true, color: theme.bodyText } },
        tooltip: { callbacks: { label: (item: { dataset: { label?: string }; parsed: Record<string, number> }) =>
          `${item.dataset.label ?? ''}: ${format(item.parsed[valueAxis] ?? 0)}` } },
      },
      scales: {
        [valueAxis]: { beginAtZero: true, ticks: { color: theme.tickColor, callback: (v: number | string) => format(Number(v)) } },
        [spec.horizontal ? 'y' : 'x']: { ticks: { color: theme.tickColor, autoSkip: false } },
      },
    },
    plugins: [valueLabelsPlugin(format)],
  });
}

/** Settings for {@link chartTable}. */
export interface ChartTableOptions {
  readonly caption: string;
  /** Heading of the first column (the chart's labels). */
  readonly labelHeading: string;
  readonly unit?: ValueUnit;
  /** Heading of a series that has no label; numbered when not given. */
  readonly seriesFallback?: string;
}

function rowLabel(config: ChartConfigLike, row: number): string {
  const label = config.data.labels?.[row];
  if (label !== undefined) return String(label);
  const point = config.data.datasets[0]?.data[row];
  if (point && typeof point === 'object' && point.x !== undefined) return String(point.x);
  return String(row + 1);
}

/** Every value of a chart as a table: one row per label, one column per series (AC4.2.1). */
export function chartTable(config: ChartConfigLike, options: ChartTableOptions): TableSpec {
  const datasets = config.data.datasets;
  const length = Math.max(config.data.labels?.length ?? 0, ...datasets.map((d) => d.data.length));
  const columns = [
    options.labelHeading,
    ...datasets.map((d, i) => d.label ?? (options.seriesFallback ?? `${i + 1}`)),
  ];
  const rows: TableCell[][] = Array.from({ length }, (_unused, row) => [
    rowLabel(config, row),
    ...datasets.map((d): TableCell => numericValue(d.data[row]) ?? MISSING),
  ]);
  return { caption: options.caption, columns, rows, unit: options.unit };
}

/** The table of every value of a view's chart. */
export function specTable(spec: ChartSpec, caption: string): TableSpec {
  return chartTable(
    { type: spec.type, data: { labels: spec.labels, datasets: spec.series.map((s) => ({ label: s.label, data: s.data })) } },
    { caption, labelHeading: spec.labelHeading, unit: spec.unit },
  );
}

/**
 * Whether a view's main chart is drawn as value bars: a bar chart with a
 * comparison or a drill-down, or one that asks for its values beside the
 * bars (US-0106 U4, a free bar chart).
 */
export function usesValueBars(result: Pick<ViewResult, 'chart' | 'comparison' | 'drill'>): boolean {
  if (result.chart.type !== 'bar') return false;
  return result.chart.valuesBesideBars === true || result.comparison !== undefined || result.drill !== undefined;
}

/** What {@link renderValueBars} needs besides the chart. */
export interface ValueBarsOptions {
  readonly context: ViewContext;
  readonly comparison?: ComparisonSeries;
  /** When given, every bar is a button that opens the drill-down panel `panelId`. */
  readonly drill?: { readonly what: string; readonly panelId: string };
}

/** One drawn bar row: its button (on a drill-down view) and the bar it stands for. */
export interface ValueBarRow {
  readonly button: HTMLButtonElement | null;
  readonly bar: DrillBar;
}

/** The value bars of a chart. */
export interface ValueBars {
  readonly element: HTMLElement;
  readonly rows: readonly ValueBarRow[];
}

/** A bar's length as a share of the longest value, for the `--rm-bar-size` custom property. */
function barSize(value: number | null, longest: number): string {
  if (value === null || longest <= 0) return '0%';
  return `${Math.max(0, Math.round((value / longest) * 1000) / 10)}%`;
}

/** The key naming the main series and the comparison series, each with its swatch. */
function valueBarsKey(main: string, comparison: string): HTMLElement {
  const key = el('ul', { class: 'rm-value-bars-key' });
  for (const [label, swatch] of [[main, 'rm-swatch-main'], [comparison, 'rm-swatch-compare']] as const) {
    const item = el('li');
    item.append(el('span', { class: `rm-swatch ${swatch}`, 'aria-hidden': 'true' }), label);
    key.append(item);
  }
  return key;
}

/**
 * The main bar chart as bars of text and boxes (US-0106 U1, FR1.5, FR1.7):
 * the exact value printed beside every bar, an optional thin comparison bar
 * under each one with its value in words, and, on a drill-down view, every
 * row a button with `aria-pressed` and `aria-controls`, named by its visible
 * text and described by the pick hint. Bar lengths are set
 * through the `--rm-bar-size` custom property (CSSOM, no style markup); the
 * value is always text, so nothing is told by length alone.
 */
export function renderValueBars(spec: ChartSpec, options: ValueBarsOptions): ValueBars {
  const { context, comparison, drill } = options;
  const main = spec.series[0] ?? { label: '', data: [] };
  const known = [...main.data, ...(comparison?.data ?? [])].filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const longest = Math.max(0, ...known);
  const format = (value: number | null): string =>
    (value === null ? context.text('dashboardFramework.na.value') : formatValue(value, spec.unit, context.lang));
  const element = el('div', { class: 'rm-value-bars-area' });
  const hintId = drill ? `${drill.panelId}-hint` : '';
  if (drill) {
    element.append(el('p', { id: hintId, class: 'rm-value-bars-hint' }, context.text('dashboardFramework.drill.pick', { what: drill.what })));
  }
  if (comparison) element.append(valueBarsKey(main.label, comparison.label));
  const list = el('ul', {
    class: `rm-value-bars${spec.horizontal ? '' : ' rm-value-bars--columns'}`,
    'data-testid': 'dashboard-value-bars',
  });
  const rows = spec.labels.map((label, index): ValueBarRow => {
    const value = main.data[index] ?? null;
    const earlier = comparison?.data[index] ?? null;
    const words = earlier === null ? null : context.text('dashboardFramework.comparison.value', { series: comparison!.label, value: format(earlier) });
    const row = drill
      ? el('button', {
        type: 'button',
        class: 'rm-value-bar-row',
        'aria-pressed': 'false',
        'aria-controls': drill.panelId,
        'data-testid': 'dashboard-bar',
        // Named by its visible label, value and comparison, so the name
        // matches what is on screen (WCAG 2.5.3); the pick hint says what it does.
        'aria-describedby': hintId,
      })
      : el('div', { class: 'rm-value-bar-row' });
    const track = el('span', { class: 'rm-value-bar-track', 'aria-hidden': 'true' });
    const bar = el('span', { class: 'rm-value-bar' });
    bar.style.setProperty('--rm-bar-size', barSize(value, longest));
    track.append(bar);
    const values = el('span', { class: 'rm-value-bar-values' });
    values.append(el('span', { class: 'rm-value-bar-value' }, format(value)));
    const detail = spec.details?.[index];
    if (detail) values.append(el('span', { class: 'rm-value-bar-detail' }, detail));
    if (words !== null) {
      const thin = el('span', { class: 'rm-value-bar-compare' });
      thin.style.setProperty('--rm-bar-size', barSize(earlier, longest));
      track.append(thin);
      values.append(el('span', { class: 'rm-value-bar-compare-value' }, words));
    }
    row.append(el('span', { class: 'rm-value-bar-label' }, label), track, values);
    const item = el('li', { class: 'rm-value-bar-item' });
    item.append(row);
    list.append(item);
    return { button: row instanceof HTMLButtonElement ? row : null, bar: { index, label } };
  });
  element.append(list);
  return { element, rows };
}

interface ChartConstructor {
  new (canvas: HTMLCanvasElement, config: ChartConfigLike): DrawnChart;
}

/** Draw a chart with the global Chart.js; throws when Chart.js is not loaded. */
export function drawChart(canvas: HTMLCanvasElement, config: ChartConfigLike): DrawnChart {
  const Ctor = (globalThis as { Chart?: ChartConstructor }).Chart;
  if (!Ctor) throw new Error('Chart.js not loaded');
  return new Ctor(canvas, config);
}
