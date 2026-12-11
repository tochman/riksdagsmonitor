# Component Inventory: riksdagsmonitor

Each H3 heading is a canonical component name. The scope block in `reverse-engineering-timestamp.md` uses the same names. Sizes are line counts at commit `7013442c`, except entries marked *(2026-12-06)*, which come from the focused scan at commit `418d9609` (intent `design-overhaul`), and entries marked *(2026-12-08)*, which come from the focused scan at commit `5e114186` (intent `dashboard-value-review`). External library versions are in `technology-stack.md`.

## Browser (runtime in the visitor's browser)

### Browser Shared Library
- **Paths**: `src/browser/shared/` (13 files, about 1.5k lines)
- **Responsibility**: theme colours and breakpoints, logger, DOM helpers (loading, empty, and error overlays), resilient data loader (retry, fallback URLs, `localStorage` cache), safe storage, fallback UI, error boundary, Chart.js factory, registration of the Chart, D3, and PapaParse globals.
- **Depends on**: Chart.js, D3, PapaParse (as globals or peer dependencies).
- **Used by**: Homepage Dashboards, CIA Data Library, CIA Intelligence Dashboard Entry. Published as the npm package root. *(2026-12-08)* Also used by Dashboard Framework and Views (`loadCSV`, `createDataSource`) and by the summaries builder (`shared/analytics/`).

### CIA Data Library
- **Paths**: `src/browser/cia/` with `cia/loaders/` (21 files, about 4.3k lines)
- **Responsibility**: CSV source map and contracts for CIA exports, CSV parsing and validation, panel loaders (overview, parties, top-10, voting, committees, election, ministries, demographics, documents, risk), the `CIADataLoader` facade, `CIADashboardRenderer` visualisations, election predictions, dashboard i18n (14 languages).
- **Depends on**: Browser Shared Library, `cia-data/` CSVs (same-origin) with a GitHub raw fallback.
- **Notes *(2026-12-08)***: `csv-contracts.ts` (501 lines) holds 29 column contracts for the older dashboards' CSVs, grouped by dashboard slug (`parties` 5, `coalitions` 3, `committees` 2, `election-cycle` 4, `seasonal-patterns` 1, `pre-election` 2, `anomaly-detection` 1, `ministers` 8, `risk` 1, `cia-hub` 2). The four free views' summaries and several sources the framework views read have no contract. Enforced by `tests/cia-csv-contracts.test.ts`, the runtime `csv-validator.ts` and `cypress/e2e/dashboards-per-chart/csv-contracts.cy.js`.

### Homepage Dashboards
- **Paths**: `src/browser/main.ts`, `src/browser/lazy-loader.ts`, `src/browser/dashboards/` (12 files, about 10.0k lines), `src/browser/ui/back-to-top.ts`
- **Responsibility**: the entry point for `index*.html`, `dashboards/*.html`, and `politician-dashboard*.html`. Eager hero stats (`stats-loader.ts`) plus 11 lazily loaded dashboards: coalition status, election cycle, party, committees, coalition and voting, seasonal patterns, pre-election, anomaly detection, ministry, risk, politician.
- **Update *(2026-12-06)***: the homepage no longer holds dashboards (see Direction A Homepage). `main.ts` is now the entry for `index.html`, the 13 `dashboards/*.html`, `politician-dashboard.html` and the billing, sign-in and members pages. It starts the frame, i18next and the homepage module, then lazily loads by container id: the 11 older dashboards (with Chart.js, D3 and PapaParse), the 4 framework views (Chart.js and PapaParse only, through `dashboard-framework/lazy-view.ts`), and the billing, sign-in and members modules (no chart libraries).
- **Update *(2026-12-08)***: the name is historical. This component is now the page entry and lazy registry only (`main.ts`, 357 lines, with `startDashboards`, which runs the subscriber gate before handing gated containers to the lazy loader). The dashboard modules in `src/browser/dashboards/` are described under Dashboard Chart Modules and the gate under Subscriber Access Gates.
- **Depends on**: Browser Shared Library, CIA Data Library (some loaders), `cia-data/`.
- **Notes**: the largest files are `ministry-dashboard.ts` (1,292), `party-dashboard.ts` (1,212), `anomaly-detection.ts` (1,199), and `committees-dashboard.ts` (1,088).

### CIA Intelligence Dashboard Entry
- **Paths**: `src/browser/cia-entry.ts`, `src/browser/cia/dashboard-init.ts`, `src/browser/shared/register-globals-bootstrap.ts`
- **Responsibility**: the entry point for `dashboard/index*.html`. Registers the globals before the CIA modules evaluate (import-order contract, tested by `cia-dashboard-entry-contract.test.ts`), then starts the CIA dashboard.
- **Update *(2026-12-08)***: `cia-entry.ts` now imports no chart code: it starts the frame, mounts the hub's framework section (`hubView`) after i18n, and loads the older hub charts (`cia/hub-charts.ts`, with D3) through `cia/hub-loader.ts` when their section nears the viewport.
- **Depends on**: CIA Data Library, Browser Shared Library.

