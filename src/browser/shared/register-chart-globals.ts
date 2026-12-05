/**
 * @module Shared/RegisterChartGlobals
 * @description Registers Chart.js (with the framework's values-table plugin)
 * and Papa Parse on `globalThis`, without D3. The four views built on the
 * shared dashboard framework (U5) draw only with Chart.js, so they load this
 * instead of `register-globals.ts` and skip the 94 KB D3 chunk (Step 17a,
 * Lighthouse 90). The legacy dashboards keep `registerBrowserGlobals`, which
 * sets the same two and D3.
 *
 * @security No inline scripts — all library loading is programmatic via Vite bundling
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { Chart } from 'chart.js/auto';
import Papa from 'papaparse';
import type { Plugin } from 'chart.js';
import { valuesTablePlugin } from '../dashboard-framework/values-table.js';

/** Set `globalThis.Chart` and `globalThis.Papa`; safe to call more than once. */
export function registerChartGlobals(): void {
  // Every chart the dashboards draw gets series patterns and a "Show the
  // values" table (U5, AC4.2.1, AC4.2.2), also charts made with `new Chart`.
  if (!Chart.registry.plugins.get(valuesTablePlugin.id)) {
    Chart.register(valuesTablePlugin as unknown as Plugin);
  }
  (globalThis as Record<string, unknown>).Chart = Chart;
  (globalThis as Record<string, unknown>).Papa = Papa;
}
