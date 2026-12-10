/**
 * @module DashboardViews/Pages/Parties
 * @description Page entry of `dashboards/parties.html` (US-0106 U8, US7.1),
 * run by the lazy loader in `main.ts` once the subscriber gate says
 * "subscribed". It draws the main view in the page's `[data-rm-dashboard]`
 * section and each of the 3 "More charts" views in its own
 * `[data-rm-dashboard-view="<id>"]` section (AC7.1.3). It replaces the old
 * Parties module and its four charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { DashboardView } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { partiesView } from '../existing/parties.js';
import { partiesGainingView } from '../existing/parties-gaining.js';
import { partiesHistoryView } from '../existing/parties-history.js';
import { partiesPresenceView } from '../existing/parties-presence.js';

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

/** Draw the Parties views; the charts wait for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await Promise.all([
    mountDashboard(partiesView, options),
    mountMoreChart(partiesHistoryView, options),
    mountMoreChart(partiesPresenceView, options),
    mountMoreChart(partiesGainingView, options),
  ]);
}
