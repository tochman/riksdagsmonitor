/**
 * @module DashboardViews/Pages/CommitteeWorkload
 * @description Page entry of `dashboards/committee-workload.html` (U5, US5.4),
 * run by the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { committeeWorkloadView } from '../committee-workload.js';

/** Draw the "Committee workload" view; the chart waits for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await mountDashboard(committeeWorkloadView, options);
}
