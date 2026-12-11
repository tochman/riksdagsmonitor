/**
 * @file tests/dashboard-framework/render-parts.test.ts
 * @description The new parts of the dashboard section (US-0106 U1; US1.1,
 * US1.3, US1.4; FR1.2, FR1.3, FR1.4, FR1.6, FR1.7): the "In short" box after
 * the description and before the key figures, only when the view has a
 * summary; key figures with Copy, then the "Data as of" line and the citation
 * with Copy citation; the exact value beside every bar and a thin comparison
 * bar stated in words; the heading and the data date kept in the loading,
 * failed and no-data states; and a free view with none of these parts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadResult } from '../../src/browser/dashboard-framework/types.js';
import { deferred, partsOptions, partsView, PARTS_TABLES } from './parts-fixture.js';

let container: HTMLElement;

const part = (name: string): HTMLElement | null => container.querySelector(`[data-rm-part="${name}"]`);
const follows = (a: Element, b: Element): boolean => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const DATE_LINE = 'dashboardFramework.asOf.chart date=June 18, 2025';

beforeEach(() => {
  vi.stubGlobal('Chart', undefined);
  container = document.createElement('section');
  container.innerHTML = '<h2 id="parties-finding" data-rm-part="heading">Parties</h2>'
    + '<p class="rm-dashboard-lead" data-rm-part="lead">How each party has voted.</p>';
  document.body.append(container);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('the "In short" box', () => {
  it('sits after the description and before the key figures, labelled by its heading', async () => {
    await renderDashboard(partsView(), container, partsOptions());
    const summary = part('summary')!;
    expect(summary.tagName).toBe('SECTION');
    const heading = summary.querySelector('h2')!;
    expect(heading.textContent).toBe('dashboardFramework.inShort');
    expect(summary.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(summary.querySelector('p')?.textContent).toBe('Party A cast the most votes. Party B cast fewer than before.');
    expect(follows(part('lead')!, summary)).toBe(true);
    expect(follows(summary, part('key-figures')!)).toBe(true);
  });

  it('is left out, with no empty box, when the view gives no summary', async () => {
    await renderDashboard(partsView({ summary: undefined }), container, partsOptions());
    expect(part('summary')).toBeNull();
    expect(container.textContent).not.toContain('dashboardFramework.inShort');
  });
});

describe('key figures, data date and citation', () => {
  it('gives each figure a Copy button, then the "Data as of" line, then the citation with Copy citation', async () => {
    await renderDashboard(partsView(), container, partsOptions());
    const block = part('key-figures')!;
    expect(block.querySelector('h2')?.textContent).toBe('dashboardFramework.keyFigures');
    const figures = block.querySelector('[data-rm-part="figures"]')!;
    expect(figures.querySelectorAll('.rm-dashboard-figure')).toHaveLength(1);
    expect(figures.querySelectorAll('button[data-testid="dashboard-figure-copy"]')).toHaveLength(1);
    const date = block.querySelector('[data-rm-part="figures-date"]')!;
    expect(date.textContent).toBe('dashboardFramework.asOf.figures date=June 18, 2025');
    const citation = block.querySelector('[data-rm-part="citation"]')!;
    expect(citation.textContent).toContain('dashboardFramework.cite.line name=dashboardViews.testView.title '
      + 'url=riksdagsmonitor.com/dashboards/parties.html date=June 18, 2025');
    expect(citation.querySelector('button[data-testid="dashboard-citation-copy"]')).not.toBeNull();
    expect(follows(figures, date)).toBe(true);
    expect(follows(date, citation)).toBe(true);
  });
});

describe('the main chart', () => {
  it('prints the exact value beside every bar, as text', async () => {
    await renderDashboard(partsView({ drill: undefined }), container, partsOptions());
    const rows = [...container.querySelectorAll('[data-rm-part="chart"] .rm-value-bar-row')];
    expect(rows.map((row) => row.querySelector('.rm-value-bar-label')?.textContent)).toEqual(['Party A', 'Party B']);
    expect(rows.map((row) => row.querySelector('.rm-value-bar-value')?.textContent)).toEqual(['120', '90']);
  });

  it('draws a comparison series as a thin bar under each bar, with its value in words', async () => {
    await renderDashboard(partsView({ drill: undefined }), container, partsOptions());
    const [first, second] = [...container.querySelectorAll('.rm-value-bar-row')];
    expect(first!.querySelector('.rm-value-bar .rm-value-bar-compare, .rm-value-bar-track .rm-value-bar-compare')).not.toBeNull();
    expect(first!.querySelector('.rm-value-bar-compare-value')?.textContent).toBe('dashboardFramework.comparison.value series=2021 value=90');
    // No earlier value: no thin bar and no words, never a zero.
    expect(second!.querySelector('.rm-value-bar-compare')).toBeNull();
    expect(second!.querySelector('.rm-value-bar-compare-value')).toBeNull();
    expect(part('chart')?.querySelector('.rm-value-bars-key')?.textContent).toContain('2021');
  });

  it('writes the data date under the chart, and leaves the line out when the date is unknown', async () => {
    await renderDashboard(partsView(), container, partsOptions());
    expect(part('chart')?.querySelector('[data-rm-part="data-date"]')?.textContent).toBe(DATE_LINE);
    document.body.replaceChildren();
    container = document.createElement('section');
    document.body.append(container);
    await renderDashboard(partsView(), container, partsOptions({ loadDates: async () => null }));
    const line = part('data-date');
    expect(line === null || line.hidden).toBe(true);
    expect(part('figures-date')).toBeNull();
    expect(part('citation')?.textContent).toContain('dashboardFramework.cite.noDate');
  });
});

describe('chart states', () => {
  it('keeps the heading and the data date in place while loading, after a failure and for a period with no data', async () => {
    const pending = deferred<LoadResult>();
    void renderDashboard(partsView(), container, partsOptions({ load: () => pending.promise }));
    await vi.waitFor(() => expect(part('data-date')?.hidden).toBe(false));
    expect(container.getAttribute('aria-busy')).toBe('true');
    expect(part('heading')?.textContent).toBe('Parties');
    expect(part('data-date')?.textContent).toBe(DATE_LINE);
    expect(container.querySelector('.rm-dashboard-placeholder')?.getAttribute('aria-hidden')).toBe('true');
    pending.resolve({ ok: false, reason: 'Could not load', file: '/cia-data/summaries/attendance.csv' });
    await vi.waitFor(() => expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull());
    expect(part('heading')?.textContent).toBe('dashboardViews.testView.title');
    expect(part('data-date')?.textContent).toBe(DATE_LINE);
    expect(container.querySelector('[role="alert"] a[href="/open-data/"]')).not.toBeNull();

    document.body.replaceChildren();
    container = document.createElement('section');
    document.body.append(container);
    const handle = await renderDashboard(partsView(), container, partsOptions());
    handle.setPeriod('2025');
    expect(part('status')?.textContent).toBe('dashboardFramework.noData');
    expect(part('heading')?.textContent).toBe('dashboardViews.testView.title');
    expect(part('data-date')?.textContent).toBe(DATE_LINE);
  });
});

/** A free bar chart (US-0106 U4, FR1.7): no summary, figures, comparison or drill-down; `beside` asks for the values beside the bars. */
function freeBars(beside?: boolean): ReturnType<typeof partsView> {
  const view = partsView({ summary: undefined, figures: [], comparison: undefined, drill: undefined });
  return {
    ...view,
    build: (data, period, context) => {
      const result = view.build(data, period, context);
      if (result.empty || beside === undefined) return result;
      return { ...result, chart: { ...result.chart, valuesBesideBars: beside } };
    },
  };
}

