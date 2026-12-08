/**
 * @module Shared/RegisterGlobals
 * @description Imports Chart.js, D3.js, and Papa Parse as ES modules and registers them on globalThis.
 *
 * Dashboard modules access these libraries via `(globalThis as unknown as { Chart: { new(ctx: HTMLCanvasElement | CanvasRenderingContext2D | null, config: Record<string, unknown>): unknown; register(...items: unknown[]): void } }).Chart`,
 * `(globalThis as unknown as { d3: typeof import('d3') }).d3`, and `(globalThis as unknown as { Papa: { parse(input: string, config?: Record<string, unknown>): { data: string[][] } } }).Papa`. ES module side-effect
 * imports (`import 'chart.js/auto'`) do NOT set globals, so this module must be
 * imported before any dashboard module to ensure the globals are available at
 * module initialization time (when the importing module is first executed).
 *
 * @security No inline scripts — all library loading is programmatic via Vite bundling
 */

import { Chart } from 'chart.js/auto';
import * as d3 from 'd3';
import Papa from 'papaparse';
import type { Plugin } from 'chart.js';
import { valuesTablePlugin } from '../dashboard-framework/values-table.js';

// The framework views (U5) use `register-chart-globals.ts`, the same minus D3.
// This chunk keeps its own assignments: the post-build bundle check
// (`tests/dashboard-bundle-integrity.test.ts`) requires the hub's
// register-globals chunk itself to set Chart, d3 and Papa.
export function registerBrowserGlobals(): void {
  // Every chart the dashboards draw gets series patterns and a "Show the
  // values" table (U5, AC4.2.1, AC4.2.2), also charts made with `new Chart`.
  if (!Chart.registry.plugins.get(valuesTablePlugin.id)) {
    Chart.register(valuesTablePlugin as unknown as Plugin);
  }
  (globalThis as Record<string, unknown>).Chart = Chart;
  (globalThis as Record<string, unknown>).d3 = d3;
  (globalThis as Record<string, unknown>).Papa = Papa;
}

// Optional Chart.js plugins must be imported explicitly by applications that
// need them. Do not dynamically import `chartjs-plugin-annotation` here:
// bundlers such as Vite/Rollup/Webpack will still try to resolve the module
// at build time and fail when the optional dependency is not installed.
//
// To enable annotations, import `chartjs-plugin-annotation` in the consuming
// entry point before creating charts that use annotation configuration.
