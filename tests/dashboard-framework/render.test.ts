/**
 * @file tests/dashboard-framework/render.test.ts
 * @description The dashboard layout and states (U5, AC4.1.1, AC4.1.2, AC4.2.1,
 * AC4.3.1, AC4.4.1, AC4.4.2, AC1.7.2): the section order, a period change that
 * redraws the heading, figures, chart and table together, a table with every
 * value, the free CSV download, the missing-data state, the load-failure state
 * with Try again (no empty chart is drawn: the scope regression), `?period=`
 * read and written, and a single period shown as text. Chart.js is a stub that
 * records the configurations it is given.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard, type RenderOptions } from '../../src/browser/dashboard-framework/render.js';
import type { DashboardView, LoadResult, LoadedTables } from '../../src/browser/dashboard-framework/types.js';
import type { ChartConfigLike } from '../../src/browser/dashboard-framework/chart.js';
import { echoText } from './helpers.js';

interface StubChart { config: ChartConfigLike; destroyed: boolean }
const charts: StubChart[] = [];

class ChartStub {
  readonly record: StubChart;
  constructor(_canvas: HTMLCanvasElement, config: ChartConfigLike) {
    this.record = { config, destroyed: false };
    charts.push(this.record);
  }
  destroy(): void {
    this.record.destroyed = true;
  }
}

/** Votes per party and year; 2025 has a header-only file's worth of rows (none). */
const TABLES: LoadedTables = {
  votes: [
    { year: '2023', party: 'S', votes: '100' },
    { year: '2023', party: 'M', votes: '80' },
    { year: '2024', party: 'S', votes: '120' },
    { year: '2024', party: 'M', votes: '90' },
  ],
};

const view: DashboardView<LoadedTables> = {
  id: 'test-view',
  sources: { votes: { path: '/cia-data/voting/votes.csv' }, other: { path: '/cia-data/other.csv' } },
  periods: () => [{ id: '2023', label: '2023' }, { id: '2024', label: '2024' }, { id: '2025', label: '2025' }],
  defaultPeriod: () => '2024',
  build: (data, period) => {
    const rows = (data.votes ?? []).filter((r) => r.year === period);
    if (rows.length === 0) return { empty: true };
    const total = rows.reduce((sum, r) => sum + Number(r.votes), 0);
    return {
      finding: `S cast the most votes in ${period}`,
      figures: [{ key: 'total', label: 'Votes cast', value: total, unit: 'count' }],
      chart: {
        type: 'bar',
        labels: rows.map((r) => r.party!),
        series: [{ label: 'Votes', data: rows.map((r) => Number(r.votes)) }],
        unit: 'count',
        labelHeading: 'Party',
      },
      explainer: `Based on ${rows.length} parties`,
    };
  },
};

let container: HTMLElement;
let replaceState: ReturnType<typeof vi.fn<(data: unknown, unused: string, url: string) => void>>;

function options(overrides: Partial<RenderOptions> = {}): RenderOptions {
  return {
    text: echoText,
    lang: 'en',
    load: async (): Promise<LoadResult> => ({ ok: true, tables: TABLES }),
    location: { href: 'https://riksdagsmonitor.com/dashboards/parties.html', search: '' },
    history: { replaceState },
    ...overrides,
  };
}

const part = (name: string): HTMLElement | null => container.querySelector(`[data-rm-part="${name}"]`);
const heading = (): string => container.querySelector('h1')?.textContent ?? '';
const tableText = (): string[][] =>
  [...container.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((cell) => cell.textContent ?? ''));

