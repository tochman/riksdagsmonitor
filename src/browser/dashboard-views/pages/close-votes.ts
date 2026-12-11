/**
 * @module DashboardViews/Pages/CloseVotes
 * @description Page entry of `dashboards/close-votes.html` (US-0106 U5,
 * US4.1, AC4.1.4), run by the lazy loader in `main.ts`. It draws the main
 * view in the page's `[data-rm-dashboard]` section and the "More charts"
 * view, the close votes of each session (`close-votes-sessions`), in its own
 * `[data-rm-dashboard-view]` section. Earlier (U5) the page had the main
 * view only.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { Translate } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { closeVotesView } from '../close-votes.js';
import { closeVotesSessionsView } from '../close-votes-sessions.js';

/** The page's `[data-rm-dashboard-view="<id>"]` section, or `null` with a warning when it has none. */
function sectionFor(id: string): HTMLElement | null {
  const container = document.querySelector<HTMLElement>(`[data-rm-dashboard-view="${id}"]`);
  if (!container) console.warn(`Dashboard ${id}: the page has no [data-rm-dashboard-view="${id}"] section`);
  return container;
}

/** Draw the Close votes views; the charts wait for `options.chartReady` (Step 17b). */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  const text: Translate = (key, values) => t(key, values);
  const sessions = sectionFor(closeVotesSessionsView.id);
  await Promise.all([
    mountDashboard(closeVotesView, options),
    sessions ? renderDashboard(closeVotesSessionsView, sessions, { text, lang: currentLanguage(), chartReady: options.chartReady }) : null,
  ]);
}
