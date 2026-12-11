/**
 * @module Main
 * @description Single entry point for main Riksdagsmonitor pages (index*.html).
 * Replaces 18 individual script tags with one module import.
 *
 * All chart-heavy dashboards are lazy-loaded via IntersectionObserver so that
 * Chart.js (~200 KB), D3 (~250 KB), and PapaParse (~50 KB) are only downloaded
 * when the user scrolls their containing section into view. On the 10
 * subscriber dashboards the container is handed to the lazy loader only
 * after the subscriber gate says "subscribed" ({@link startDashboards},
 * US-0405 U5, ADR-002). The hero stat strip and its eager stats request are
 * gone with the dashboard banners (U5).
 *
 * @intelligence Central intelligence platform orchestrator — coordinates 12 analytical dashboards covering OSINT data acquisition, political risk assessment, coalition dynamics, electoral forecasting, and behavioral anomaly detection across 349 Swedish MPs and 8 parties.
 *
 * @business Core platform entry point delivering the primary user value proposition: comprehensive political transparency as a service. Each successfully loaded dashboard directly increases user engagement time (target: 8+ min average session), driving conversion from casual visitors to regular users and API subscribers.
 *
 * @marketing Landing page intelligence showcase — first impression for all 5 target audiences (citizens, journalists, researchers, NGOs, corporations). Each dashboard module is a demonstrable feature for content marketing, social media screenshots, and press coverage. Supports 14-language SEO via separate index files.
 * */

// ─── UI Components ───────────────────────────────────────────────────────────
import { initBackToTop } from './ui/back-to-top.js';
import { initI18n } from './i18n/index.js';
import { initFrame } from './frame/index.js';
import { initHome } from './home/index.js';

// ─── Lazy Loading ─────────────────────────────────────────────────────────────
import { initLazyDashboards, DEFAULT_ROOT_MARGIN, DEFAULT_THRESHOLD, HOMEPAGE_ROOT_MARGIN } from './lazy-loader.js';
import type { LazyDashboard } from './lazy-loader.js';

// ─── Subscriber gate (U6) ─────────────────────────────────────────────────────
import type { BillingFetch } from './billing/api.js';
import { initDashboardGate, type GateOutcome } from './dashboards/gate.js';
import type { UiLanguage } from './i18n/languages.js';

import { logger } from './shared/logger.js';
import { loadFrameworkView as startFrameworkView, type FrameworkViewModule } from './dashboard-framework/lazy-view.js';

// ─── Lazy Dashboard Helper ────────────────────────────────────────────────────
// Loads register-globals (Chart.js, D3, PapaParse — cached after first call)
// then imports and runs a dashboard's init().
async function loadDashboard(
  moduleLoader: () => Promise<{ init: () => Promise<void> }>,
): Promise<void> {
  const { registerBrowserGlobals } = await import('./shared/register-globals.js');
  registerBrowserGlobals();
  const { init } = await moduleLoader();
  await init();
}

// The views on the shared dashboard framework (U5) draw only with Chart.js,
// so they register Chart.js and PapaParse without D3 (Step 17a). The view
// starts once its module and PapaParse are there; Chart.js loads alongside
// and the view draws its chart when it arrives (Step 17b).
function loadFrameworkView(moduleLoader: () => Promise<FrameworkViewModule>): Promise<void> {
  return startFrameworkView({
    loadModule: moduleLoader,
    loadCsvParser: () => import('./shared/register-papa-global.js').then(({ registerPapaGlobal }) => registerPapaGlobal()),
    loadChartLibrary: () =>
      import('./shared/register-chart-globals.js').then(({ registerChartGlobals }) => registerChartGlobals()),
  });
}

