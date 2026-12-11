/**
 * @module DashboardViews/Pages/Risk
 * @description Page entry of `dashboards/risk.html` (US-0106 U17, US16.1),
 * run by the lazy loader in `main.ts` once the subscriber gate says
 * "subscribed". It draws the main view in the page's `[data-rm-dashboard]`
 * section and each of the 2 "More charts" views (warning kinds, risk levels)
 * in its own `[data-rm-dashboard-view="<id>"]` section (AC16.1.5). The
 * page's static explainer section needs no script. It replaces the old Risk
 * module, its heat map and its distribution chart.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { DashboardView } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { riskView } from '../existing/risk.js';
import { riskKindsView } from '../existing/risk-kinds.js';
import { riskLevelsView } from '../existing/risk-levels.js';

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

/** Draw the Risk views; the charts wait for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await Promise.all([
    mountDashboard(riskView, options),
    mountMoreChart(riskKindsView, options),
    mountMoreChart(riskLevelsView, options),
  ]);
}
