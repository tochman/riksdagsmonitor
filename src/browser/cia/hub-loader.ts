/**
 * @module CIA/HubLoader
 * @description The order in which the dashboard hub loads (U5, Step 17b,
 * NFR2, AC1.7.1). Lighthouse on mobile measured the hub at 78 because
 * Chart.js and D3 loaded before the first view and competed with the
 * stylesheet. Now the page paints first; then, once the texts are ready,
 * Chart.js arrives and the framework section draws; the legacy CIA charts,
 * with D3, load only when their section nears the viewport.
 *
 * The steps themselves (the dynamic imports) are passed in by `cia-entry.ts`,
 * so this module imports no chart code and the order can be tested alone.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** The section holding the legacy CIA charts. */
export const HUB_CHARTS_SELECTOR = '#dashboard-content';

/** How far ahead of the viewport the legacy charts start loading. */
const CHARTS_ROOT_MARGIN = '400px 0px';

/** What the hub loads, as functions so nothing loads until called. */
export interface HubLoadSteps {
  /** The interface texts are ready (i18n initialised). */
  readonly ready: Promise<unknown>;
  /** Load and register Chart.js (no D3) for the framework section. */
  readonly loadChartGlobals: () => Promise<void>;
  /** Draw the hub's framework section. */
  readonly mountHub: () => Promise<unknown>;
  /** Load and start the legacy CIA charts (Chart.js and D3). */
  readonly loadCharts: () => Promise<void>;
}

/** Hooks for tests; the defaults use the browser. */
export interface HubLoadOptions {
  /** Run `run` once the page has painted. */
  readonly afterFirstPaint?: (run: () => void) => void;
  /** Run `run` once, when `target` nears the viewport. */
  readonly whenNear?: (target: Element, run: () => void) => void;
  /** Where to find the chart section. */
  readonly root?: ParentNode;
}

/** Settled when each part has loaded, or failed and been logged. */
export interface HubLoading {
  readonly section: Promise<void>;
  readonly charts: Promise<void>;
}

/** The next frame, then a task, so the first paint has happened. */
function nextPaint(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => setTimeout(run, 0));
  } else {
    setTimeout(run, 0);
  }
}

/** Once, when `target` comes within {@link CHARTS_ROOT_MARGIN} of the viewport; at once without an observer. */
function nearViewport(target: Element, run: () => void): void {
  if (typeof IntersectionObserver !== 'function') {
    run();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    run();
  }, { rootMargin: CHARTS_ROOT_MARGIN });
  observer.observe(target);
}

/** Run `step`; a failure is logged with `what`, never thrown into the page. */
async function attempt(what: string, step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch (error) {
    console.error(`Dashboard hub: ${what} failed`, error);
  }
}

/** Start loading the hub in its order: paint, framework section, then the charts near the viewport. */
export function startHub(steps: HubLoadSteps, options: HubLoadOptions = {}): HubLoading {
  const afterFirstPaint = options.afterFirstPaint ?? nextPaint;
  const whenNear = options.whenNear ?? nearViewport;
  const root = options.root ?? document;
  const painted = new Promise<void>((resolve) => afterFirstPaint(resolve));

  const section = Promise.all([painted, steps.ready.catch(() => undefined)]).then(async () => {
    // Without Chart.js the framework still draws its figures and table.
    await attempt('loading Chart.js', steps.loadChartGlobals);
    await attempt('drawing the hub section', steps.mountHub);
  });

  const charts = painted.then(() => new Promise<void>((resolve) => {
    const load = (): void => {
      void attempt('loading the CIA charts', steps.loadCharts).then(resolve);
    };
    const target = root.querySelector(HUB_CHARTS_SELECTOR);
    if (target) whenNear(target, load);
    else load();
  }));

  return { section, charts };
}
