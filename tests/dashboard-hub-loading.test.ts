/**
 * @file tests/dashboard-hub-loading.test.ts
 * @description How the dashboard hub loads (U5, Step 17b, NFR2, AC1.7.1).
 * Lighthouse on mobile measured the hub at 78: Chart.js (70 KB) and D3
 * (94 KB) loaded before the first view, competing with the stylesheet. The
 * hub now paints first: its banner, the page's largest image, loads eagerly
 * with high priority; Chart.js arrives after the first paint for the
 * framework section; and the legacy CIA charts, with D3, load only when
 * their section nears the viewport.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HUB_CHARTS_SELECTOR, startHub, type HubLoadSteps } from '../src/browser/cia/hub-loader.js';

const ROOT = join(import.meta.dirname, '..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

/** The module specifiers a source file imports statically. */
function staticImports(source: string): string[] {
  return [...source.matchAll(/^import\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1]!);
}

describe('the hub page', () => {
  const html = read('dashboard/index.html');

  // U5 (US-0405, Direction A) removed the hub banner: the first view is
  // the page name and the dashboards table, so no image competes with the
  // stylesheet before the first paint.
  it('has no banner image in its first view', () => {
    expect(html).not.toMatch(/class="hero-banner/);
    expect(html).not.toMatch(/riksdagsmonitor-banner/);
    expect(html).not.toMatch(/fetchpriority="high"/);
  });

  it('holds the legacy charts in the section the loader watches', () => {
    expect(html).toMatch(/<div id="dashboard-content"/);
    expect(HUB_CHARTS_SELECTOR).toBe('#dashboard-content');
  });
});

describe('the hub entry module', () => {
  const entry = read('src/browser/cia-entry.ts');

  it('imports neither Chart.js, D3 nor the legacy charts before the first view', () => {
    const imports = staticImports(entry);
    expect(imports.length).toBeGreaterThan(0);
    for (const banned of ['chart.js', 'd3', 'register-globals', 'register-chart-globals', 'dashboard-init', 'hub-charts']) {
      expect(imports.filter((m) => m.includes(banned)), banned).toEqual([]);
    }
  });

  it('loads Chart.js and the legacy charts with import()', () => {
    expect(entry).toContain("import('./shared/register-chart-globals.js')");
    expect(entry).toContain("import('./cia/hub-charts.js')");
  });
});

/** Steps that record the order they ran in. */
function recordingSteps(): { steps: HubLoadSteps; ran: string[]; resolveReady: () => void } {
  const ran: string[] = [];
  let resolveReady = (): void => undefined;
  const ready = new Promise<void>((resolve) => {
    resolveReady = () => resolve();
  });
  return {
    ran,
    resolveReady,
    steps: {
      ready,
      loadChartGlobals: vi.fn(async () => { ran.push('chart globals'); }),
      mountHub: vi.fn(async () => { ran.push('hub section'); }),
      loadCharts: vi.fn(async () => { ran.push('legacy charts'); }),
    },
  };
}

/** A first paint and a "near the viewport" the test fires by hand. */
function manualTriggers(): {
  afterFirstPaint: (run: () => void) => void;
  whenNear: (target: Element, run: () => void) => void;
  paint: () => void;
  scroll: () => void;
  watched: Element[];
} {
  const painted: (() => void)[] = [];
  const near: (() => void)[] = [];
  const watched: Element[] = [];
  return {
    afterFirstPaint: (run) => { painted.push(run); },
    whenNear: (target, run) => { watched.push(target); near.push(run); },
    paint: () => painted.splice(0).forEach((run) => run()),
    scroll: () => near.splice(0).forEach((run) => run()),
    watched,
  };
}

function hubDocument(): Document {
  document.body.innerHTML = '<section data-rm-dashboard="hub"><h1>Seats</h1></section><div id="dashboard-content"></div>';
  return document;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('startHub', () => {
  it('loads nothing before the first paint', async () => {
    const { steps, ran, resolveReady } = recordingSteps();
    const triggers = manualTriggers();
    startHub(steps, { ...triggers, root: hubDocument() });
    resolveReady();
    await Promise.resolve();
    expect(ran).toEqual([]);
  });

  it('after the first paint and the texts, loads Chart.js and then draws the hub section', async () => {
    const { steps, ran, resolveReady } = recordingSteps();
    const triggers = manualTriggers();
    const started = startHub(steps, { ...triggers, root: hubDocument() });
    triggers.paint();
    resolveReady();
    await started.section;
    expect(ran).toEqual(['chart globals', 'hub section']);
    expect(steps.loadCharts).not.toHaveBeenCalled();
  });

  it('loads the legacy charts, with D3, only when their section nears the viewport', async () => {
    const { steps, ran, resolveReady } = recordingSteps();
    const triggers = manualTriggers();
    const root = hubDocument();
    const started = startHub(steps, { ...triggers, root });
    triggers.paint();
    resolveReady();
    await started.section;
    expect(triggers.watched).toEqual([root.querySelector(HUB_CHARTS_SELECTOR)]);
    expect(steps.loadCharts).not.toHaveBeenCalled();
    triggers.scroll();
    await started.charts;
    expect(ran).toContain('legacy charts');
    expect(steps.loadCharts).toHaveBeenCalledTimes(1);
  });

  it('loads the legacy charts after the first paint when the browser cannot watch the viewport', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { steps, resolveReady } = recordingSteps();
    const paint = manualTriggers();
    const started = startHub(steps, { afterFirstPaint: paint.afterFirstPaint, root: hubDocument() });
    expect(steps.loadCharts).not.toHaveBeenCalled();
    paint.paint();
    resolveReady();
    await started.charts;
    expect(steps.loadCharts).toHaveBeenCalledTimes(1);
  });

  it('watches the chart section with an IntersectionObserver ahead of the viewport, and stops once it fires', async () => {
    const observed: Element[] = [];
    const disconnect = vi.fn();
    let callback: IntersectionObserverCallback = () => undefined;
    let margin = '';
    class ObserverStub {
      constructor(cb: IntersectionObserverCallback, init?: IntersectionObserverInit) {
        callback = cb;
        margin = init?.rootMargin ?? '';
      }
      observe(target: Element): void { observed.push(target); }
      disconnect(): void { disconnect(); }
    }
    vi.stubGlobal('IntersectionObserver', ObserverStub);
    const { steps, resolveReady } = recordingSteps();
    const paint = manualTriggers();
    const root = hubDocument();
    const started = startHub(steps, { afterFirstPaint: paint.afterFirstPaint, root });
    paint.paint();
    resolveReady();
    await vi.waitFor(() => expect(observed).toEqual([root.querySelector(HUB_CHARTS_SELECTOR)]));
    expect(margin).not.toBe('');
    callback([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(steps.loadCharts).not.toHaveBeenCalled();
    callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    await started.charts;
    expect(steps.loadCharts).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
  });

  it('logs a failed step instead of throwing into the page, and still draws the rest', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { steps, resolveReady } = recordingSteps();
    const failing: HubLoadSteps = { ...steps, loadChartGlobals: vi.fn(async () => { throw new Error('offline'); }) };
    const triggers = manualTriggers();
    const started = startHub(failing, { ...triggers, root: hubDocument() });
    triggers.paint();
    resolveReady();
    await expect(started.section).resolves.toBeUndefined();
    // The framework draws its table without Chart.js; only the chart is left out.
    expect(steps.mountHub).toHaveBeenCalledTimes(1);
    vi.mocked(steps.loadCharts).mockRejectedValueOnce(new Error('chunk failed'));
    triggers.scroll();
    await expect(started.charts).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });

  it('uses requestAnimationFrame for the first paint by default', async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const { steps, resolveReady } = recordingSteps();
      const started = startHub(steps, { root: hubDocument() });
      resolveReady();
      expect(frames).toHaveLength(1);
      expect(steps.loadChartGlobals).not.toHaveBeenCalled();
      frames[0]!(0);
      await vi.runAllTimersAsync();
      await started.section;
      expect(steps.loadChartGlobals).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