### Classic Browser Scripts
- **Paths**: `js/theme-init.js`, `js/theme-toggle.js`, `js/back-to-top.js`, `js/chart-init.js`, `public/js/` (byte-identical copies of two of those), `public/sw.js` (service worker, 236 lines)
- **Responsibility**: theme bootstrap without flash, theme toggle, back-to-top, Chart.js init for legacy translated articles (with the vendored Chart.js 4.4.1 UMD bundle in `js/lib/`), and offline caching with a build-id stamp.
- **Depends on**: vendored libraries in `js/lib/`.

### Static Site Pages
- **Paths *(2026-12-06)***: `index.html`, `politician-dashboard.html`, `dashboard/index.html` with `dashboard/styles.css` (856 lines), `dashboards/*.html` (13: anomaly-detection, attendance, close-votes, coalitions, committee-workload, committees, election-cycle, government-alignment, ministers, parties, pre-election, risk, seasonal-patterns), `images/`, `public/`, `manifest.json`. The stylesheets are now their own components (Direction A Design Foundation, Legacy Site Stylesheet).
- **Responsibility**: the hand-maintained page shells, one file per URL since 2026-12-04 (the 14 per-language copies and `scripts/build-dashboard-pages.py` output are gone). Each has the Direction A frame (rewritten by `normalize-static-html-chrome`), `<body class="rm-article-body …">`, the language head script and `?lang=` alternates. The dashboard pages use `<main class="rm-page rm-page--dashboard">`; the hub mixes the framework section with older classes (`section-heading`, `metric-card`, `chart-section`, `dashboard-tile`). Every page except the homepage has the `hero-banner` image under the header. `politician-dashboard.html` was outside the 2026-12-06 scan.
- **Update *(2026-12-08)***: the dashboard pages and the hub are now described in detail under Dashboard Pages and Hub. `dashboard/styles.css` is 405 lines at `5e114186`.
- **Depends on**: Shared Page Frame, Interface Translation Layer, Homepage Dashboards, CIA Intelligence Dashboard Entry, Direction A Design Foundation, Legacy Site Stylesheet.

### Dashboard Pages and Hub
- **Paths *(2026-12-08)***: `dashboards/*.html` (13: 4 free pages of 185 lines each, 9 subscriber pages of 285 to 351 lines), `politician-dashboard.html` (348), `dashboard/index.html` (368), `dashboard/styles.css` (405)
- **Responsibility**: the 14 dashboard pages and the hub. Every dashboard page has, in `main.rm-page--dashboard`, a back link to the hub, the `h1.rm-dashboard-name` and `p.rm-dashboard-summary` (texts `dashboardHub.names.*`, `dashboardHub.shows.*`), a framework section `section.rm-dashboard[data-rm-dashboard]` with a static `h2[data-rm-part="heading"]` (`data-testid="dashboard-finding"`) and a loading line, and "More dashboards" links (`data-rm-dashboard-slug`). Free pages (attendance, close-votes, government-alignment, committee-workload) have no gate and no "More charts". Subscriber pages wrap the content in `section.rm-gate[data-rm-gate="<slug>"]` with the gate parts (`data-rm-gate-heading|status|notice|sign-in|dashboard|offer|free`), keep the older module's container under an `h2.rm-more-charts` with canvases titled in the old style (for example "Effectiveness Trends (1990-2026)"), and end the gate with "What you get with this dashboard". `politician-dashboard.html` also opens with a `role="alert"` "Work In Progress - Demo Data" banner. The hub lists the 14 dashboards in hub order in a table with Access (`data-rm-access="free|subscribers"`, lock icon), then the hub framework section ("Seats in the Riksdag") and the older CIA sections.
- **Depends on**: Subscriber Access Gates, Dashboard Framework and Views, Dashboard Chart Modules, Shared Page Frame, Interface Translation Layer, Direction A Design Foundation.
- **Notes**: page `<meta name="description">` and `og:` texts still carry the old marketing copy ("50+ years of CIA platform data"). Guarded by `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-direction-a.test.ts`, `dashboard-hub-direction-a.test.ts`, `dashboard-gate-page.test.ts`, `cypress/e2e/dashboard-page.cy.js`, `dashboards-direction-a.cy.js`, `all-dashboards.cy.js`.

### Subscriber Access Gates
- **Paths *(2026-12-08)***: `src/browser/dashboards/access-policy.ts` (73), `src/browser/dashboards/gate.ts` (264), `src/browser/members/access.ts` (131), `src/browser/members/gate.ts` (135); the gate start-up in `src/browser/main.ts` (`startDashboards`)
- **Responsibility**: who may use what. `DASHBOARD_ACCESS` is the one frozen list of the 14 slugs, tiers (`free` or `subscribers`) and container ids; `tierOf` throws for an unknown slug. `initDashboardGate` runs the dashboard gate: `checking`, then `subscribed` (mount once; back from sign-in it skips the cache, drops `?rm-gate=signed-in` and focuses the `h1`), `for-subscribers` (notice, Subscribe button, Sign in link back to the page, links to the free dashboards joined with `Intl.ListFormat`), `ended` (Renew) or `unavailable` (`role="alert"`). `readAccess` maps `GET /api/subscription-status` to `subscribed | no-subscription | ended | signed-out | unavailable` and caches all but `unavailable` for 5 minutes in `sessionStorage` (`rm.access.v1`). `members/gate.ts` is the server-enforced gate of the members' pages: content stays hidden until `/api/members-file` or `/api/members-briefings` answers 200; 401 and 403 become sign-in, session-ended or renew notices.
- **Depends on**: `src/browser/billing/api.ts` (`fetchStatus`, `showNotice`, `signInHref`, `SUBSCRIBE_PATH`), Interface Translation Layer (`dashboardGate.*`, `members.gate.*`), the account API (`supabase/functions/`, not analyzed).
- **Notes**: the dashboard gate is a product gate, not data protection (the CSVs stay public). Unit tests: `tests/public-pages/dashboard-gate.test.ts`, `dashboard-gate-wiring.test.ts`, `dashboard-gate-texts.test.ts`, `dashboard-access-policy.test.ts`, `members-access.test.ts`, `tests/members/gate.test.ts`. `src/browser/dashboards/**` is excluded from coverage, so the gate's tests do not count toward the floor.