// ─── Lazy Dashboard Registry ─────────────────────────────────────────────────
// Each entry triggers a dynamic import() only when the container scrolls into view.
const LAZY_DASHBOARDS: LazyDashboard[] = [
  {
    containerId: 'coalition-status',
    loader: () => loadDashboard(() => import('./dashboards/coalition-loader.js')),
  },
  {
    // US-0106 U13: the main view and its 2 "More charts" views, all on the framework.
    containerId: 'election-cycle-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/election-cycle.js')),
  },
  {
    // US-0106 U8: the main view and its 3 "More charts" views, all on the framework.
    containerId: 'party-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/parties.js')),
  },
  {
    // US-0106 U10: the main view and its 2 "More charts" views, all on the framework.
    containerId: 'committee-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/committees.js')),
  },
  {
    // US-0106 U9: the main view and its 2 "More charts" views, all on the framework.
    containerId: 'coalition-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/coalitions.js')),
  },
  {
    // US-0106 U15: the main view on the framework; the page has no "More charts".
    containerId: 'seasonal-patterns-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/seasonal-patterns.js')),
  },
  {
    // US-0106 U14: the main view and its "More charts" view, all on the framework.
    containerId: 'pre-election-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/pre-election.js')),
  },
  {
    // US-0106 U16: the main view and its "More charts" view, all on the framework.
    containerId: 'anomaly-detection-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/anomaly-detection.js')),
  },
  {
    // US-0106 U11: the main view and its 2 "More charts" views, all on the framework.
    containerId: 'ministry-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/ministers.js')),
  },
  {
    // US-0106 U17: the main view and its 2 "More charts" views, all on the framework.
    containerId: 'risk-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/risk.js')),
  },
  {
    // US-0106 U12: the main view, its 2 band charts and the member lookup, all on the framework.
    containerId: 'politician-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/politician.js')),
  },
  // The four views built on the shared dashboard framework (U5).
  {
    containerId: 'government-alignment-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/government-alignment.js')),
  },
  {
    containerId: 'close-votes-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/close-votes.js')),
  },
  {
    containerId: 'attendance-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/attendance.js')),
  },
  {
    containerId: 'committee-workload-dashboard',
    loader: () => loadFrameworkView(() => import('./dashboard-views/pages/committee-workload.js')),
  },
  // The billing pages (U6): no chart libraries, only their own module.
  {
    containerId: 'billing-subscribe',
    loader: () => import('./billing/subscribe.js').then(({ init }) => init()),
  },
  {
    containerId: 'billing-account',
    loader: () => import('./billing/account.js').then(({ init }) => init()),
  },
  // The members' area and the sign-in page (U8): their own modules only.
  {
    containerId: 'members-hub',
    loader: () => import('./members/hub.js').then(({ init }) => init()),
  },
  {
    containerId: 'members-voting-history',
    loader: () => import('./members/voting-history.js').then(({ init }) => init()),
  },
  {
    containerId: 'members-forecasts',
    loader: () => import('./members/forecasts.js').then(({ init }) => init()),
  },
  {
    containerId: 'members-briefings',
    loader: () => import('./members/briefings.js').then(({ init }) => init()),
  },
  {
    containerId: 'members-saved-searches',
    loader: () => import('./members/saved-searches.js').then(({ init }) => init()),
  },
  {
    containerId: 'sign-in',
    loader: () => import('./sign-in/sign-in.js').then(({ init }) => init()),
  },
  // The profile pages (US-0106 U2): the dates in the free basics follow the
  // interface language; ProfileView sits inside the gate, so it loads only
  // for subscribers.
  {
    containerId: 'profile-basics',
    loader: () => import('./profiles/page.js').then(({ initBasics }) => initBasics()),
  },
  {
    containerId: 'profile-view',
    loader: () => import('./profiles/page.js').then(({ init }) => init()),
  },
];

// ─── Dashboard start-up behind the gate (U5, ADR-002) ───────────────────────

// Module-level references prevent the IntersectionObservers from being
// garbage-collected after start-up returns.
const lazyObservers: IntersectionObserver[] = [];

function keepObserver(observer: IntersectionObserver | undefined): void {
  if (observer) lazyObservers.push(observer);
}