beforeEach(() => {
  charts.length = 0;
  vi.stubGlobal('Chart', ChartStub);
  replaceState = vi.fn<(data: unknown, unused: string, url: string) => void>();
  container = document.createElement('section');
  document.body.append(container);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('renderDashboard', () => {
  it('shows the finding, period control, figures, chart with "What this shows", table and download, in that order', async () => {
    const handle = await renderDashboard(view, container, options());
    expect(handle.ok).toBe(true);
    const order = ['heading', 'period', 'figures', 'chart', 'explainer', 'table', 'download'];
    const nodes = order.map((name) => part(name));
    expect(nodes.every((n) => n !== null)).toBe(true);
    for (let i = 1; i < nodes.length; i++) {
      expect(nodes[i - 1]!.compareDocumentPosition(nodes[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(container.querySelector('h1')?.textContent).toBe('S cast the most votes in 2024');
    expect(part('explainer')?.tagName).toBe('ASIDE');
    expect(part('explainer')?.textContent).toContain('dashboardFramework.explainerHeading');
    const canvas = container.querySelector('figure canvas');
    expect(canvas?.getAttribute('role')).toBe('img');
    expect(canvas?.getAttribute('aria-label')).toBe('S cast the most votes in 2024');
    expect(part('table')?.classList.contains('rm-table-scroll')).toBe(true);
  });

  it('gives each key figure its value and its change against the previous period', async () => {
    await renderDashboard(view, container, options());
    const figure = container.querySelector('.rm-dashboard-figure');
    expect(figure?.querySelector('dt')?.textContent).toBe('Votes cast');
    expect([...(figure?.querySelectorAll('dd') ?? [])].map((dd) => dd.textContent)).toEqual([
      '210',
      'dashboardFramework.change.value change=+30',
    ]);
  });

  it('puts every chart value in the table', async () => {
    await renderDashboard(view, container, options());
    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['Party', 'Votes']);
    expect(tableText()).toEqual([['S', '120'], ['M', '90']]);
    expect(container.querySelector('tbody th')?.getAttribute('scope')).toBe('row');
  });

  it('redraws the heading, figures, chart and table together when the period changes, and writes ?period=', async () => {
    await renderDashboard(view, container, options());
    const select = container.querySelector<HTMLSelectElement>('select[data-testid="dashboard-period-select"]')!;
    expect(select.value).toBe('2024');
    select.value = '2023';
    select.dispatchEvent(new Event('change'));
    expect(heading()).toBe('S cast the most votes in 2023');
    expect(container.querySelector('.rm-dashboard-figure dd')?.textContent).toBe('180');
    expect(tableText()).toEqual([['S', '100'], ['M', '80']]);
    expect(charts).toHaveLength(2);
    expect(charts[0]?.destroyed).toBe(true);
    expect(charts[1]?.config.data.datasets[0]?.data).toEqual([100, 80]);
    expect(replaceState).toHaveBeenCalledWith(null, '', 'https://riksdagsmonitor.com/dashboards/parties.html?period=2023');
  });

  it('offers the CSV it loaded as a free download', async () => {
    await renderDashboard(view, container, options());
    const link = container.querySelector<HTMLAnchorElement>('a[data-testid="dashboard-download"]');
    expect(link?.getAttribute('href')).toBe('/cia-data/voting/votes.csv');
    expect(link?.getAttribute('download')).toBe('votes.csv');
    expect(link?.textContent).toBe('dashboardFramework.download');
  });

  it('links the full source CSV under "What this shows" when the view reads a summary of it (Step 17a)', async () => {
    const summarised: DashboardView<LoadedTables> = { ...view, fullSource: { path: '/cia-data/full-votes.csv' } };
    await renderDashboard(summarised, container, options());
    const link = part('explainer')?.querySelector<HTMLAnchorElement>('a[data-testid="dashboard-full-data"]');
    expect(link?.getAttribute('href')).toBe('/cia-data/full-votes.csv');
    expect(link?.getAttribute('download')).toBe('full-votes.csv');
    expect(link?.textContent).toBe('dashboardFramework.fullData');
    expect(container.querySelector('a[data-testid="dashboard-download"]')?.getAttribute('href')).toBe('/cia-data/voting/votes.csv');
  });

  it('adds no full-source link for a view that reads its source directly', async () => {
    await renderDashboard(view, container, options());
    expect(container.querySelector('[data-testid="dashboard-full-data"]')).toBeNull();
  });

  it('opens on the period in ?period=, and shows the descriptive title and a message for a period with no data', async () => {
    const handle = await renderDashboard(view, container, options({
      location: { href: 'https://riksdagsmonitor.com/dashboards/parties.html?period=2025', search: '?period=2025' },
    }));
    expect(handle.ok).toBe(true);
    expect(heading()).toBe('dashboardViews.testView.title');
    expect(part('status')?.textContent).toBe('dashboardFramework.noData');
    expect(part('status')?.getAttribute('aria-live')).toBe('polite');
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('table')).toBeNull();
    expect(part('figures')).toBeNull();
    expect(container.querySelector('select')?.value).toBe('2025');
    expect(part('download')).not.toBeNull();
    expect(charts).toHaveLength(0);
  });

  it('draws no chart when the data fails to load, says so, and Try again loads it again', async () => {
    const load = vi.fn<() => Promise<LoadResult>>()
      .mockResolvedValueOnce({ ok: false, reason: 'Could not load /cia-data/voting/votes.csv', file: '/cia-data/voting/votes.csv' })
      .mockResolvedValueOnce({ ok: true, tables: TABLES });
    const onLoaded = vi.fn();
    const handle = await renderDashboard(view, container, options({ load, onLoaded }));
    expect(handle.ok).toBe(false);
    expect(heading()).toBe('dashboardViews.testView.title');
    expect(container.querySelector('canvas')).toBeNull();
    expect(charts).toHaveLength(0);
    expect(part('status')?.textContent).toBe('dashboardFramework.loadError');
    expect(onLoaded).not.toHaveBeenCalled();

    const retry = container.querySelector<HTMLButtonElement>('button[data-testid="dashboard-retry"]')!;
    expect(retry.textContent).toBe('dashboardFramework.retry');
    retry.click();
    await vi.waitFor(() => expect(onLoaded).toHaveBeenCalledTimes(1));
    expect(load).toHaveBeenCalledTimes(2);
    expect(heading()).toBe('S cast the most votes in 2024');
    expect(container.querySelector('canvas')).not.toBeNull();
    expect(container.querySelector('button[data-testid="dashboard-retry"]')).toBeNull();
  });

  it('shows a single period as text under the same label, and keeps the table when Chart.js is missing', async () => {
    vi.stubGlobal('Chart', undefined);
    const single: DashboardView<LoadedTables> = { ...view, periods: () => [{ id: '2024', label: '2024' }] };
    await renderDashboard(single, container, options());
    expect(container.querySelector('select')).toBeNull();
    expect(part('period')?.textContent).toContain('dashboardFramework.period.label');
    expect(container.querySelector('[data-testid="dashboard-period-value"]')?.textContent).toBe('2024');
    expect(tableText()).toEqual([['S', '120'], ['M', '90']]);
  });

  // US-0106 U14 (open point 1): a view may name its picker ("Measure" on
  // Pre-election); every view that does not keeps the shared word "Period".
  it('names the picker with the view\'s own label when it has one, and "Period" otherwise', async () => {
    await renderDashboard(view, container, options());
    expect(container.querySelector('label[for]')?.textContent).toBe('dashboardFramework.period.label');
    container.replaceChildren();
    const named: DashboardView<LoadedTables> = { ...view, periodLabel: 'dashboardViews.testView.measure' };
    await renderDashboard(named, container, options());
    const label = container.querySelector<HTMLLabelElement>('[data-rm-part="period"] label');
    expect(label?.textContent).toBe('dashboardViews.testView.measure');
    expect(label?.htmlFor).toBe(container.querySelector('select[data-testid="dashboard-period-select"]')?.id);
    container.replaceChildren();
    await renderDashboard({ ...named, periods: () => [{ id: '2024', label: '2024' }] }, container, options());
    expect(part('period')?.textContent).toContain('dashboardViews.testView.measure');
  });

  // Step 17b (NFR2, AC1.7.1): the page's HTML already holds the heading, so the
  // largest text paints before any data. The framework writes the finding
  // into that same element and never takes it out of the page, so the browser
  // does not count a second, later heading as the largest paint.
  describe('with the page\'s static heading', () => {
    let staticHeading: HTMLHeadingElement;
    let removed: Node[];
    let observer: MutationObserver;

    beforeEach(() => {
      container.setAttribute('aria-labelledby', 'test-view-title');
      container.innerHTML = '\n<h1 id="test-view-title" data-rm-part="heading" data-testid="dashboard-finding" '
        + 'data-i18n="dashboardViews.testView.title">Votes per party</h1>\n<p class="rm-dashboard-status">Loading</p>\n';
      staticHeading = container.querySelector('h1')!;
      removed = [];
      observer = new MutationObserver((records) => {
        for (const record of records) removed.push(...record.removedNodes);
      });
      observer.observe(container, { childList: true });
    });

    afterEach(() => observer.disconnect());

    it('writes the finding into the static heading and keeps it the only h1, first in the section', async () => {
      await renderDashboard(view, container, options());
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(container.querySelector('h1')).toBe(staticHeading);
      expect(container.firstElementChild).toBe(staticHeading);
      expect(staticHeading.textContent).toBe('S cast the most votes in 2024');
      expect(container.getAttribute('aria-labelledby')).toBe('test-view-title');
      expect(container.querySelector('.rm-dashboard-status:not([data-rm-part])')).toBeNull();
    });

    it('never takes the heading out of the page, through loading, a period change and a failure', async () => {
      const load = vi.fn<() => Promise<LoadResult>>()
        .mockResolvedValueOnce({ ok: true, tables: TABLES })
        .mockResolvedValueOnce({ ok: false, reason: 'gone', file: '/cia-data/voting/votes.csv' });
      const handle = await renderDashboard(view, container, options({ load }));
      handle.setPeriod('2023');
      expect(staticHeading.textContent).toBe('S cast the most votes in 2023');
      await renderDashboard(view, container, options({ load }));
      for (const record of observer.takeRecords()) removed.push(...record.removedNodes);
      expect(removed.length).toBeGreaterThan(0);
      expect(removed).not.toContain(staticHeading);
      expect(staticHeading.isConnected).toBe(true);
    });

    it('stops the page translator from writing the title back over the finding', async () => {
      await renderDashboard(view, container, options());
      expect(staticHeading.hasAttribute('data-i18n')).toBe(false);
    });

    // The page's static lead sentence stays right under the heading, through
    // loading, a period change and a failure, and keeps its i18n key.
    describe('and a static lead', () => {
      let lead: HTMLParagraphElement;

      beforeEach(() => {
        staticHeading.insertAdjacentHTML('afterend',
          '\n<p class="rm-dashboard-lead" data-rm-part="lead" data-i18n="dashboardViews.testView.lead">What this shows.</p>');
        lead = container.querySelector('p[data-rm-part="lead"]')!;
      });

      it('keeps the lead as the element after the heading once the data is shown', async () => {
        await renderDashboard(view, container, options());
        expect(staticHeading.nextElementSibling).toBe(lead);
        expect(container.querySelectorAll('[data-rm-part="lead"]')).toHaveLength(1);
        expect(lead.getAttribute('data-i18n')).toBe('dashboardViews.testView.lead');
        expect(lead.textContent).toBe('What this shows.');
        expect(container.querySelector('[data-rm-part="period"]')).not.toBeNull();
      });

      it('never takes the lead out of the page, through a period change and a failure', async () => {
        const load = vi.fn<() => Promise<LoadResult>>()
          .mockResolvedValueOnce({ ok: true, tables: TABLES })
          .mockResolvedValueOnce({ ok: false, reason: 'gone', file: '/cia-data/voting/votes.csv' });
        const handle = await renderDashboard(view, container, options({ load }));
        handle.setPeriod('2023');
        await renderDashboard(view, container, options({ load }));
        for (const record of observer.takeRecords()) removed.push(...record.removedNodes);
        expect(removed).not.toContain(lead);
        expect(staticHeading.nextElementSibling).toBe(lead);
        expect(container.querySelector('[data-rm-part="retry"], button')).not.toBeNull();
      });
    });
  });

  // US-0405 U5 (AC1.8.2): on a Direction A page the dashboard's name is the
  // page's h1, so the static finding heading in the section is an h2. The
  // framework writes the finding into that same h2 and adds no h1.
  describe('with a static h2 finding heading under the page name', () => {
    let staticHeading: HTMLHeadingElement;

    beforeEach(() => {
      container.setAttribute('aria-labelledby', 'test-view-title');
      container.innerHTML = '\n<h2 id="test-view-title" data-rm-part="heading" data-testid="dashboard-finding" '
        + 'data-i18n="dashboardViews.testView.title">Votes per party</h2>\n<p class="rm-dashboard-status">Loading</p>\n';
      staticHeading = container.querySelector('h2')!;
    });

    it('writes the finding into the static h2, first in the section, and adds no h1', async () => {
      await renderDashboard(view, container, options());
      expect(container.querySelectorAll('h1')).toHaveLength(0);
      expect(container.firstElementChild).toBe(staticHeading);
      expect(staticHeading.textContent).toBe('S cast the most votes in 2024');
      expect(staticHeading.hasAttribute('data-i18n')).toBe(false);
      expect(container.getAttribute('aria-labelledby')).toBe('test-view-title');
    });

    it('keeps the h2 through a period change and a failure', async () => {
      const load = vi.fn<() => Promise<LoadResult>>()
        .mockResolvedValueOnce({ ok: true, tables: TABLES })
        .mockResolvedValueOnce({ ok: false, reason: 'gone', file: '/cia-data/voting/votes.csv' });
      const handle = await renderDashboard(view, container, options({ load }));
      handle.setPeriod('2023');
      expect(staticHeading.textContent).toBe('S cast the most votes in 2023');
      await renderDashboard(view, container, options({ load }));
      expect(staticHeading.isConnected).toBe(true);
      expect(container.querySelectorAll('h1')).toHaveLength(0);
    });

    it('still creates an h1 when the section has no static heading at all', async () => {
      container.innerHTML = '<p class="rm-dashboard-status">Loading</p>';
      await renderDashboard(view, container, options());
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(container.querySelectorAll('h2[data-rm-part="heading"]')).toHaveLength(0);
    });
  });

  // Step 17b, round 2 (NFR2, AC1.7.1): the figures and table do not wait for
  // Chart.js (70 KB); the chart is drawn when it has arrived.
  describe('while Chart.js is still loading', () => {
    function deferred(): { promise: Promise<void>; resolve: () => void; reject: (error: Error) => void } {
      let resolve = (): void => undefined;
      let reject = (_error: Error): void => undefined;
      const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
      return { promise, resolve, reject };
    }

    it('shows the finding, figures and table at once, and draws the chart when Chart.js arrives', async () => {
      const library = deferred();
      await renderDashboard(view, container, options({ chartReady: library.promise }));
      expect(heading()).toBe('S cast the most votes in 2024');
      expect(tableText()).toEqual([['S', '120'], ['M', '90']]);
      expect(part('figures')).not.toBeNull();
      expect(container.querySelector('figure canvas')).not.toBeNull();
      expect(charts).toHaveLength(0);
      library.resolve();
      await vi.waitFor(() => expect(charts).toHaveLength(1));
      expect(charts[0]?.config.data.datasets[0]?.data).toEqual([120, 90]);
    });

    it('draws only the period shown when the reader changed it before Chart.js arrived', async () => {
      const library = deferred();
      const handle = await renderDashboard(view, container, options({ chartReady: library.promise }));
      handle.setPeriod('2023');
      library.resolve();
      await vi.waitFor(() => expect(charts).toHaveLength(1));
      await library.promise;
      expect(charts).toHaveLength(1);
      expect(charts[0]?.config.data.datasets[0]?.data).toEqual([100, 80]);
    });

    it('keeps the table and leaves the chart out when Chart.js fails to load', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const library = deferred();
      vi.stubGlobal('Chart', undefined);
      await renderDashboard(view, container, options({ chartReady: library.promise }));
      library.reject(new Error('offline'));
      await vi.waitFor(() => expect(container.querySelector('figure canvas')).toBeNull());
      expect(tableText()).toEqual([['S', '120'], ['M', '90']]);
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  it('gives a view with extra controls a place for them under the table', async () => {
    const extra = vi.fn((host: HTMLElement) => host.append(document.createElement('form')));
    const withExtra: DashboardView<LoadedTables> = {
      ...view,
      build: (data, period, context) => {
        const result = view.build(data, period, context);
        return result.empty ? result : { ...result, extra };
      },
    };
    await renderDashboard(withExtra, container, options());
    expect(extra).toHaveBeenCalledTimes(1);
    expect(part('extra')?.querySelector('form')).not.toBeNull();
  });
});
