/**
 * @module DashboardViews/Pages/CloseVotes
 * @description Page entry of `dashboards/close-votes.html` (U5, US5.2), run by
 * the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mountDashboard } from '../../dashboard-framework/mount.js';
import { closeVotesView } from '../close-votes.js';

/** Draw the "Closest votes" view. */
export async function init(): Promise<void> {
  await mountDashboard(closeVotesView);
}