### Dashboard Framework and Views
- **Paths**: `src/browser/dashboard-framework/` (10 files), `src/browser/dashboard-views/` (23 files), `src/browser/shared/analytics/`, `styles/foundation/dashboard.css`
- **Responsibility** *(headers skimmed 2026-12-06)*: the shared dashboard section in a fixed order (finding, period control, key figures, main chart with "What this shows", values table, CSV download) used by the 4 new views and the hub; summaries of the 14 MB ballot export are prebuilt into `cia-data/summaries/`. Chart colours come from `src/browser/shared/theme.ts`.
- **Paths and sizes *(2026-12-08)***: `dashboard-framework/` 1,347 lines (`render.ts` 392, `chart.ts` 260, `values-table.ts` 142, `types.ts` 134, `periods.ts` 133, `model.ts` 95, `load.ts` 62, `mount.ts` 49, `lazy-view.ts` 45, `index.ts` 35); `dashboard-views/` 1,651 lines (4 new views, `summaries.ts` 277, `shared.ts` 62, `index.ts` 12, `existing/` 12 files with 788 lines, `pages/` 4 entries).
- **Responsibility *(2026-12-08)***: the `DashboardView<D>` contract (`id`, `sources`, `fullSource`, `prepare`, `periods`, `defaultPeriod`, `build` returning finding, figures with `previous`, a library-independent chart spec, explainer, optional table and extra controls, or `{ empty: true }`). `renderDashboard` writes the finding into the page's static `h2`, keeps a static lead, builds the period control (`?period=`), figures with change against the previous period (`model.ts` `resolvePeriod`, `formatChange`), the chart (Chart.js through `chart.ts`, with dash patterns and point styles per series and value labels), "What this shows" with a full-data link, a scrolling values table, extra controls and the CSV download; states for loading, no data, load failure with Try again, and missing Chart.js. `loadTables` loads every source once per URL (`retries: 1`) through `shared/data-loader.ts` and never throws. `lazy-view.ts` starts a free view after PapaParse without waiting for Chart.js. `mountWithCharts` lets an older module mount its framework section and then draw its own charts. `values-table.ts` adds a values table to the older charts. Views: `attendance` (party share present per session plus member lookup), `close-votes`, `government-alignment` (session and term), `committee-workload`, and `existing/` sections for parties, coalitions, committees, ministers, politician, election-cycle, pre-election, seasonal-patterns, anomaly-detection, risk and hub.
- **Depends on**: Browser Shared Library, Chart.js, PapaParse, CIA Data Exports, Interface Translation Layer (`dashboardFramework.*`, `dashboardViews.*`).
- **Notes *(2026-12-08)***: no field or element for a summary box, data date, citation line, drill-down panel or name links; the framework never shows when the data is from. Tests: `tests/dashboard-framework/` (12 files), `tests/dashboard-views/` (6), `cypress/e2e/dashboard-framework.cy.js`.

### Dashboard Chart Modules
- **Paths *(2026-12-08)***: `src/browser/dashboards/` older modules: `party-dashboard.ts` (1,220), `coalition-dashboard.ts` (685), `coalition-loader.ts` (848), `committees-dashboard.ts` (1,109), `ministry-dashboard.ts` (1,313), `politician-dashboard.ts` (743), `election-cycle.ts` (570), `pre-election.ts` (664), `seasonal-patterns.ts` (626), `anomaly-detection.ts` (1,220), `risk-dashboard.ts` (1,019), `stats-loader.ts` (190)
- **Responsibility**: the "More charts" of the 10 subscriber dashboards and the coalition status block. Each `init()` calls `mountWithCharts(<view>, drawCharts)` so its framework section is drawn first, then fetches its own CSVs (local path then `raw.githubusercontent.com/Hack23/cia/...`) and draws Chart.js and D3 charts, top-10 lists and tables, with an error fallback and a data-source disclaimer.
- **Depends on**: Browser Shared Library (logger, safe storage, error fallback, chart factory), Dashboard Framework and Views, CIA Data Exports, Chart.js, chartjs-plugin-annotation, D3.
- **Notes**: see `code-quality-assessment.md`, Dashboard Findings: invented values in `risk-dashboard.ts`, mock fallbacks in `coalition-dashboard.ts` and `anomaly-detection.ts`, "Last updated" set to today's date, own `PARTY_COLORS` and translation tables per module, `politician-dashboard.ts` with its own CSV parser, 32 `innerHTML` uses. Tests: `tests/{party,risk,coalition,committees}-dashboard.test.js` and `cypress/e2e/dashboards-per-chart/` (one spec per dashboard).

