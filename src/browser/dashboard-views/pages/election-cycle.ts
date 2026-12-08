/**
 * @module DashboardViews/Pages/ElectionCycle
 * @description Page entry of `dashboards/election-cycle.html` (US-0106 U13,
 * US12.1), run by the lazy loader in `main.ts` once the subscriber gate says
 * "subscribed". It draws the main view in the page's `[data-rm-dashboard]`
 * section and each "More charts" view in its own
 * `[data-rm-dashboard-view="<id>"]` section (AC12.1.3). It replaces the old
 * Election cycle module and its five dropped charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { DashboardView } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { electionCycleView } from '../existing/election-cycle.js';
import { electionCyclePartiesView } from '../existing/election-cycle-parties.js';
import { electionCycleTermsView } from '../existing/election-cycle-terms.js';

/** Draw `view` in its own "More charts" section; nothing when the page has none. */
async function mountMoreChart<D>(view: DashboardView<D>, options: FrameworkViewInitOptions): Promise<void> {
  const container = document.querySelector<HTMLElement>(`[data-rm-dashboard-view="${view.id}"]`);
  if (!container) {
    console.warn(`Dashboard ${view.id}: the page has no [data-rm-dashboard-view="${view.id}"] section`);
    return;
  }
  await renderDashboard(view, container, {
    text: (key, values) => t(key, values),
    lang: currentLanguage(),
    chartReady: options.chartReady,
  });
}

/** Draw the Election cycle views; the charts wait for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await Promise.all([
    mountDashboard(electionCycleView, options),
    mountMoreChart(electionCyclePartiesView, options),
    mountMoreChart(electionCycleTermsView, options),
  ]);
}
