/**
 * @module DashboardViews/Pages/Attendance
 * @description Page entry of `dashboards/attendance.html` (US-0106 U4,
 * US3.1, AC3.1.4), run by the lazy loader in `main.ts`. It draws the main
 * view in the page's `[data-rm-dashboard]` section and the two "More charts"
 * views in their own `[data-rm-dashboard-view]` sections: the member lookup
 * (`attendance-member`) and the year-by-year chart (`attendance-years`).
 * Earlier (U5) the page had the main view only, with the lookup under its
 * table.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { Translate } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { attendanceView } from '../attendance.js';
import { attendanceMemberView, renderMemberLookup } from '../attendance-member.js';
import { attendanceYearsView } from '../attendance-years.js';

/** The page's `[data-rm-dashboard-view="<id>"]` section, or `null` with a warning when it has none. */
function sectionFor(id: string): HTMLElement | null {
  const container = document.querySelector<HTMLElement>(`[data-rm-dashboard-view="${id}"]`);
  if (!container) console.warn(`Dashboard ${id}: the page has no [data-rm-dashboard-view="${id}"] section`);
  return container;
}

/** Draw the Attendance views; the charts wait for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  const text: Translate = (key, values) => t(key, values);
  const lang = currentLanguage();
  const years = sectionFor(attendanceYearsView.id);
  const member = sectionFor(attendanceMemberView.id);
  await Promise.all([
    mountDashboard(attendanceView, options),
    years ? renderDashboard(attendanceYearsView, years, { text, lang, chartReady: options.chartReady }) : null,
    member ? renderMemberLookup(member, { text, lang }) : null,
  ]);
}
