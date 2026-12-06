/**
 * @file tests/dashboard-framework/lazy-view.test.ts
 * @description How the lazy loader starts a framework view (U5, Step 17b,
 * NFR2, AC1.7.1). Lighthouse on mobile measured *attendance* at 88–90: its
 * figures waited for Chart.js (70 KB, and its start-up work) before the CSVs
 * were even fetched. Now the view starts as soon as its own module and Papa
 * Parse (which reads the CSVs) are there; Chart.js loads alongside, and the
 * view draws its chart when it arrives.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';

import { loadFrameworkView, type FrameworkViewModule } from '../../src/browser/dashboard-framework/lazy-view.js';

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((res) => { resolve = res; });
  return { promise, resolve };
}

describe('loadFrameworkView', () => {
  it('starts the view before Chart.js has arrived, handing it the promise of Chart.js', async () => {
    const chart = deferred();
    const order: string[] = [];
    const init = vi.fn(async (options?: { chartReady?: Promise<unknown> }) => {
      order.push('init');
      expect(options?.chartReady).toBeInstanceOf(Promise);
    });
    await loadFrameworkView({
      loadModule: async (): Promise<FrameworkViewModule> => ({ init }),
      loadCsvParser: async () => { order.push('papa'); },
      loadChartLibrary: () => chart.promise.then(() => { order.push('chart'); }),
    });
    expect(init).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['papa', 'init']);
    chart.resolve();
    await init.mock.calls[0]?.[0]?.chartReady;
    expect(order).toEqual(['papa', 'init', 'chart']);
  });

  it('starts loading Chart.js at once, not after the view', async () => {
    const loadChartLibrary = vi.fn(async () => undefined);
    const view = deferred();
    const done = loadFrameworkView({
      loadModule: () => view.promise.then(() => ({ init: async () => undefined })),
      loadCsvParser: async () => undefined,
      loadChartLibrary,
    });
    expect(loadChartLibrary).toHaveBeenCalledTimes(1);
    view.resolve();
    await done;
  });

  it('does not reject when Chart.js fails: the view keeps its figures and table', async () => {
    const init = vi.fn(async (options?: { chartReady?: Promise<unknown> }) => {
      await expect(options?.chartReady).rejects.toThrow('offline');
    });
    await expect(loadFrameworkView({
      loadModule: async () => ({ init }),
      loadCsvParser: async () => undefined,
      loadChartLibrary: async () => { throw new Error('offline'); },
    })).resolves.toBeUndefined();
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('fails, as before, when the view itself cannot be loaded', async () => {
    await expect(loadFrameworkView({
      loadModule: async () => { throw new Error('chunk failed'); },
      loadCsvParser: async () => undefined,
      loadChartLibrary: async () => undefined,
    })).rejects.toThrow('chunk failed');
  });
});
