/**
 * @module DashboardViews/Pages/CommitteeWorkload
 * @description Page entry of `dashboards/committee-workload.html` (U5, US5.4),
 * run by the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mountDashboard } from '../../dashboard-framework/mount.js';
import { committeeWorkloadView } from '../committee-workload.js';

/** Draw the "Committee workload" view. */
export async function init(): Promise<void> {
  await mountDashboard(committeeWorkloadView);
}
