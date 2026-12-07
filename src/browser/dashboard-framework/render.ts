/**
 * @module DashboardFramework/Render
 * @description The dashboard section (DashboardFramework, U5). It fills a
 * `<section class="rm-dashboard">` in a fixed order (AC4.1.1): the finding as
 * the `h1`, or as the section's static `h2[data-rm-part="heading"]` when the
 * page names the dashboard in its own `h1` (Direction A, US-0405 U5), the
 * period control, the key figures with their change, the main
 * chart with "What this shows" beside it, a table of every value (AC4.2.1)
 * and the free CSV download (AC4.3.1). Changing the period redraws the
 * heading, figures, chart and table together and writes `?period=` (AC4.1.2).
 * A period with no data shows the descriptive title and says so (AC4.4.1); a
 * load failure draws no chart and offers Try again (AC4.4.2). The loader never
 * throws into the page.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { chartTable, drawChart, toChartConfig, type DrawnChart } from './chart.js';
import { downloadPath, loadTables } from './load.js';
import { formatChange, formatValue, headingFor, resolvePeriod, viewTextKey, type ResolvedFigure } from './model.js';
import { choosePeriod, readPeriodParam, withPeriodParam } from './periods.js';
import type {
  CsvSource,
  DashboardView,
  LoadResult,
  PeriodOption,
  TableCell,
  TableSpec,
  Translate,
  ValueUnit,
  ViewContext,
  ViewResult,
} from './types.js';

/** What the page passes to {@link renderDashboard}. */
export interface RenderOptions {
  readonly text: Translate;
  /** Interface language, for numbers. */
  readonly lang: string;
  /** Loads the view's CSVs; defaults to {@link loadTables}. */
  readonly load?: (sources: Readonly<Record<string, CsvSource>>) => Promise<LoadResult>;
  /** Where `?period=` is read from; defaults to `window.location`. */
  readonly location?: { readonly href: string; readonly search: string };
  /** Where `?period=` is written; defaults to `window.history`. */
  readonly history?: { replaceState(data: unknown, unused: string, url: string): void };
  /** Called once the data has loaded, so a page can draw its other charts. */
  readonly onLoaded?: () => void;
  /** Series colours for the main chart; defaults to the theme palette. */
  readonly colours?: readonly string[];
  /**
   * Settles when Chart.js is ready (Step 17b). Until then the finding,
   * figures and table are shown and the chart waits; when it rejects, the
   * chart is left out and the table keeps every value. Without it the chart
   * is drawn at once.
   */
  readonly chartReady?: Promise<unknown>;
}

/** The rendered dashboard. */
export interface DashboardHandle {
  /** Whether the data loaded. */
  readonly ok: boolean;
  /** The period shown, when there is one. */
  readonly periodId: string | undefined;
  /** Show another period. */
  setPeriod(id: string): void;
  /** Remove the chart. */
  destroy(): void;
}

let instance = 0;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Readonly<Record<string, string>> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function cellNode(cell: TableCell, unit: ValueUnit | null | undefined, lang: string): Node {
  if (typeof cell === 'number') return document.createTextNode(unit ? formatValue(cell, unit, lang) : String(cell));
  if (typeof cell === 'string') return document.createTextNode(cell);
  return el('a', { href: cell.href }, cell.text);
}

/** A table of every value, inside a box that scrolls on its own (AC4.2.1, AC1.7.2). */
export function renderTable(spec: TableSpec, lang: string): HTMLElement {
  const box = el('div', { class: 'rm-table-scroll', tabindex: '0', role: 'region', 'aria-label': spec.caption });
  const table = el('table', { class: 'rm-dashboard-table' });
  table.append(el('caption', {}, spec.caption));
  const headRow = el('tr');
  for (const column of spec.columns) headRow.append(el('th', { scope: 'col' }, column));
  const head = el('thead');
  head.append(headRow);
  table.append(head);
  const body = el('tbody');
  for (const row of spec.rows) {
    const tr = el('tr');
    row.forEach((cell, i) => {
      const node = i === 0 ? el('th', { scope: 'row' }) : el('td');
      node.append(cellNode(cell, spec.columnUnits?.[i] ?? (i === 0 ? null : spec.unit), lang));
      tr.append(node);
    });
    body.append(tr);
  }
  table.append(body);
  box.append(table);
  return box;
}

function renderFigures(figures: readonly ResolvedFigure[], context: ViewContext): HTMLElement {
  const list = el('dl', { class: 'rm-dashboard-figures', 'data-rm-part': 'figures' });
  for (const figure of figures) {
    const item = el('div', { class: 'rm-dashboard-figure', 'data-testid': `dashboard-figure-${figure.key}` });
    item.append(
      el('dt', {}, figure.label),
      el('dd', { class: 'rm-dashboard-figure-value' }, formatValue(figure.value, figure.unit, context.lang)),
      el('dd', { class: 'rm-dashboard-figure-change' },
        formatChange(figure.value, figure.previous, figure.unit, context.text, context.lang)),
    );
    list.append(item);
  }
  return list;
}

