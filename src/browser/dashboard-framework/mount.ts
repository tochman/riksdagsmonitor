/**
 * @module DashboardFramework/Mount
 * @description Puts a view on its page (U5). The framework section is the
 * page's `[data-rm-dashboard]` element; texts come from i18next, which
 * `main.ts` has initialised before any dashboard loads, and numbers follow the
 * interface language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { renderDashboard, type DashboardHandle, type RenderOptions } from './render.js';
import type { DashboardView } from './types.js';

/** Settings for {@link mountDashboard}; text and language default to the page's. */
export type MountOptions = Partial<RenderOptions>;

/**
 * Start the framework section of an existing dashboard, then draw the page's
 * other charts with `drawCharts`, and wait for both (U5). The framework
 * section is drawn even when the other charts fail; their failure is passed on.
 */
export async function mountWithCharts<D>(
  view: DashboardView<D>,
  drawCharts: () => Promise<void>,
  options: MountOptions = {},
): Promise<void> {
  const framework = mountDashboard(view, options);
  try {
    await drawCharts();
  } finally {
    await framework;
  }
}

/** Render `view` into the page's dashboard section; `null` when the page has none. */
export async function mountDashboard<D>(view: DashboardView<D>, options: MountOptions = {}): Promise<DashboardHandle | null> {
  const container = document.querySelector<HTMLElement>('[data-rm-dashboard]');
  if (!container) {
    console.warn(`Dashboard ${view.id}: the page has no [data-rm-dashboard] section`);
    return null;
  }
  return renderDashboard(view, container, {
    ...options,
    text: options.text ?? ((key, values) => t(key, values)),
    lang: options.lang ?? currentLanguage(),
  });
}
