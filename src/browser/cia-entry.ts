/**
 * @module CIAEntry
 * @description Entry point for the CIA Intelligence Dashboard hub (dashboard/index.html).
 *
 * @intelligence CIA Intelligence Dashboard entry point — specialized orchestration for the advanced intelligence visualization platform consuming 19+ CIA product categories with electoral forecasting, coalition modeling, and risk quantification.
 *
 * @business Premium analytics product entry — the CIA Dashboard represents the advanced tier value proposition, differentiating Riksdagsmonitor from basic parliamentary data sites. Foundation for future freemium/enterprise subscription model with API access and custom dashboard capabilities.
 *
 * @marketing Technical differentiation showcase — the "intelligence dashboard" branding positions Riksdagsmonitor as a sophisticated political analysis platform rather than a basic data portal. Key content for B2B/B2G marketing, press demos, and conference presentations.
 *
 * U5 Step 17b (NFR2, AC1.7.1): this module imports no chart code, so the hub
 * paints before Chart.js (70 KB) and D3 (94 KB) load. After the first paint
 * it loads Chart.js for the framework section; the legacy CIA charts, with
 * D3, live in `cia/hub-charts.ts` and load when their section nears the
 * viewport (`cia/hub-loader.ts`).
 * */

import { initI18n } from './i18n/index.js';
import { initFrame } from './frame/index.js';
import { mountDashboard } from './dashboard-framework/mount.js';
import { hubView } from './dashboard-views/existing/hub.js';
import { startHub } from './cia/hub-loader.js';

void initFrame();

startHub({
  // The hub's framework section (U5, US4.1) reads its texts once, so it waits for i18n.
  ready: initI18n().catch((error: unknown) => console.error('i18n failed to load', error)),
  loadChartGlobals: async () => {
    const { registerChartGlobals } = await import('./shared/register-chart-globals.js');
    registerChartGlobals();
  },
  mountHub: () => mountDashboard(hubView),
  loadCharts: async () => {
    const { startHubCharts } = await import('./cia/hub-charts.js');
    startHubCharts();
  },
});