/**
 * The section's heading: the page's own static `h1` or `h2` when it has one
 * (Step 17b; an `h2` under the page's name on Direction A pages, US-0405 U5),
 * otherwise a new `h1`. The static heading paints with the page, before any
 * data, and the finding is later written into that same element, so the
 * browser never sees a second, later heading as the largest paint (NFR2).
 * Its `data-i18n` key is dropped, so the page translator cannot write the
 * title back over the finding; the framework translates its texts itself.
 */
function adoptHeading(container: HTMLElement, fallbackId: string, title: string): HTMLElement {
  const existing = container.querySelector<HTMLElement>(':scope > h1, :scope > h2[data-rm-part="heading"]');
  const heading = existing ?? el('h1', { id: fallbackId }, title);
  if (!heading.id) heading.id = fallbackId;
  heading.setAttribute('data-rm-part', 'heading');
  heading.setAttribute('data-testid', 'dashboard-finding');
  heading.removeAttribute('data-i18n');
  return heading;
}

/**
 * The page's static lead sentence (`p[data-rm-part="lead"]`) that follows the
 * heading, or `null` when the page has none. It paints with the page and
 * keeps its `data-i18n` key, so the page translator translates it.
 */
function findLead(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(':scope > p[data-rm-part="lead"]');
}

/**
 * Make `heading` the section's first element, then the static `lead` when
 * there is one, and `nodes` the rest, without taking the heading or the lead
 * out of the page when they are already there.
 */
function replaceAfterHeading(
  container: HTMLElement,
  heading: HTMLElement,
  lead: HTMLElement | null,
  nodes: readonly Node[],
): void {
  if (heading.parentNode !== container) container.prepend(heading);
  while (heading.previousSibling) heading.previousSibling.remove();
  const last = lead && lead.parentNode === container ? lead : heading;
  if (last === lead) {
    while (heading.nextSibling && heading.nextSibling !== lead) heading.nextSibling.remove();
  }
  while (last.nextSibling) last.nextSibling.remove();
  container.append(...nodes);
}

