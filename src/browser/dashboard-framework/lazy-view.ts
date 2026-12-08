/**
 * @module DashboardFramework/LazyView
 * @description How the lazy loader in `main.ts` starts a framework view (U5,
 * Step 17b, NFR2, AC1.7.1). The view starts as soon as its own module and
 * Papa Parse (which reads its CSVs) are there. Chart.js (70 KB) starts
 * loading at the same moment but is not waited for: the view gets its
 * promise and draws the chart when it arrives, so the finding, figures and
 * table do not wait for it.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** What a view page module's `init` is given. */
export interface FrameworkViewInitOptions {
  /** Settles when Chart.js is registered; rejects when it could not be loaded. */
  readonly chartReady?: Promise<unknown>;
}

/** A view page module (`src/browser/dashboard-views/pages/*.ts`). */
export interface FrameworkViewModule {
  readonly init: (options?: FrameworkViewInitOptions) => Promise<void>;
}

/** The three loads, as functions so the caller's dynamic imports start only here. */
export interface FrameworkViewLoaders {
  readonly loadModule: () => Promise<FrameworkViewModule>;
  /** Load and register Papa Parse. */
  readonly loadCsvParser: () => Promise<void>;
  /** Load and register Chart.js. */
  readonly loadChartLibrary: () => Promise<void>;
}

/**
 * Start a framework view without waiting for Chart.js. Rejects only when the
 * view's module or the CSV parser cannot be loaded; a Chart.js failure
 * reaches the view through `chartReady`, which leaves the chart out.
 */
export async function loadFrameworkView(loaders: FrameworkViewLoaders): Promise<void> {
  const chartReady = loaders.loadChartLibrary();
  // The view handles a rejection; this keeps it from being reported as unhandled meanwhile.
  chartReady.catch(() => undefined);
  const [{ init }] = await Promise.all([loaders.loadModule(), loaders.loadCsvParser()]);
  await init({ chartReady });
}
