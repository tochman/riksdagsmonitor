/**
 * @module DashboardViews/Pages/AnomalyDetection
 * @description Page entry of `dashboards/anomaly-detection.html` (US-0106
 * U16, US15.1), run by the lazy loader in `main.ts` once the subscriber gate
 * says "subscribed". It draws the main view in the page's
 * `[data-rm-dashboard]` section and the "More charts" view in its own
 * `[data-rm-dashboard-view="anomaly-detection-timeline"]` section
 * (AC15.1.4). It replaces the old Anomaly detection module, its alert banner,
 * its filters and its dropped charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { DashboardView } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { anomalyDetectionView } from '../existing/anomaly-detection.js';
import { anomalyDetectionTimelineView } from '../existing/anomaly-detection-timeline.js';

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

/** Draw the Anomaly detection views; the charts wait for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await Promise.all([
    mountDashboard(anomalyDetectionView, options),
    mountMoreChart(anomalyDetectionTimelineView, options),
  ]);
}