/** Draw the dashboard of `view` into `container`. */
export async function renderDashboard<D>(
  view: DashboardView<D>,
  container: HTMLElement,
  options: RenderOptions,
): Promise<DashboardHandle> {
  const { text, lang } = options;
  const context: ViewContext = { text, lang };
  const load = options.load ?? ((sources) => loadTables(sources));
  const location = options.location ?? window.location;
  const history = options.history ?? window.history;
  const title = text(viewTextKey(view.id, 'title'));
  const id = `rm-dashboard-${++instance}`;
  const download = downloadPath(view.sources);

  let chart: DrawnChart | null = null;
  let ok = false;
  let data: D | undefined;
  let periods: readonly PeriodOption[] = [];
  let periodId: string | undefined;
  let loaded = false;

  container.classList.add('rm-dashboard');
  const heading = adoptHeading(container, `${id}-heading`, title);
  container.setAttribute('aria-labelledby', heading.id);
  const lead = findLead(container);
  /** Show `nodes` under the heading and the static lead, which stay where they are. */
  const showUnderHeading = (...nodes: Node[]): void => replaceAfterHeading(container, heading, lead, nodes);
  const status = el('p', { class: 'rm-dashboard-status', 'data-rm-part': 'status', 'aria-live': 'polite', role: 'status' });
  const body = el('div', { class: 'rm-dashboard-body' });

  // Step 17b: until Chart.js is ready, the chart of the period shown waits
  // for it. Each new draw (or clear) makes an earlier waiting draw stale.
  let chartLibrary: Promise<unknown> | null = options.chartReady ?? null;
  let drawToken = 0;

  const clearChart = (): void => {
    drawToken++;
    chart?.destroy();
    chart = null;
  };

  const downloadLink = (): HTMLElement => {
    const p = el('p', { class: 'rm-dashboard-download', 'data-rm-part': 'download' });
    p.append(el('a', { href: download, download: fileName(download), 'data-testid': 'dashboard-download' },
      text('dashboardFramework.download')));
    return p;
  };

  const periodControl = (): HTMLElement => {
    const box = el('div', { class: 'rm-dashboard-period', 'data-rm-part': 'period' });
    const labelText = text('dashboardFramework.period.label');
    if (periods.length > 1) {
      const select = el('select', { id: `${id}-period`, 'data-testid': 'dashboard-period-select' });
      for (const option of periods) select.append(el('option', { value: option.id }, option.label));
      select.value = periodId ?? '';
      select.addEventListener('change', () => {
        setPeriod(select.value);
        history.replaceState(null, '', withPeriodParam(location.href, select.value));
      });
      box.append(el('label', { for: select.id }, labelText), select);
    } else {
      const label = el('span', { class: 'rm-dashboard-period-label', id: `${id}-period-label` }, labelText);
      const value = el('span', { 'data-testid': 'dashboard-period-value', 'aria-describedby': label.id },
        periods[0]?.label ?? '');
      box.append(label, value);
    }
    return box;
  };

  const drawMain = (figure: HTMLElement, canvas: HTMLCanvasElement, result: ViewResult): void => {
    try {
      chart = drawChart(canvas, toChartConfig(result.chart, {
        lang,
        colours: options.colours,
        format: (value) => formatValue(value, result.chart.unit, lang),
      }));
    } catch (error) {
      // Without Chart.js the table still holds every value; never leave an empty chart.
      console.warn('Dashboard chart not drawn:', error);
      figure.remove();
    }
  };

  /** Draw the main chart now, or once Chart.js is ready if the period is still shown then. */
  const drawWhenReady = (figure: HTMLElement, canvas: HTMLCanvasElement, result: ViewResult): void => {
    const token = ++drawToken;
    const waiting = chartLibrary;
    if (!waiting) {
      drawMain(figure, canvas, result);
      return;
    }
    void waiting
      .catch((error: unknown) => console.warn('Chart.js could not be loaded:', error))
      .then(() => {
        // Settled either way: later periods draw at once (or fail at once, keeping the table).
        if (chartLibrary === waiting) chartLibrary = null;
        if (token === drawToken && canvas.isConnected) drawMain(figure, canvas, result);
      });
  };

  const showPeriod = (): void => {
    clearChart();
    body.replaceChildren();
    status.textContent = '';
    const resolved = periodId === undefined || data === undefined
      ? { empty: true as const }
      : resolvePeriod(view, data, periodId, context);
    heading.textContent = headingFor(resolved, title);
    if (resolved.empty) {
      status.textContent = text('dashboardFramework.noData');
      body.append(downloadLink());
      return;
    }
    const { result, figures } = resolved;
    const main = el('div', { class: 'rm-dashboard-main' });
    const figure = el('figure', { class: 'rm-dashboard-chart', 'data-rm-part': 'chart' });
    const frame = el('div', { class: 'rm-dashboard-canvas' });
    const canvas = el('canvas', { role: 'img', 'aria-label': heading.textContent ?? title });
    frame.append(canvas);
    figure.append(frame);
    const aside = el('aside', { class: 'rm-dashboard-explainer', 'data-rm-part': 'explainer' });
    aside.append(el('h2', {}, text('dashboardFramework.explainerHeading')), el('p', {}, result.explainer));
    if (view.fullSource) {
      // The download below is the summary the view reads; this is every row it was built from.
      const full = el('p', { class: 'rm-dashboard-full-data' });
      full.append(el('a', {
        href: view.fullSource.path,
        download: fileName(view.fullSource.path),
        'data-testid': 'dashboard-full-data',
      }, text('dashboardFramework.fullData')));
      aside.append(full);
    }
    main.append(figure, aside);
    const table = renderTable(result.table ?? chartTable(
      { type: result.chart.type, data: { labels: result.chart.labels, datasets: result.chart.series.map((s) => ({ ...s })) } },
      { caption: title, labelHeading: result.chart.labelHeading, unit: result.chart.unit },
    ), lang);
    table.setAttribute('data-rm-part', 'table');
    body.append(renderFigures(figures, context), main, table);
    if (result.extra) {
      const extra = el('div', { class: 'rm-dashboard-extra', 'data-rm-part': 'extra' });
      body.append(extra);
      result.extra(extra);
    }
    body.append(downloadLink());
    drawWhenReady(figure, canvas, result);
  };

  function setPeriod(next: string): void {
    if (!loaded) return;
    periodId = periods.some((p) => p.id === next) ? next : periodId;
    showPeriod();
  }

  const showFailure = (): void => {
    clearChart();
    heading.textContent = title;
    status.textContent = text('dashboardFramework.loadError');
    const retry = el('button', { type: 'button', class: 'rm-button', 'data-testid': 'dashboard-retry' },
      text('dashboardFramework.retry'));
    retry.addEventListener('click', () => {
      retry.disabled = true;
      void start();
    });
    showUnderHeading(status, retry);
  };

  async function start(): Promise<void> {
    container.setAttribute('aria-busy', 'true');
    status.textContent = text('dashboardFramework.loading');
    showUnderHeading(status);
    const outcome = await load(view.sources);
    container.removeAttribute('aria-busy');
    if (!outcome.ok) {
      ok = false;
      showFailure();
      return;
    }
    try {
      data = view.prepare ? view.prepare(outcome.tables) : (outcome.tables as unknown as D);
      periods = view.periods(data, context);
    } catch (error) {
      console.warn(`Dashboard data for ${view.id} could not be read:`, error);
      ok = false;
      showFailure();
      return;
    }
    periodId = choosePeriod(periods, readPeriodParam(location.search), view.defaultPeriod?.(periods));
    ok = true;
    loaded = true;
    showUnderHeading(periodControl(), status, body);
    showPeriod();
    options.onLoaded?.();
  }

  await start();

  return {
    get ok() {
      return ok;
    },
    get periodId() {
      return periodId;
    },
    setPeriod,
    destroy: clearChart,
  };
}