describe('values beside the bars on a free bar chart (US-0106 U4, FR1.7)', () => {
  it('prints the exact values beside the bars when the chart asks, with no comparison or drill-down', async () => {
    await renderDashboard(freeBars(true), container, partsOptions());
    const rows = [...container.querySelectorAll('[data-rm-part="chart"] .rm-value-bar-row')];
    expect(rows.map((row) => row.querySelector('.rm-value-bar-label')?.textContent)).toEqual(['Party A', 'Party B']);
    expect(rows.map((row) => row.querySelector('.rm-value-bar-value')?.textContent)).toEqual(['120', '90']);
    expect(part('chart')?.querySelector('canvas')).toBeNull();
    expect(container.querySelector('.rm-value-bar-compare, button[aria-pressed], .rm-value-bars-hint, [data-rm-part="drill"]')).toBeNull();
  });

  it('keeps today\'s chart when the chart does not ask', async () => {
    vi.stubGlobal('Chart', class { destroy(): void { /* stub */ } });
    for (const beside of [undefined, false]) {
      document.body.replaceChildren();
      container = document.createElement('section');
      document.body.append(container);
      await renderDashboard(freeBars(beside), container, partsOptions());
      expect(part('chart')?.querySelector('canvas'), String(beside)).not.toBeNull();
      expect(container.querySelector('[data-testid="dashboard-value-bars"]'), String(beside)).toBeNull();
    }
  });

  it('reads the values out as on the subscriber dashboards: plain rows of label, value and a hidden bar', async () => {
    const shape = (list: Element): string[] => [...list.querySelectorAll('li.rm-value-bar-item > .rm-value-bar-row')]
      .map((row) => [...row.children].map((child) => `${child.className}${child.getAttribute('aria-hidden') === 'true' ? ':hidden' : ''}`).join('|'));
    await renderDashboard(freeBars(true), container, partsOptions());
    const free = container.querySelector('ul[data-testid="dashboard-value-bars"]')!;
    const freeText = [...free.querySelectorAll('.rm-value-bar-row')].map((row) => row.textContent);
    document.body.replaceChildren();
    container = document.createElement('section');
    document.body.append(container);
    // A subscriber chart with a comparison; Party B has no earlier value, so its row has only label, bar and value.
    await renderDashboard(partsView({ drill: undefined }), container, partsOptions());
    const subscriber = container.querySelector('ul[data-testid="dashboard-value-bars"]')!;
    expect(shape(free)).toEqual(Array(2).fill('rm-value-bar-label|rm-value-bar-track:hidden|rm-value-bar-values'));
    expect(shape(subscriber)[1]).toBe(shape(free)[1]);
    expect(free.className).toBe(subscriber.className);
    // Read as label then value; the bar itself is hidden from assistive technology.
    expect(freeText).toEqual(['Party A120', 'Party B90']);
  });
});