/** What {@link startDashboards} needs; every field has a production default. */
export interface DashboardStartOptions {
  /** Where to look for the gate and the containers; `document` by default. */
  readonly root?: ParentNode;
  /** The lazy dashboards; the page registry by default. */
  readonly dashboards?: readonly LazyDashboard[];
  /** The lazy loader; {@link initLazyDashboards} by default. */
  readonly lazyLoad?: (dashboards: LazyDashboard[], options: IntersectionObserverInit) => IntersectionObserver | undefined;
  /** The lazy loader's observer options. */
  readonly lazyOptions?: IntersectionObserverInit;
  /** The `fetch` the gate's status request uses; the browser's own by default. */
  readonly fetchFn?: BillingFetch;
  /** The interface language; the page's by default. */
  readonly language?: UiLanguage;
  /** The page address; `window.location` by default. */
  readonly location?: { readonly pathname: string; readonly search: string };
}

/**
 * Hand the page's dashboards to the lazy loader. On a page with a
 * `[data-rm-gate]` section (the 10 subscriber dashboards), the containers
 * inside its `[data-rm-gate-dashboard]` area are handed over only when U6's
 * gate says "subscribed", so no chart code or chart data loads before then;
 * every other container is handed over at once, as before. Pages with no
 * gate (free dashboards, the hub, the homepage) make no status request.
 * Resolves with the gate's outcome, `'none'` when the page has no gate.
 */
export async function startDashboards(options: DashboardStartOptions = {}): Promise<GateOutcome> {
  const root = options.root ?? document;
  const dashboards = [...(options.dashboards ?? LAZY_DASHBOARDS)];
  const lazyLoad = options.lazyLoad ?? initLazyDashboards;
  const lazyOptions = options.lazyOptions ?? { rootMargin: DEFAULT_ROOT_MARGIN, threshold: DEFAULT_THRESHOLD };

  const handOver = (entries: LazyDashboard[]): void => {
    if (entries.length > 0) keepObserver(lazyLoad(entries, lazyOptions));
  };

  const area = root.querySelector('[data-rm-gate]')?.querySelector('[data-rm-gate-dashboard]') ?? null;
  if (!area) {
    handOver(dashboards);
    return 'none';
  }

  const gated = dashboards.filter(({ containerId }) => area.querySelector(`[id="${containerId}"]`) !== null);
  handOver(dashboards.filter((entry) => !gated.includes(entry)));
  return initDashboardGate(root, {
    fetchFn: options.fetchFn,
    language: options.language,
    location: options.location,
    mount: () => handOver(gated),
  });
}

// ─── Initialization ─────────────────────────────────────────────────────────

async function initAll(): Promise<void> {
  logger.info('Riksdagsmonitor initializing...');
  const start = performance.now();

  initBackToTop();
  // The frame's theme switch and signed-in state (does not wait for i18n).
  void initFrame();
  // Translate the page before dashboards render (they read the language once).
  await initI18n().catch((error: unknown) => logger.error('i18n failed to load', error));
  // The Direction A homepage (U4): "This week" for the interface language
  // and the search box. Does nothing on other pages.
  initHome();

  // Pages dedicated to a single dashboard (`/dashboards/<slug>.html`,
  // `/politician-dashboard*.html`) need the generous 2000 px pre-fetch
  // margin so the lone below-fold container always intersects without
  // user scroll.  Multi-section pages such as `index*.html` must NOT
  // use that margin — `#coalition-status` would otherwise pre-fetch
  // ≈ 6 MiB of CSV on every visit, driving Lighthouse Performance to 4.
  // See {@link HOMEPAGE_ROOT_MARGIN} for the full root-cause analysis.
  const pathname =
    typeof window !== 'undefined' && window.location
      ? window.location.pathname
      : '';
  const isSingleDashboardPage =
    /^\/(dashboards\/|politician-dashboard)/.test(pathname);
  const rootMargin = isSingleDashboardPage
    ? DEFAULT_ROOT_MARGIN
    : HOMEPAGE_ROOT_MARGIN;

  // Subscriber dashboards wait on the gate; the rest load as before. The
  // gate's status request does not hold up the rest of start-up.
  startDashboards({ lazyOptions: { rootMargin, threshold: DEFAULT_THRESHOLD } }).catch((error: unknown) =>
    logger.error('Dashboard gate failed', error),
  );

  const elapsed = (performance.now() - start).toFixed(0);
  logger.info(`Core initialized in ${elapsed}ms — ${LAZY_DASHBOARDS.length} dashboards pending lazy load`);
}