### Direction A Design Foundation
- **Paths *(2026-12-06)***: `styles/foundation/tokens.css` (131), `base.css` (46), `layout.css` (60), `frame.css` (311), `pages.css` (967), `dashboard.css` (350); `scripts/copy-vendor-fonts.ts`; `public/fonts/` (gitignored copies)
- **Responsibility**: the "Direction A, The Chamber" design: `--rm-color-*` (white ground `#ffffff`, ink `#15191f`, civic blue `#1f45b5`; dark ground `#12161c`, accent `#8fb0ff`), `--rm-font-heading` (Source Serif 4) and `--rm-font-text` (Public Sans), type scale, spacing, square corners, 3 px focus, 44 px touch size, `--rm-page-width: 1200px`, `--rm-measure: 68ch`. Element defaults (focus, `.rm-ltr`, `.rm-visually-hidden`), page shells (`.rm-page`, `--article`, `--long-text`, `--dashboard`, `.rm-with-panel`, `.rm-table-scroll`), the frame styles, the homepage bands and hemicycle, news list layout, article votes, Learn, contents list, open data, billing and members pages, and the dashboard framework section. Logical properties throughout for right-to-left.
- **Depends on**: the fonts copied from `@fontsource-variable/source-serif-4` and `@fontsource-variable/public-sans` (latin and latin-ext subsets only).
- **Notes**: imported at the top of `styles.css`, so legacy rules after it win ties; only `frame.css` uses `:root`-prefixed selectors to outrank them. No rule styles `body`, `h1`-`h6`, `ul li` or `section`. Guarded by `tests/design-foundation/tokens.test.ts` and `contrast.test.ts`.

### Legacy Site Stylesheet
- **Paths *(2026-12-06)***: `styles.css` lines 25-14262 (the file is 14,262 lines), `styles/components/` (swot, dashboard, mindmap, article-scannability), `styles/themes/article-types.css`, `dashboard/styles.css`
- **Responsibility**: the pre-Direction-A "professional cyberpunk" design: its own `:root` palette (`--primary-color: #006633`, `--bg-color: #f8f9fa`, system-ui `--font-main`), element rules for `body`, `h1`-`h6`, `ul li` (with `▸` markers), `section`, `footer`, `.card`/`.cards`, the hero banner, news, article and dashboard component styles, 44 `@media (prefers-color-scheme: dark)` blocks (scan lines, hex background, Orbitron headings, flicker) and 90 `html[data-theme="dark"]` rules, the `.rm-article-body` section counter, and the 1,500 px and 1,720 px main widths. It also defines legacy custom properties under the `--rm-` prefix (`--rm-container-wide`, `--rm-panel-bg-strong`, `--rm-article-accent`).
- **Depends on**: nothing; still required by the 560 news articles that never received the frame and by the article components.
- **Notes**: the source of the "old styles.css rules" the design overhaul removes. The legacy `.card` and `.rm-site-header`/`.rm-site-footer` rules match no page in the scanned set.

### Shared Page Frame
- **Paths *(2026-12-06)***: `scripts/render-lib/chrome/header.ts` (130), `footer.ts` (107), `frame-text.ts` (100), `head.ts`, `scripts/render-lib/chrome.ts`; `src/browser/frame/` (index, current-section, theme-switch, session-state); the normaliser pass `scripts/normalize-static-html-chrome/modern/migrate.ts` (`refreshFrame`)
- **Responsibility**: the one header and footer on every page. Header, in order: skip link, the name "Riksdagsmonitor" (left to right), main menu News, Dashboards, Learn (plus "Members' area" when signed in), language picker slot, dark-theme switch, Subscribe (becomes "Your account" when signed in). Footer: About, Open data, Privacy, Accessibility, Site map, Source code, and a credit line. The `hero-banner` image follows the header unless a page passes `heroBanner: false`. Browser side: skip-link focus, the theme switch (`data-theme`, `riksdagsmonitor-theme`), and the `GET /api/session` check (3 s timeout, signed-out frame on any failure).
- **Depends on**: Interface Translation Layer (`frame` namespace texts), `src/browser/frame/current-section.ts`.
- **Notes**: there is no tagline and no language row today; both would be added here and in the `frame` locale namespace. Pinned by `tests/design-foundation/header.test.ts` (exact item order), `footer.test.ts`, `normalize-frame.test.ts`, `frame-init.test.ts`, `session-state.test.ts`, `theme-switch.test.ts`, and `cypress/e2e/frame.cy.js`.