/** A free bar chart with the values beside the bars and, when given, a detail per bar (US-0106 U5). */
function detailBars(details?: readonly string[]): ReturnType<typeof partsView> {
  const view = freeBars(true);
  return {
    ...view,
    build: (data, period, context) => {
      const result = view.build(data, period, context);
      if (result.empty || details === undefined) return result;
      return { ...result, chart: { ...result.chart, details } };
    },
  };
}

describe('a detail beside each value on a free bar chart (US-0106 U5, FR1.7)', () => {
  it('shows each bar\'s detail beside its value', async () => {
    await renderDashboard(detailBars(['yes 141, no 140', 'yes 153, no 154']), container, partsOptions());
    const rows = [...container.querySelectorAll('[data-rm-part="chart"] .rm-value-bar-row')];
    expect(rows.map((row) => row.querySelector('.rm-value-bar-values .rm-value-bar-value')?.textContent)).toEqual(['120', '90']);
    expect(rows.map((row) => row.querySelector('.rm-value-bar-values .rm-value-bar-detail')?.textContent))
      .toEqual(['yes 141, no 140', 'yes 153, no 154']);
    const values = rows[0]!.querySelector('.rm-value-bar-values')!;
    expect([...values.children].map((child) => child.className)).toEqual(['rm-value-bar-value', 'rm-value-bar-detail']);
  });

  it('draws a chart without details as before, and leaves out a missing or empty detail', async () => {
    await renderDashboard(detailBars(), container, partsOptions());
    expect(container.querySelector('.rm-value-bar-detail')).toBeNull();
    const before = [...container.querySelectorAll('.rm-value-bar-row')].map((row) => row.innerHTML);
    document.body.replaceChildren();
    container = document.createElement('section');
    document.body.append(container);
    // An empty detail for the first bar and none for the second.
    await renderDashboard(detailBars(['']), container, partsOptions());
    expect([...container.querySelectorAll('.rm-value-bar-row')].map((row) => row.innerHTML)).toEqual(before);
  });

  it('makes the detail part of the row\'s text, so it is read out with the value', async () => {
    await renderDashboard(detailBars(['yes 141, no 140', 'yes 153, no 154']), container, partsOptions());
    const rows = [...container.querySelectorAll('ul[data-testid="dashboard-value-bars"] .rm-value-bar-row')];
    expect(rows.map((row) => row.textContent)).toEqual(['Party A120yes 141, no 140', 'Party B90yes 153, no 154']);
    expect(container.querySelector('.rm-value-bar-detail')?.closest('[aria-hidden="true"]')).toBeNull();
  });
});

describe('a free view', () => {
  it('renders no summary, key figures, comparison or drill-down, and keeps the chart with its date', async () => {
    vi.stubGlobal('Chart', class { destroy(): void { /* stub */ } });
    const free = partsView({ summary: undefined, figures: [], comparison: undefined, drill: undefined });
    await renderDashboard(free, container, partsOptions({ load: async () => ({ ok: true, tables: PARTS_TABLES }) }));
    expect(part('summary')).toBeNull();
    expect(part('key-figures')).toBeNull();
    expect(part('figures')).toBeNull();
    expect(container.querySelector('button[data-testid="dashboard-figure-copy"], [data-testid="dashboard-citation-copy"]')).toBeNull();
    expect(container.querySelector('.rm-value-bar-compare, button[aria-pressed], [data-rm-part="drill"]')).toBeNull();
    expect(part('chart')?.querySelector('canvas')).not.toBeNull();
    expect(part('chart')?.querySelector('[data-rm-part="data-date"]')?.textContent).toBe(DATE_LINE);
  });
});
