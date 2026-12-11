/**
 * @module DashboardViews/Pages/SeasonalPatterns
 * @description Page entry of `dashboards/seasonal-patterns.html` (US-0106
 * U15, US14.1), run by the lazy loader in `main.ts` once the subscriber gate
 * says "subscribed". It draws the main view in the page's
 * `[data-rm-dashboard]` section. The page has no "More charts": the board's
 * one (the busiest weeks) cannot be built from the data. It replaces the old
 * Seasonal patterns module, its filters and its five dropped charts
 * (AC14.1.3).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { seasonalPatternsView } from '../existing/seasonal-patterns.js';

/** Draw the Seasonal patterns view; the chart waits for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await mountDashboard(seasonalPatternsView, options);
}
