/**
 * @module DashboardViews/Pages/Attendance
 * @description Page entry of `dashboards/attendance.html` (U5, US5.3), run by
 * the lazy loader in `main.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { attendanceView } from '../attendance.js';

/** Draw the "Attendance" view; the chart waits for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await mountDashboard(attendanceView, options);
}
