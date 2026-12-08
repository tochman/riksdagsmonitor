/**
 * @module DashboardViews/Pages/CloseVotes
 * @description Page entry of `dashboards/close-votes.html` (U5, US5.2), run by
 * the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { closeVotesView } from '../close-votes.js';

/** Draw the "Closest votes" view; the chart waits for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await mountDashboard(closeVotesView, options);
}