### Interface Translation Layer
- **Paths *(2026-12-06)***: `src/browser/i18n/` (`index.ts`, `languages.ts`, `head-script.ts`, `switcher.ts`, `locales/*.json`: 14 files, 1,175 lines and 19 namespaces each), `src/browser/i18n-entry.ts`, `scripts/i18n-static-pages.ts`, `scripts/check-interface-text.ts` with `scripts/interface-text/`, `i18n/` (rule and record files)
- **Responsibility**: the 14 interface languages. The head script chooses the language (query, saved choice, browser), sets `lang`, `dir` and `data-rm-lang`, and hides non-English pages until translated. i18next loads English plus the active locale chunk and fills `data-i18n`, `data-i18n-attr` and `data-i18n-html`. The picker reloads with `?lang=xx`, or on a content page goes to the same page in that language when it exists. `i18n-static-pages.ts` writes the head script and `?lang=` alternates into the 19 interface pages it lists. The interface-text checks enforce key parity, sentence case and banned jargon, and in release mode maintainer approvals and native-speaker checks.
- **Depends on**: i18next.
- **Notes *(2026-12-08)***: the dashboard texts live in six namespaces of `en.json`: `dashboards` (the older charts, about 44 KB of JSON), `dashboardViews` (about 5 KB), `dashboardFramework`, `dashboardHub`, `politicians`, `dashboardGate`; the namespace list now has 21 entries. Several older chart modules also keep their own 14-language tables in code.

### Direction A Homepage
- **Paths *(2026-12-06)***: `index.html` (862 lines), `scripts/generate-homepage/` with `scripts/generate-homepage.ts`, `src/browser/home/` (index, this-week, search, save-search)
- **Responsibility**: "What Sweden's parliament decided this week": hero with lead text and an SVG hemicycle of the 349 seats with a seat list, a tinted band with "This week in the chamber" (EN and SV lists, one shown per interface language) and "Check the record" search, "How a bill becomes law" in four numbered steps linking to Learn, and a dark subscription band (€9 a month). The generator rebuilds the region between the `rm-home` markers from the CIA party summary CSV and the news articles on every prebuild. Search fetches `/data/search-index.json` on first focus; "Save this search" appears for active subscribers.
- **Depends on**: Shared Page Frame, Interface Translation Layer, Direction A Design Foundation, `cia-data/` party summary, `news/`.

### Public Content Pages
- **Paths *(2026-12-06)***: `learn/index.html` and 10 lessons (`learn/<n>-<slug>-{en,sv}.html`), `scripts/generate-learn/`; `privacy.html`, `privacy_sv.html`, `open-data/index.html`, `scripts/generate-content-pages/privacy.ts` and `open-data.ts`
- **Responsibility**: Learn (five lessons in English and Swedish, an empty state for the other 12 interface languages), the privacy page (contents list and sections, EN and SV content pages), and the open-data table of every CSV with size and download link. All are `renderChromedPage` output with `heroBanner: false`, a `.rm-page` body inside `main.rm-article-main`.
- **Depends on**: Shared Page Frame, Interface Translation Layer, Direction A Design Foundation, `content/learn/{en,sv}.json` lessons, `cia-data/`.

### Account and Members Pages
- **Paths *(2026-12-06)***: `subscribe/index.html`, `account/index.html`, `sign-in/index.html`, `members/index.html` and four sub-pages (`voting-history`, `forecasts`, `briefings`, `saved-searches`), generated by `scripts/generate-content-pages/` (`subscribe.ts` `renderBillingPage`, `account.ts`, `sign-in.ts`, `members.ts`); browser modules `src/browser/billing/`, `src/browser/sign-in/`, `src/browser/members/` (headers skimmed)
- **Responsibility**: the paid tier's pages. Subscribe: free versus subscriber comparison table, monthly or yearly plan, email-first sign-in before checkout. Account: plan and renewal, Stripe portal, download my data, delete my account in a `<dialog>`. Sign-in: email link, no password. Members: static shells whose content area stays `hidden` until `/api/*` confirms access. Styled by `.rm-billing-*` and `.rm-members-*` in `pages.css`; personal pages are `noindex`.
- **Update *(2026-12-08)***: the voting-history page reads `voting-history/index.json` (member picker: `id`, `name`, `party`) and `voting-history/<person id>.json` (every vote this term, newest first, choices `yes|no|abstain|absent`, "Took their seat on …") through `/api/members-file`. `scripts/build-members-content/` builds those files nightly (`nightly-members-content.yml`, 04:30 UTC) from `view_riksdagen_politician_sample.csv` and the Riksdag open-data votes API, and uploads them to the private bucket; the allow-list is `supabase/functions/_shared/members/paths.ts`. The access checks are described under Subscriber Access Gates.
- **Depends on**: Shared Page Frame, Interface Translation Layer, Direction A Design Foundation, the account API (`supabase/functions/`, not analyzed).

## Build-time and CI scripts (Node 26 through `tsx`)

### MCP Riksdag Client
- **Paths**: `scripts/mcp-client.ts` (shim), `scripts/mcp-client/` (24 files)
- **Responsibility**: JSON-RPC 2.0 MCP client for `riksdag-regering`: transport, session, retry, timeout, error classification, typed methods (documents, members, votes, speeches, reports, calendar), gateway and direct endpoint resolution, auth discovery, document-type normalisation. See `api-documentation.md` section 1.1.
- **Depends on**: Node `fetch`, `scripts/types/mcp.ts`.

