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
 * US-0106 U1 adds the board's parts, each only when the view gives it: on a
 * view with a summary, the "In short" box and the key figures with Copy, the
 * "Data as of" line and the citation, after the description and before the
 * period control (FR1.2, FR1.3); the main chart as value bars with an optional
 * comparison bar and, on a drill-down view, bar buttons and the drill-down
 * panel under the chart (FR1.5, FR1.7); the data date under the chart, kept in
 * place in the loading, failed and no-data states (FR1.4, FR1.6). The parts
 * live in `parts.ts`, `copy.ts`, `drill.ts` and `chart.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { chartTable, drawChart, renderValueBars, toChartConfig, usesValueBars, type DrawnChart } from './chart.js';
import { dataDateFor, formatDataDate, loadDataDates, type DataDates } from './data-dates.js';
import { adoptHeading, el, fileName, findLead, replaceAfterHeading } from './dom.js';
import { createDrillPanel } from './drill.js';
import { downloadPath, loadTables } from './load.js';
import { formatValue, headingFor, resolvePeriod, viewTextKey } from './model.js';
import {
  dashboardUrl,
  failedBox,
  loadingBars,
  renderExplainer,
  renderFigures,
  renderKeyFigures,
  renderSummary,
  type KeyFiguresBlock,
} from './parts.js';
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
  /** Loads the dates file (US-0106 U1); defaults to the page's one shared load of `data-dates.json`. */
  readonly loadDates?: () => Promise<DataDates | null>;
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
  const url = dashboardUrl(view.slug ?? view.id);

  let chart: DrawnChart | null = null;
  let ok = false;
  let data: D | undefined;
  let periods: readonly PeriodOption[] = [];
  let periodId: string | undefined;
  let loaded = false;
  let dataDate: string | null = null;
  let keyFigures: KeyFiguresBlock | null = null;

  container.classList.add('rm-dashboard');
  const heading = adoptHeading(container, `${id}-heading`, title);
  container.setAttribute('aria-labelledby', heading.id);
  const lead = findLead(container);
  /** Show `nodes` under the heading and the static lead, which stay where they are. */
  const showUnderHeading = (...nodes: Node[]): void => replaceAfterHeading(container, heading, lead, nodes);
  const status = el('p', { class: 'rm-dashboard-status', 'data-rm-part': 'status', 'aria-live': 'polite', role: 'status' });
  // US-0106: the summary and key figures of a subscriber view, before the period control.
  const top = el('div', { class: 'rm-dashboard-top' });
  const body = el('div', { class: 'rm-dashboard-body' });
  // The data date under the chart (FR1.4); it stays in place in every state (FR1.6).
  const dateLine = el('p', { class: 'rm-dashboard-date', 'data-rm-part': 'data-date' });
  dateLine.hidden = true;

  const showDate = (): void => {
    dateLine.hidden = dataDate === null;
    dateLine.textContent = dataDate === null ? '' : text('dashboardFramework.asOf.chart', { date: formatDataDate(dataDate, lang) });
    keyFigures?.setDate(dataDate);
  };
  void (options.loadDates ?? (() => loadDataDates()))().then((dates) => {
    dataDate = dataDateFor(dates, download);
    showDate();
  }, (error: unknown) => console.warn('Dashboard data dates not read:', error));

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
    const labelText = text(view.periodLabel ?? 'dashboardFramework.period.label');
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

  const drawMain = (frame: HTMLElement, canvas: HTMLCanvasElement, result: ViewResult): void => {
    try {
      chart = drawChart(canvas, toChartConfig(result.chart, {
        lang,
        colours: options.colours,
        format: (value) => formatValue(value, result.chart.unit, lang),
      }));
    } catch (error) {
      // Without Chart.js the table still holds every value; never leave an empty chart.
      console.warn('Dashboard chart not drawn:', error);
      frame.remove();
    }
  };

  /** Draw the main chart now, or once Chart.js is ready if the period is still shown then. */
  const drawWhenReady = (frame: HTMLElement, canvas: HTMLCanvasElement, result: ViewResult): void => {
    const token = ++drawToken;
    const waiting = chartLibrary;
    if (!waiting) {
      drawMain(frame, canvas, result);
      return;
    }
    void waiting
      .catch((error: unknown) => console.warn('Chart.js could not be loaded:', error))
      .then(() => {
        // Settled either way: later periods draw at once (or fail at once, keeping the table).
        if (chartLibrary === waiting) chartLibrary = null;
        if (token === drawToken && canvas.isConnected) drawMain(frame, canvas, result);
      });
  };

  /** The main chart with its data date, and the drill-down panel to put under it, if any. */
  const mainChart = (result: ViewResult): { figure: HTMLElement; panel: HTMLElement | null } => {
    const figure = el('figure', { class: 'rm-dashboard-chart', 'data-rm-part': 'chart' });
    let panel: HTMLElement | null = null;
    if (usesValueBars(result)) {
      const drill = result.drill ? createDrillPanel(result.drill, context, `${id}-drill`) : null;
      const bars = renderValueBars(result.chart, {
        context,
        comparison: result.comparison,
        drill: drill && result.drill ? { what: result.drill.what, panelId: drill.element.id } : undefined,
      });
      for (const row of bars.rows) row.button?.addEventListener('click', () => drill?.toggle(row.button!, row.bar));
      figure.append(bars.element);
      panel = drill?.element ?? null;
    } else {
      const frame = el('div', { class: 'rm-dashboard-canvas' });
      const canvas = el('canvas', { role: 'img', 'aria-label': heading.textContent ?? title });
      frame.append(canvas);
      figure.append(frame);
      drawWhenReady(frame, canvas, result);
    }
    figure.append(dateLine);
    return { figure, panel };
  };

  const showPeriod = (): void => {
    clearChart();
    body.replaceChildren();
    top.replaceChildren();
    keyFigures = null;
    status.textContent = '';
    const resolved = periodId === undefined || data === undefined
      ? { empty: true as const }
      : resolvePeriod(view, data, periodId, context);
    heading.textContent = headingFor(resolved, title);
    if (resolved.empty) {
      top.hidden = true;
      status.textContent = text('dashboardFramework.noData');
      body.append(dateLine, downloadLink());
      return;
    }
    const { result, figures } = resolved;
    if (result.summary) {
      keyFigures = renderKeyFigures(figures, { context, id: `${id}-figures`, name: title, url, date: () => dataDate });
      top.append(renderSummary(result.summary, context, `${id}-summary`), keyFigures.element);
    }
    top.hidden = top.childElementCount === 0;
    const main = el('div', { class: 'rm-dashboard-main' });
    const { figure, panel } = mainChart(result);
    main.append(figure, renderExplainer(result.explainer, view.fullSource, context));
    const table = renderTable(result.table ?? chartTable(
      { type: result.chart.type, data: { labels: result.chart.labels, datasets: result.chart.series.map((s) => ({ ...s })) } },
      { caption: title, labelHeading: result.chart.labelHeading, unit: result.chart.unit },
    ), lang);
    table.setAttribute('data-rm-part', 'table');
    const plainFigures = result.summary ? null : renderFigures(figures, context);
    if (plainFigures) body.append(plainFigures);
    body.append(main);
    if (panel) body.append(panel);
    body.append(table);
    if (result.extra) {
      const extra = el('div', { class: 'rm-dashboard-extra', 'data-rm-part': 'extra' });
      body.append(extra);
      result.extra(extra);
    }
    body.append(downloadLink());
    showDate();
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
    showUnderHeading(status, failedBox(context, retry), dateLine);
  };

  async function start(): Promise<void> {
    container.setAttribute('aria-busy', 'true');
    status.textContent = text('dashboardFramework.loading');
    showUnderHeading(status, loadingBars(), dateLine);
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
    showUnderHeading(top, periodControl(), status, body);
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