// Wait for DOM then initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void initAll());
} else {
  void initAll();
}

// ─── Service Worker Registration ─────────────────────────────────────────────
// Registers /sw.js to enable PWA install + offline read-only access.
//
// HTML navigations use `networkFirst` (see public/sw.js) so every
// page already shows the latest content without intervention. Cache
// settings ensure freshness on every navigation — no popup or
// auto-reload is needed. The SW silently activates new versions.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        logger.info('[SW] Registered:', reg.scope);

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => { /* ignore offline */ });
          }
        });

        reg.update().catch(() => { /* ignore offline */ });

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch((err) => logger.warn('[SW] Registration failed:', err));
  });
}

/**
 * Deprecated localization helpers retained for backward compatibility with
 * `tests/sw-update-toast-labels.test.ts`. The SW update toast and the
 * auto-reload behavior they supported have been removed; the network-first
 * caching strategy in `public/sw.js` ensures fresh content on every
 * navigation without user intervention.
 */

/** @deprecated Labels previously used by the SW update toast. Retained for test backward compat. */
interface UpdateToastLabels {
  readonly lang: string;
  readonly message: string;
  readonly reload: string;
  readonly dismiss: string;
}

/**
 * Toast strings localized for the 14 site languages.
 * @deprecated Toast no longer shown. Retained for test backward compat.
 */
export const SW_UPDATE_TOAST_LABELS: Readonly<Record<string, UpdateToastLabels>> = {
  en: { lang: 'en', message: 'New content available', reload: 'Reload', dismiss: 'Dismiss' },
  sv: { lang: 'sv', message: 'Nytt innehåll tillgängligt', reload: 'Ladda om', dismiss: 'Stäng' },
  da: { lang: 'da', message: 'Nyt indhold tilgængeligt', reload: 'Genindlæs', dismiss: 'Luk' },
  no: { lang: 'no', message: 'Nytt innhold tilgjengelig', reload: 'Last på nytt', dismiss: 'Lukk' },
  nb: { lang: 'nb', message: 'Nytt innhold tilgjengelig', reload: 'Last på nytt', dismiss: 'Lukk' },
  fi: { lang: 'fi', message: 'Uutta sisältöä saatavilla', reload: 'Lataa uudelleen', dismiss: 'Sulje' },
  de: { lang: 'de', message: 'Neue Inhalte verfügbar', reload: 'Neu laden', dismiss: 'Schließen' },
  fr: { lang: 'fr', message: 'Nouveau contenu disponible', reload: 'Recharger', dismiss: 'Fermer' },
  es: { lang: 'es', message: 'Nuevo contenido disponible', reload: 'Recargar', dismiss: 'Cerrar' },
  nl: { lang: 'nl', message: 'Nieuwe inhoud beschikbaar', reload: 'Opnieuw laden', dismiss: 'Sluiten' },
  ar: { lang: 'ar', message: 'محتوى جديد متاح', reload: 'إعادة التحميل', dismiss: 'إغلاق' },
  he: { lang: 'he', message: 'תוכן חדש זמין', reload: 'טען מחדש', dismiss: 'סגור' },
  ja: { lang: 'ja', message: '新しいコンテンツがあります', reload: '再読み込み', dismiss: '閉じる' },
  ko: { lang: 'ko', message: '새 콘텐츠를 사용할 수 있습니다', reload: '새로고침', dismiss: '닫기' },
  zh: { lang: 'zh', message: '有新内容可用', reload: '重新加载', dismiss: '关闭' },
};

/**
 * Resolve the toast labels for a given `<html lang>` value.
 * @deprecated Toast no longer shown. Retained for test backward compat.
 */
export function getUpdateToastLabels(lang: string): UpdateToastLabels {
  const primary = (lang || 'en').toLowerCase().split(/[-_]/)[0] ?? 'en';
  return SW_UPDATE_TOAST_LABELS[primary] ?? SW_UPDATE_TOAST_LABELS.en!;
}