### Parliamentary Data Downloader
- **Paths**: `scripts/download-parliamentary-data.ts` with `scripts/download-parliamentary-data/` (11), `scripts/parliamentary-data/` (37), `scripts/fetch-calendar/` with `fetch-calendar.ts` and `calendar-fetch.ts`, `scripts/fetch-voting-records.ts`, `scripts/catalog-downloaded-data.ts`, `scripts/populate-analysis-data.ts`
- **Responsibility**: download, enrich, and persist the day's documents, votes, and calendar into `analysis/daily/<date>/<sub>/documents/` with a data-download manifest. Includes full-text thresholds, PDF conversion, and a retry queue.
- **Depends on**: MCP Riksdag Client.

### Economic and Agency Data Clients
- **Paths**: `scripts/imf/`, `scripts/imf-fetch/`, `scripts/imf-client.ts`, `imf-codes.ts`, `imf-context.ts`, `imf-fetch.ts`, `check-imf-connectivity.ts`; `scripts/world-bank-client.ts`, `world-bank-context.ts`; `scripts/scb-client.ts`, `scb-fetch.ts`, `scb-context.ts`; `scripts/statskontoret/`, `statskontoret-client.ts`, `statskontoret-fetch.ts`, `fetch-statskontoret.ts`; `scripts/riksbank-fetch.ts`; `scripts/polling-fetch.ts`; `scripts/lagradet-fetch.ts`; `scripts/rir-followups-client.ts`, `fetch-rir-followups.ts`; `scripts/horizon-context.ts`
- **Responsibility**: economic, fiscal, agency, polling, and audit context for analysis artifacts. See `api-documentation.md` section 1.2.
- **Depends on**: external HTTPS endpoints. `analysis/article-types.json` (horizon context).

### CIA Data Sync
- **Paths**: `cia-data/` (scripts `download-csv.sh`, `refresh-dashboard-data.sh`, `validate-csv.sh`, `production-stats.json`, `data-manifest.json`, CSVs in 15 subsystem folders), `scripts/update-stats-from-cia.ts`, `scripts/load-cia-stats.ts`, `scripts/sync-cia-schemas.ts`, `scripts/validate-against-cia-schemas.ts`, `scripts/check-cia-schema-updates.ts`, `scripts/generate-types-from-cia-schemas.ts`, `scripts/bake-stats-html.ts`, `scripts/build-csv-contracts-fixture.ts`, `schemas/cia/`, `.github/workflows/update-cia-csv-data.yml`
- **Responsibility**: a nightly refresh of the CIA CSVs and production statistics from `Hack23/cia`, schema sync and validation, and baking stats into the homepages.
- **Update *(2026-12-08)***: the data itself is now described under CIA Data Exports. `scripts/load-cia-stats.ts` (523 lines) downloads `extraction_summary_report.csv` (override `CIA_EXTRACTION_SUMMARY_URL`, pinned by the workflow to the same upstream ref) into `production-stats.json` with a 24-hour cache; the workflow runs it after the CSV refresh (`update-cia-csv-data.yml:369`).
- **Depends on**: GitHub (Hack23/cia).

### CIA Data Exports
- **Paths *(2026-12-08)***: `cia-data/` data files: 143 tracked CSVs in the root and 16 subfolders (`anomaly`, `coalition`, `committee`, `distribution`, `election`, `election-cycle`, `ministry`, `parties`, `party`, `percentile`, `politician`, `pre-election`, `risk`, `seasonal`, `summaries`, `voting`), `data-manifest.json`, `extraction_summary_report.csv`, `production-stats.json`, folder READMEs
- **Responsibility**: the public data contract behind every dashboard: CIA `view_*_sample.csv` exports (row-level views), `distribution_*.csv` (grouped counts), `percentile_*.csv` (column statistics, not used by dashboards), and the five prebuilt `summaries/*.csv`. Served same-origin at `/cia-data/...` and listed on the open-data page. Field lists, sizes, row counts and date ranges are in `api-documentation.md` section 7.
- **Depends on**: CIA Data Sync (refresh), Dashboard Summaries Builder (`summaries/`).
- **Notes**: the ballot-level export ends on 2025-02-26 while yearly exports reach 2026; several exports are copied into two or three folders (for example the coalition alignment in `coalition/`, `distribution/`, `party/`); `data-manifest.json` (dated 2026-02-18) no longer matches the files.

### Dashboard Summaries Builder
- **Paths *(2026-12-08)***: `scripts/build-dashboard-summaries.ts` (27, shim), `scripts/build-dashboard-summaries/` (`build.ts` 134, `cli.ts` 38, `index.ts` 17); builders and parsers in `src/browser/dashboard-views/summaries.ts`
- **Responsibility**: prebuild step 13. Reads five sources (`view_riksdagen_committee_ballot_decision_party_summary.csv`, `view_riksdagen_goverment_role_member_sample.csv`, `distribution_annual_committee_documents.csv`, `view_riksdagen_committee_decisions.csv`, `view_riksdagen_politician_sample.csv`), parses them with `shared/analytics/records.ts`, builds `government-alignment.csv`, `close-votes.csv`, `attendance.csv`, `attendance-members.csv` and `committee-workload.csv` with the same pure builders the views' tests use, and writes each through a temporary file and rename only after all are built. A missing, unreadable or empty source fails the step with the file named (`DashboardSummaryBuildError`, exit 1) and leaves the previous summaries.
- **Depends on**: CIA Data Exports, `src/browser/cia/csv-utils.ts`, `src/browser/shared/analytics/`.
- **Notes**: the summaries carry no data date; the latest date of each source is not written anywhere the views can read. Tests: `tests/dashboard-summaries/build-script.test.ts`, `summaries.test.ts`.

