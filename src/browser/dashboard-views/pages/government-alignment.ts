/**
 * @module DashboardViews/Pages/GovernmentAlignment
 * @description Page entry of `dashboards/government-alignment.html` (U5,
 * US5.1), run by the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { governmentAlignmentView } from '../government-alignment.js';

/** Draw the "Votes with the government" view; the chart waits for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await mountDashboard(governmentAlignmentView, options);
}
