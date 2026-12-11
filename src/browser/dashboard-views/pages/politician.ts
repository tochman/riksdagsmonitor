/**
 * @module DashboardViews/Pages/Politician
 * @description Page entry of `politician-dashboard.html` (US-0106 U12,
 * US11.1), run by the lazy loader in `main.ts` once the subscriber gate says
 * "subscribed". It draws the main view in the page's `[data-rm-dashboard]`
 * section, each of the 2 band charts in its own
 * `[data-rm-dashboard-view="<id>"]` section, and the member lookup in its
 * section (AC11.1.5). It replaces the old Politician module and its demo
 * charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { FrameworkViewInitOptions } from '../../dashboard-framework/lazy-view.js';
import { mountDashboard } from '../../dashboard-framework/mount.js';
import { renderDashboard } from '../../dashboard-framework/render.js';
import type { DashboardView } from '../../dashboard-framework/types.js';
import { currentLanguage, t } from '../../i18n/index.js';
import { politicianView } from '../existing/politician.js';
import { politicianDocumentsView } from '../existing/politician-documents.js';
import { politicianExperienceView } from '../existing/politician-experience.js';
import { renderPoliticianLookup } from '../existing/politician-lookup.js';

const LOOKUP_ID = 'politician-lookup';

/** The page's `[data-rm-dashboard-view="<id>"]` section, or `null` with a warning when it has none. */
function sectionOf(id: string): HTMLElement | null {
  const container = document.querySelector<HTMLElement>(`[data-rm-dashboard-view="${id}"]`);
  if (!container) console.warn(`Dashboard ${id}: the page has no [data-rm-dashboard-view="${id}"] section`);
  return container;
}

/** Draw `view` in its own "More charts" section; nothing when the page has none. */
async function mountMoreChart<D>(view: DashboardView<D>, options: FrameworkViewInitOptions): Promise<void> {
  const container = sectionOf(view.id);
  if (!container) return;
  await renderDashboard(view, container, {
    text: (key, values) => t(key, values),
    lang: currentLanguage(),
    chartReady: options.chartReady,
  });
}

/** Draw the member lookup in its section; nothing when the page has none. */
async function mountLookup(): Promise<void> {
  const container = sectionOf(LOOKUP_ID);
  if (!container) return;
  await renderPoliticianLookup(container, { text: (key, values) => t(key, values), lang: currentLanguage() });
}

/** Draw the Politician views; the charts wait for `options.chartReady`. */
export async function init(options: FrameworkViewInitOptions = {}): Promise<void> {
  await Promise.all([
    mountDashboard(politicianView, options),
    mountMoreChart(politicianDocumentsView, options),
    mountLookup(),
    mountMoreChart(politicianExperienceView, options),
  ]);
}