### Analysis Gate
- **Paths**: `scripts/agentic/` (28 files: `analysis-gate.ts`, `artifact-inventory.ts`, `gate-checks/` with 22 checks, `gate-shared/`)
- **Responsibility**: a blocking validation of an analysis folder before an article may be generated. It checks artifact existence (9 or 14), per-document coverage, no stubs, evidence citations, Mermaid validity, Pass-2 evidence, Family C and D structure, PIR status, and Statskontoret evidence. Per-artifact checks cover SWOT, scenario analysis, the executive brief, and more.
- **Depends on**: Analysis Knowledge Base (folder layout and templates).

### Analysis Knowledge Base
- **Paths**: `analysis/README.md`, `analysis/methodologies/` (23), `analysis/templates/` (40), `analysis/article-types.json`, `analysis/economic-indicators-inventory.json`, `analysis/imf/`, `analysis/worldbank/`, `analysis/statskontoret/`, `analysis/reference/`, `analysis/schemas/`, `analysis/data/`; generated output in `analysis/daily/`, `analysis/weekly/`, `analysis/monthly/`; `scripts/analysis-reader/`, `scripts/analysis-references.ts`, `scripts/roll-forward-pirs/`, `scripts/statistical-claims-detector.ts`; `schemas/pir-status.schema.json`
- **Responsibility**: the analysts' methodology and template library, the article-type registry, and the store of AI-generated analysis artifacts (13,724 files from 2026-03 to 2026-06-13).
- **Depends on**: none at runtime. Read by the agents, the Analysis Gate, and the Article Aggregator and Renderer.

### Article Aggregator and Renderer
- **Paths**: `scripts/aggregate-analysis.ts`, `scripts/render-articles.ts`, `scripts/render-lib/` (88 files: `aggregator/` with `seo/`, `cleaning/`, and reader guide; `markdown/` with the sanitise schema and Mermaid preprocessing; `chrome/`; i18n), `scripts/data-transformers/`, `scripts/types/`, `scripts/html-utils.ts`, `scripts/postprocess-translated-brief.ts`, `scripts/backfill-*.ts`, `scripts/backfill-lib/`, `scripts/rewrite-article-metadata.ts` with `scripts/rewrite-article-metadata/`, `scripts/extract-news-metadata.ts`
- **Responsibility**: artifacts to `article.md` to sanitised HTML in 14 languages with SEO metadata, JSON-LD, FAQ, a reader guide, and a sources appendix. Also the article metadata backfills.
- **Depends on**: Analysis Knowledge Base; unified, remark, and rehype libraries; Mermaid (vendored).

### Site Index Generators
- **Paths**: `scripts/generate-news-indexes.ts` with `scripts/generate-news-indexes/` (35), `scripts/generate-rss.ts` with `scripts/rss/`, `scripts/generate-sitemap.ts` with `scripts/sitemap-xml/`, `scripts/generate-sitemap-html.ts` with `scripts/sitemap-html/`, `scripts/generate-political-intelligence.ts` with `scripts/political-intelligence/`, `scripts/normalize-static-html-chrome.ts` with its folder, `scripts/backfill-translated-chrome.ts`, `scripts/strip-legacy-chrome-script-tags.ts`, `scripts/fix-hreflang.ts`, `scripts/static-pages-seo-head.ts`, `scripts/optimize-images.ts`, `scripts/copy-vendor-mermaid.ts`, `scripts/generate-article-types-doc.ts`, `scripts/build-dashboard-pages.py`, `scripts/minify-dist.ts`
- **Responsibility**: the `prebuild` chain that regenerates indexes, feeds, sitemaps, political-intelligence pages, and shared chrome across all static HTML.
- **Depends on**: `news/`, the Analysis Knowledge Base, Static Site Pages.

### Content Validators
- **Paths**: `scripts/validators/` (46 files), `scripts/validate-*.ts` and `.cjs`, `scripts/check-*.ts`, `scripts/test-article-headers.ts`, `scripts/fix-mermaid-diagrams.ts`, `scripts/strip-in-method-comments.ts`
- **Responsibility**: article structure, translation parity (news and executive brief), Mermaid validity and repair, headline quality, language checks, file ownership, methodology reflection, MCP reliability, and quality scores.
- **Depends on**: `news/`, the Analysis Knowledge Base.

### Vite Build Plugins
- **Paths**: `vite.config.js`, `scripts/vite-plugin-static-pages.js` (395 lines) with `.d.ts`, `scripts/vite-plugin-sw-build-id.js` with `.d.ts`
- **Responsibility**: the multi-page Vite build of 14-language homepages and dashboards. Emits about 3,500 static pages outside Rollup (with a CSS href rewrite) and stamps a build id into the service worker.
- **Depends on**: Static Site Pages, `news/`.

## Automation and governance

### Agentic Newsroom Workflows
- **Paths**: `.github/workflows/news-*.md` (14 sources) and `news-*.lock.yml` (14 compiled), `.github/prompts/` (13 files), `.github/actions/news-prewarm`, `.github/actions/news-resolve-inputs`, `.github/aw/`, `.github/workflows/news-pat-pr-fallback.yml`, `scripts/gh-aw-pat-pr-fallback.sh`, `scripts/check-pat-fallback-coverage.mjs`, `.github/workflows/compile-agentic-workflows.yml`, `agentics-maintenance.yml`, `regenerate-articles.yml`
- **Responsibility**: scheduled Claude runs (gh-aw) that generate the analysis and articles for 14 article types; translation runs; a single PR per run through safe outputs; host-side PR fallback.
- **Depends on**: Parliamentary Data Downloader, Economic and Agency Data Clients, Analysis Gate, Article Aggregator and Renderer, Content Validators.

### CI and Release Pipelines
- **Paths**: `.github/workflows/` standard YAML (`quality-checks`, `javascript-testing`, `codeql`, `dependency-review`, `scorecards`, `knip`, `lighthouse-ci`, `zap-scan`, `test-homepage`, `test-dashboard`, `test-news`, `test-article-headers`, `translation-validation`, `exec-brief-translation-checks`, `release`, `deploy-s3`, `labeler`, `setup-labels`, `copilot-setup-steps`), `scripts/deploy-s3.sh`, `scripts/fix-s3-mimetypes.sh`, `scripts/generate-dependency-report-html.cjs`, `scripts/generate-e2e-results-html.cjs`, `.github/dependabot.yml`, `.github/labeler.yml`, `.github/release-drafter.yml`, `.zap/rules.tsv`, `.sonarcloud.properties`, `CODEOWNERS`
- **Responsibility**: lint, type-check, test, build, security scanning, DAST, Lighthouse, release attestations (SBOM, SLSA), GitHub Pages DR, and manual S3 and CloudFront deploys.
- **Depends on**: all build components. AWS account (OIDC role).

### Copilot Agents and Skills Catalog
- **Paths**: `.github/agents/` (24 plus README), `.github/skills/` (92 skills plus READMEs), `.github/copilot-instructions.md`, `.github/copilot-mcp.json` with its README, `AGENTS.md`, `SKILLS.md`, `.devcontainer/devcontainer.json`
- **Responsibility**: GitHub Copilot personas (e.g. `intelligence-operative`, `news-journalist`, `security-architect`) and skill packs used by the Copilot coding agent and the workflows. MCP server declarations.
- **Depends on**: GitHub Copilot platform.

### Test Suites
- **Paths**: `tests/` (249 Vitest files, `tests/setup.ts`, `tests/helpers/`), `cypress/` (22 E2E specs, support, fixtures), `vitest.config.js`, `cypress.config.js`
- **Responsibility**: unit and contract tests for scripts and browser modules (about 3,810 cases) and E2E tests for pages, dashboards, accessibility, and multi-language sanity. See `code-quality-assessment.md`.
- **Update *(2026-12-08)***: `cypress/e2e/` now holds 25 top-level specs plus 11 specs and a helper under `dashboards-per-chart/`.

### Project Documentation Portfolio
- **Paths**: 35 root `*.md` files plus `PROJECT_DELIVERY_SUMMARY.txt`, `docs/` (`adr/`, READMEs, and generated `api/`, `coverage/`, `test-results/`, `cypress/`, `dependencies/`), data-folder READMEs, `.github/workflows/README.md`, `.github/prompts/README.md`
- **Responsibility**: product, architecture (current and future), ISMS and compliance, process, and newsroom-contract documentation. Mapped in `code-structure.md` (Documentation Map) and assessed in `code-quality-assessment.md`.

### Legacy and Orphan Scripts
- **Paths**: `scripts/committees-dashboard.ts` (1,369) with `scripts/committees-dashboard/`, `scripts/coalition-dashboard.ts` (1,223) with `scripts/coalition-dashboard/`, `scripts/back-to-top.ts`, `scripts/update-news-indexes-and-sitemap.py`, `scripts/update-dashboard-i18n.py`, `scripts/patch-dashboard-bootstrap.py`, `scripts/translate-propositions.cjs`, `scripts/add-language-switchers.sh`, `scripts/prompts/v2/`, `data/cia/`, `data/cia-exports/`
- **Responsibility**: none current (**hypothesis**). No HTML page loads the IIFE dashboards in `scripts/`, which duplicate `src/browser/dashboards/`. The Python, CJS, and shell scripts have zero references from workflows, `package.json`, tests, or docs. `data/cia*` is referenced only by `scripts/sync-cia-schemas.ts`. Candidates for removal after confirming with the owner.
- **Update *(2026-12-08)***: confirmed again for the two IIFE dashboards: their own header says they are "NOT imported at runtime" reference copies; only `tsconfig.scripts.json`, `tsconfig.npm-scripts.json`, `tsconfig.typedoc.json`, `knip.json`, `vitest.config.js` and generated docs mention them. `tests/coalition-dashboard.test.js` and `committees-dashboard.test.js` test the `src/browser/dashboards/` modules, not these.
