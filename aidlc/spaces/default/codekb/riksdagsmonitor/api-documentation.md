# API Documentation: riksdagsmonitor

The public site **exposes no server-side API of its own**; it is a static site. Its API surfaces are:
(1) outbound APIs it consumes at build and run time, (2) the npm library API it publishes, (3) static machine-readable outputs that third parties may consume, (4) internal CLI contracts between pipeline steps, and, since 2026-12, (5) the account and billing API the pages call, (6) the page markup contracts the browser modules rely on and (7) the CIA data exports the dashboards read. Sections 5 and 6 come from the focused scan at commit `418d9609` (2026-12-06), extended by the focused scan at `5e114186` (2026-12-08), which also wrote section 7; sections 1 to 4 come from the full scan at `7013442c`, with sections 1.1 and 4 and the new section 8 updated by the focused newsroom scan at `418f9b25` (2026-12-14, marked *(2026-12-14)*). Section 9 comes from the scan at `3febb0f3` (2026-12-15); its updates and section 10 come from the scan at `bf9cce72` (2026-12-16).

## 1. Consumed (outbound) APIs

### 1.1 riksdag-regering MCP server (primary parliamentary source)

- **Protocol**: MCP over HTTP, JSON-RPC 2.0 (`tools/list`, `tools/call`), session-based. Client: `scripts/mcp-client/` (`transport/jsonrpc.ts`, `session.ts`, `retry.ts`, `timeout.ts`, `error-envelope.ts`, `response-parser.ts`).
- **Endpoint resolution** (`scripts/mcp-client/config/gateway-resolver.ts`):
  - Inside gh-aw: the AWF MCP gateway at `http://<MCP_GATEWAY_DOMAIN|host.docker.internal>:<MCP_GATEWAY_PORT|8080>`, configured from `GH_AW_MCP_CONFIG` (default `/home/runner/.copilot/mcp-config.json`)
  - Direct: `https://riksdag-regering-ai.onrender.com/mcp`
- **Auth** (`config/auth.ts`): bearer token from `MCP_AUTH_TOKEN`, then `MCP_GATEWAY_API_KEY`, then the gateway or server `Authorization` header in the MCP config file. Otherwise the call is anonymous.
- **Tools used** (by `scripts/mcp-client/methods/` and `scripts/parliamentary-data/`):

| Tool | Method module | Purpose |
|---|---|---|
| `search_dokument` | documents | Search parliamentary documents by type and date |
| `get_dokument_innehall` | documents | Full text of a document (`dok_id`) |
| `get_propositioner`, `get_motioner`, `get_betankanden`, `get_interpellationer`, `get_fragor` | reports and documents | Typed document listings |
| `search_regering` | documents | Government (Regeringskansliet) documents |
| `search_ledamoter` | members | MPs |
| `search_voteringar`, `get_voting_group` | votes | Votes and grouped vote results |
| `search_anforanden` | speeches | Chamber speeches |
| `get_calendar_events` | calendar | Riksdag calendar. Falls back to a riksdagen.se scrape (`scripts/fetch-calendar/scraper`). |
| *(2026-12-14)* `get_g0v_document_content` | documents | Government document content via g0v.se |
| *(2026-12-14)* `get_sync_status` | none (prompts, `mcp-query-cli.ts`) | Health gate before a run |

- *(2026-12-14)* **Resolution order and anonymous use**: `MCP_SERVER_URL`, else the AWF gateway path `/mcp/riksdag-regering` when a gateway key or config is detected, else the direct Render URL. With no token, `initializeSession` returns at once, so a plain Actions job sends stateless `tools/call` posts with `Accept: application/json, text/event-stream` and parses either JSON or SSE. Timeout `MCP_CLIENT_TIMEOUT_MS` (default 30 s); 3 attempts with `2000 · 2^n` ms backoff; session errors re-initialise up to twice. Results are `content[0].text` JSON; a gateway `payloadPath` is followed only under the temp dir. The pre-warm action and `mcp-query-cli.ts` prove `tools/list` and `tools/call` work without a session. The client header says the server has 32 tools; 16 are called from code or prompts.

- **Errors and resilience**: classified errors (`error-classification/`), retry with backoff, and a persisted retry queue (`data/mcp-retry-queue.json`, `scripts/parliamentary-data/mcp-retry-queue/`). Render.com cold starts are mitigated by the pre-warm action (`.github/actions/news-prewarm`).
- **Validation**: `scripts/validate-mcp-reliability.ts` and the `mcp-reliability-audit` analysis template.

### 1.2 Economic and agency data

| Provider | Client | Transport | Auth / config | Output |
|---|---|---|---|---|
| IMF (Datamapper REST, SDMX 3.0) | `scripts/imf/` (shim `imf-client.ts`), `imf-fetch/`, `check-imf-connectivity.ts`, `imf-context.ts` | HTTPS REST | optional `IMF_SDMX_SUBSCRIPTION_KEY` | `data/imf-context.json` or `data/imf-unavailable.flag` |
| World Bank v2 | `scripts/world-bank-client.ts`, `world-bank-context.ts` | HTTPS REST | none | context JSON |
| SCB (PxWeb v2) | `scripts/scb-client.ts`, `scb-fetch.ts`, `scb-context.ts` | MCP (`https://scb-mcp.onrender.com/mcp`, per header comment) | none | context JSON |
| Statskontoret | `scripts/statskontoret/` (shim `statskontoret-client.ts`), `statskontoret-fetch.ts`, `fetch-statskontoret.ts` | HTTPS | none | `data/statskontoret/index.json` |
| Riksbank | `scripts/riksbank-fetch.ts` | HTTPS (web/JSON) | none | monetary context JSON |
| Polling (Sifo, Novus, Demoskop) | `scripts/polling-fetch.ts` | HTML scrape | none | `data/polling-context.json` (schema `schemas/polling-context.schema.json`) |
| Lagradet | `scripts/lagradet-fetch.ts` | HTML poll | none | opinion matches |
| Riksrevisionen follow-ups | `scripts/rir-followups-client.ts`, `fetch-rir-followups.ts` | HTTPS | none | `data/rir-followups.json` (schema `schemas/rir-followups-schema.json`) |

Agents additionally use MCP servers declared in `.github/copilot-mcp.json` and gh-aw frontmatter: `riksdag-regering`, `scb` (`@jarib/pxweb-mcp@2.0.0`), `world-bank` (`worldbank-mcp@1.0.1`), `github`, `filesystem`, `memory`, `sequential-thinking`, and `playwright` (`@playwright/mcp@latest`, unpinned).

*(2026-12-08)* `scripts/build-members-content/` (nightly, `nightly-members-content.yml`) also calls the Riksdag open-data votes API directly (`riksdag-votes.ts`) for every seated member's votes this term; its output is the members' voting-history files (section 5).

### 1.3 CIA data (browser and CI)

- **CI**: `.github/workflows/update-cia-csv-data.yml` resolves a `Hack23/cia` ref to a SHA and refreshes the tracked `cia-data/**/*.csv` and `cia-data/production-stats.json`. Helper scripts: `cia-data/download-csv.sh`, `refresh-dashboard-data.sh`, `validate-csv.sh`, `scripts/update-stats-from-cia.ts`, `scripts/load-cia-stats.ts` (env `CIA_EXTRACTION_SUMMARY_URL`).
- **Browser**: same-origin `GET /cia-data/<subsystem>/<file>.csv`. On failure it falls back to `https://raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/<file>.csv` (about 20 files; `src/browser/cia/sources.ts`, `src/browser/dashboards/*`). The CSV column contracts are declared in `src/browser/cia/csv-contracts.ts` and checked by `csv-validator.ts`. A fixture is built by `scripts/build-csv-contracts-fixture.ts`, with E2E coverage in `cypress/e2e/dashboards-per-chart/csv-contracts.cy.js`. *(2026-12-08)* The framework views build the same pair with `ciaSource(path, repoFile)` (`dashboard-views/shared.ts`): `/cia-data/<path>` first, then `service.data.impl/sample-data/<file>` on GitHub; the summaries under `/cia-data/summaries/` have no GitHub fallback. The file inventory and fields are in section 7.
- **Schema tooling**: `npm run sync-schemas`, `validate-data`, `check-updates`, `generate-types` (scripts `sync-cia-schemas.ts`, `validate-against-cia-schemas.ts`, `check-cia-schema-updates.ts`, `generate-types-from-cia-schemas.ts`). `schemas/cia/README.md` notes that upstream CIA provides only Markdown schema docs; the two local JSON schemas are hand-made.

## 2. Published library API (npm `riksdagsmonitor`)

Built by `npm run build:lib` (`tsconfig.lib.json`, from `src/browser` to `dist/lib`) and published with provenance. Export map in `package.json`:

| Subpath | Maps to | Main exports (from source) |
|---|---|---|
| `.` and `./shared` | `dist/lib/shared/index.js` | Types; theme (`getActiveThemeColors`, `BREAKPOINTS`, `getPartyColor`); `logger`; dom-utils (`showLoadingState`, `formatNumber`, `debounce`); data-loader (`loadText`, `loadCSV`, `loadJSON`, `parseCSV`, `createDataSource`, `CACHE_KEY_PREFIX`); safe-storage; fallback-ui; error-boundary; global-libs |
| `./shared/*` | `dist/lib/shared/*.js` | e.g. `chart-factory` (`createChart`, `initDashboardSection`), deliberately outside the barrel |
| `./cia/*` | `dist/lib/cia/*.js` | `CIADataLoader` (`data-loader`), `CIADashboardRenderer` (`visualizations`), CSV contracts, election predictions, loaders |
| `./dashboards/*` | `dist/lib/dashboards/*.js` | each dashboard module's `init()` |
| `./ui/*` | `dist/lib/ui/*.js` | `initBackToTop` |

- `main.ts`, `lazy-loader.ts`, and `cia-entry.ts` are excluded from the library build.
- Peer dependencies (optional): `chart.js 4.6.1`, `chartjs-plugin-annotation 3.1.0`, `d3 7.9.2`, `papaparse 5.7.0`.
- `sideEffects` lists the global-registration modules.
- Generated reference: TypeDoc at `docs/api/` (served at `/docs/api/`).
- *(2026-12-08)* `./dashboards/*` now also exports `access-policy` and `gate`; a change to `DashboardView` or `DASHBOARD_ACCESS` is a change to the published surface (**hypothesis**: no external consumer is known).

### Data loader contract (`src/browser/shared/data-loader.ts`)

- `loadText(source: DataSource, options?: LoadOptions)` tries `source.primary` and then `source.fallbacks[]` in order. Each URL gets `fetchWithRetry` (default 3 attempts, backoff 2000 ms times the attempt number). It caches in `localStorage` under `rdm_dl_<key>` with a default TTL of 7 days, evicts the oldest entries on `QuotaExceededError`, and throws once every source has failed.
- `loadCSV` parses with PapaParse when it is present and otherwise uses a simple parser. `loadJSON<T>` parses JSON.
- *(2026-12-08)* The dashboard framework calls `loadCSV(createDataSource(path, repoPath), { retries: 1, retryBackoff: 0 })` for every source in parallel and turns the first rejection into `{ ok: false, reason, file }` (`dashboard-framework/load.ts`); the page's Try again button repeats the load.

### Dashboard view contract (`src/browser/dashboard-framework/types.ts`) *(2026-12-08)*

| Member | Type | Meaning |
|---|---|---|
| `id` | `string` (kebab-case) | Texts under `dashboardViews.<camelCase id>` (`title`, `finding`, `explainer`, …) |
| `sources` | `Record<string, CsvSource>` (`path`, optional `repoPath`) | CSV files by key; the first is the CSV download |
| `fullSource` | `CsvSource`, optional | Full export behind a summary, linked under "What this shows" |
| `prepare` | `(tables) => D`, optional | Shape the loaded rows |
| `periods` | `(data, context) => PeriodOption[]` | Periods oldest first; ids such as `2024`, `session:2024/25`, `all` |
| `defaultPeriod` | `(options) => string`, optional | Defaults to the newest |
| `build` | `(data, periodId, context) => ViewResult \| EmptyResult` | `finding`, `figures[]` (`key`, `label`, `value`, `unit: count\|percent\|score`, `previous`), `chart` (`type: bar\|line`, `labels`, `series[]` with `null` gaps, `unit`, `horizontal`, `labelHeading`), `explainer`, optional `table` (`caption`, `columns`, `rows` of text, number or `{ text, href }`), optional `extra(host)` |

`renderDashboard(view, container, options)` returns a `DashboardHandle` (`ok`, `periodId`, `setPeriod`, `destroy`). `mountDashboard(view)` finds the page's first `[data-rm-dashboard]`; `mountWithCharts(view, drawCharts)` mounts it and runs an older module's charts.

## 3. Static machine-readable outputs (public contracts)

| Output | Producer | Format |
|---|---|---|
| `rss.xml`, `rss_<lang>.xml` (14) | `scripts/generate-rss.ts`, `scripts/rss/` | RSS 2.0. *(2026-12-15)* Now two files, `rss.xml` and `rss_sv.xml`, with the 50 newest articles each (section 9.4) |
| `sitemap.xml` (13.5 MB) | `scripts/generate-sitemap.ts`, `scripts/sitemap-xml/` | Sitemap XML with `hreflang` |
| `sitemap*.html` (14) | `scripts/generate-sitemap-html.ts`, `scripts/sitemap-html/` | HTML |
| Article JSON-LD (`NewsArticle`, `isBasedOn`, breadcrumbs, FAQ) | `scripts/render-lib/jsonld.ts`, `article-head-metadata.ts` | schema.org JSON-LD |
| `data/news-articles.json` | `scripts/extract-news-metadata.ts` | JSON index of articles. *(2026-12-15)* Committed and rebuilt in `prebuild`, but not copied to `dist/`, so it is not public on the site (section 9.4) |
| *(2026-12-16)* `feed/v1/index.json`, `feed/v1/articles/<id>.json` | `scripts/build-article-feed.ts`, `scripts/article-feed/` | Article feed for other publications (section 9.4) |
| `news/metadata/*.json` | newsroom workflows | quality metrics and workflow state (schemas `quality-metrics.schema.json`, `workflow-state.schema.json`) |
| `manifest.json`, `public/site.webmanifest`, `public/robots.txt` | static | PWA manifest, robots |
| *(2026-12-08)* `cia-data/**/*.csv`, `cia-data/summaries/*.csv` | CIA Data Sync, Dashboard Summaries Builder | CSV, public open data (section 7) |

## 4. Internal CLI contracts (pipeline steps)

| Command (`package.json`) | Script | Input to output |
|---|---|---|
| `npm run download-data[:today/:weekly]` | `download-parliamentary-data.ts` | MCP to `analysis/daily/<date>/<sub>/documents/` plus manifest. *(2026-12-14)* Flags and outputs in section 8 |
| `npm run aggregate-analysis` | `aggregate-analysis.ts --date --subfolder / --all` | `analysis/daily/<date>/<sub>/*.md` to `article.md` |
| `npm run render-articles` / `generate-news` | `render-articles.ts --all --lang all` | `article.md` to `news/*.html` (14 languages). *(2026-12-14)* Without `--lang` the CLI renders `en,sv` |
| `npm run generate-news-indexes` | `generate-news-indexes.ts` (prebuild uses `generate-news-indexes/index.ts`) | news to `news/index*.html` |
| `npm run generate-rss`, `generate-sitemap`, `generate-sitemap-html`, `generate-political-intelligence` | see section 3 | |
| `npm run validate-article`, `validate-news`, `validate-translations`, `validate-exec-brief-translations`, `validate:mermaid`, `check:*` | validators | exit code gate |
| Analysis gate | `scripts/agentic/index.ts` (`validateAnalysisGate(dir)`) | analysis folder to `GateValidationResult` (pass/fail with failures) |
| *(2026-12-08)* prebuild step 13 | `npx tsx scripts/build-dashboard-summaries.ts` | five CIA exports to `cia-data/summaries/*.csv`; exit 0, or 1 naming the failing file with no file written |
| *(2026-12-08)* nightly members' content | `scripts/build-members-content/cli.ts` (`nightly-members-content.yml`) | `view_riksdagen_politician_sample.csv`, `view_riksdagen_committee_decisions.csv` and the Riksdag votes API to `forecasts.json`, `voting-history/index.json`, `voting-history/<person id>.json` in the private bucket; non-zero exit on any failure |

The article-type registry (`analysis/article-types.json`, schema `schemas/article-types.schema.json`) is the declared single source of truth for article types. Per its own description, only `horizon-context.ts` and `render-lib/aggregator/order.ts` consume it so far. *(2026-12-14)* That description is out of date: `aggregate-analysis.ts` reads `articleWordFloor` (warning only) and the article validator reads `extraArtifacts` through `render-lib/article-types.ts`.

## 5. Account and billing API consumed by the pages *(2026-12-06)*

Served same-origin under `/api/*` by Supabase edge functions (`supabase/functions/`, one folder per function; **not analyzed** in this scan). The list below is what the browser modules call; request and response shapes come from the module headers only.

| Path | Caller | Purpose (from the caller's header) |
|---|---|---|
| `GET /api/session` | `src/browser/frame/session-state.ts` | `{ signedIn }`; 3 s timeout; any failure leaves the signed-out frame; the email in the reply is never read |
| `GET /api/subscription-status` | `src/browser/billing/`, `src/browser/home/save-search.ts`, *(2026-12-08)* `src/browser/members/access.ts` (the dashboard gate) | Plan and status for the account page and the "Save this search" button; *(2026-12-08)* mapped by `accessFromStatus` to `subscribed` (signed in and `active`), `no-subscription` (status `null`), `ended` (any other status), `signed-out`, or `unavailable` (network error, 503, unreadable) |
| `POST /api/billing-checkout` | `src/browser/billing/subscribe.ts` | Start a Stripe Checkout session for the chosen plan |
| `POST /api/billing-portal` | `src/browser/billing/account.ts` | Open the Stripe Customer Portal |
| `POST /api/auth-sign-in` | `src/browser/sign-in/sign-in.ts`, `src/browser/billing/` | Email a sign-in link with a checked `returnTo` path |
| `GET/POST /api/saved-searches` | `src/browser/home/save-search.ts`, `src/browser/members/` | Save a search (limit 25), list saved searches and new-match counts |
| `GET /api/members-briefings` | `src/browser/members/` | Weekly briefings; also the members' access check |
| `GET /api/members-file` | `src/browser/members/` | Members-only data files (voting histories, forecasts). *(2026-12-08)* `?path=` must be on the allow-list (`supabase/functions/_shared/members/paths.ts`): `forecasts.json`, `voting-history/index.json`, or `voting-history/<1-20 digit person id>.json`. Replies: 200 with JSON; 401 `{ error: "signed_out" \| "session_expired" }`; 403 `{ error: "subscription_ended" }`; 404; anything else is "unavailable" (`members/gate.ts` `requestMembers`) |
| `GET /api/account-export` | `src/browser/billing/account.ts` | Download everything stored about the account |
| `POST /api/account-delete` | `src/browser/billing/account.ts` | Cancel and delete the account after typed confirmation |

Every call sends cookies (`credentials: 'include'`). Functions not called from these modules: `auth-callback`, `auth-sign-out`, `billing-return`, `stripe-webhook`, `ops-health`. The homepage search reads the static `/data/search-index.json` (built by `scripts/build-search-index.ts`, copied to `dist/data/` in `postbuild`).

*(2026-12-08)* Members' file shapes read by `src/browser/members/voting-history.ts`: the index is `{ members: [{ id, name, party }] }` (ids digits only); a member file lists each vote this term with a choice of `yes`, `no`, `abstain` or `absent`, newest first, and the date the member took their seat when it falls inside the term.

## 6. Page markup contracts *(2026-12-06)*

Browser modules find their elements by these attributes and ids. A restyle that keeps them keeps behaviour unchanged.

| Contract | Written by | Read by |
|---|---|---|
| `data-rm-frame="header"` / `"footer"`, `data-rm-frame-item="skip|name|news|dashboards|learn|language|theme|account"` | `scripts/render-lib/chrome/header.ts`, `footer.ts` | `src/browser/frame/`, `normalize-static-html-chrome` (matches `data-rm-frame="header"` to replace it), tests |
| `button[data-rm-theme-switch]` with `aria-pressed`, `id="theme-toggle"` | header builder | `src/browser/frame/theme-switch.ts` |
| `a[data-rm-account-link]` with `data-rm-account-label`; `ul[data-rm-frame-menu]` with `data-rm-members-label` | header builder | `src/browser/frame/session-state.ts` |
| `[data-rm-language-slot]` | header builder | `src/browser/i18n/switcher.ts` |
| `data-i18n`, `data-i18n-attr` (`attr:key;attr:key`), `data-i18n-html` | every page and builder | `src/browser/i18n/index.ts` `applyTranslations` |
| `<script data-rm-i18n-head>` and `html[data-rm-lang]` | `scripts/i18n-static-pages.ts`, `renderBillingPage` | i18n runtime (distinguishes interface pages from content pages), CSS (`html[data-rm-lang="sv"] [data-rm-learn-list]`) |
| `<!-- rm-home:start … -->` and `<!-- rm-home:end -->` | `index.html` (hand-kept) | `scripts/generate-homepage/render.ts` (throws when missing) |
| `[data-rm-home]`, `[data-rm-this-week="en|sv"]`, `form[data-rm-home-search]`, `[data-rm-home-search-results]`, `[data-rm-search-text]`, `a[data-rm-lesson-sv]` | `scripts/generate-homepage/` | `src/browser/home/` |
| Container ids `billing-subscribe`, `billing-account`, `members-hub`, `members-voting-history`, `members-forecasts`, …, and the dashboard container ids | content-page generators, dashboard pages | `src/browser/main.ts` lazy registry |
| `[data-rm-article-language-note]` | article renderer | `src/browser/news/article-language.ts` |
| `html[data-theme="light|dark"]`, `localStorage` `riksdagsmonitor-theme`; `riksdagsmonitor-lang` | inline head scripts | `theme-switch.ts`, i18n runtime, CSS token overrides |
| *(2026-12-08)* `section[data-rm-gate="<slug>"]` with `[data-rm-gate-heading]` (the `h1`, `tabindex="-1"`), `[data-rm-gate-status]`, `[data-rm-gate-notice]`, `[data-rm-gate-sign-in]`, `[data-rm-gate-dashboard]`, `[data-rm-gate-free]` (all but the heading `hidden`), `[data-rm-gate-offer]`; state written to `data-rm-gate-state` | the 10 subscriber dashboard pages (hand-kept) | `src/browser/dashboards/gate.ts` (throws naming any missing part), `main.ts` `startDashboards`, CSS |
| *(2026-12-08)* `section.rm-dashboard[data-rm-dashboard="<view id>"]` with `h2[data-rm-part="heading"]` (`data-testid="dashboard-finding"`) and optional `p[data-rm-part="lead"]`; rendered parts `data-rm-part="status|period|figures|chart|explainer|table|extra|download"`; test ids `dashboard-period-select`, `dashboard-period-value`, `dashboard-figure-<key>`, `dashboard-download`, `dashboard-full-data`, `dashboard-retry` | dashboard pages; `dashboard-framework/render.ts` | `mountDashboard` (first `[data-rm-dashboard]` on the page), Cypress, CSS `styles/foundation/dashboard.css` |
| *(2026-12-08)* Dashboard container ids `attendance-dashboard`, `close-votes-dashboard`, `government-alignment-dashboard`, `committee-workload-dashboard`, `party-dashboard`, `coalition-dashboard`, `committee-dashboard`, `ministry-dashboard`, `politician-dashboard`, `election-cycle-dashboard`, `pre-election-dashboard`, `seasonal-patterns-dashboard`, `anomaly-detection-dashboard`, `risk-dashboard` (and `coalition-status`) | dashboard pages | `access-policy.ts` (`containerId`), `main.ts` lazy registry |
| *(2026-12-08)* `?period=<id>`, `?rm-gate=signed-in` | framework period control; sign-in return link | `periods.ts` `readPeriodParam`; `gate.ts` (read once, then removed) |
| *(2026-12-08)* `[data-rm-access="free|subscribers"]`, `tr[data-rm-dashboard-slug]` in the hub table; `a[data-rm-dashboard-slug]` in related links | `dashboard/index.html`, dashboard pages | tests (`dashboard-access-policy.test.ts`, hub tests) |
| *(2026-12-08)* `sessionStorage` `rm.access.v1` (`{ result, at }`, 5 min) | `members/access.ts` | dashboard gate |

## 7. CIA data exports used by the dashboards *(2026-12-08)*

All files are public CSV under `cia-data/` (comma-separated, header row, UTF-8). The CIA files come from `Hack23/cia` `service.data.impl/sample-data` (the `_sample` suffix is CIA's naming, not a reduced copy, but some files are small). Row counts exclude the header. Data dates: CIA extraction 2026-08-30 (`extraction_summary_report.csv`, `production-stats.json` `generated_at`); `data-manifest.json` says 2026-02-18 and is stale.

### 7.1 Files by dashboard

| Dashboard | Framework section reads | "More charts" also read |
|---|---|---|
| Attendance | `summaries/attendance.csv` (`session, party, present_share, party_votes, session_votes`; 154 rows), `summaries/attendance-members.csv` (`person_id, first_name, last_name, party, active`; 412), `politician/view_politician_behavioral_trends_sample.csv` (monthly per member, 26 rows, 26 members) | none |
| Close votes | `summaries/close-votes.csv` (`session, rank, vote_id, ballot_id, committee_report, title, vote_date, yes, no, margin, session_votes, session_narrow`; 229) | none |
| Government alignment | `summaries/government-alignment.csv` (`period_kind, period, latest, party, with_government, counted, ballots_counted`; 202) | none |
| Committee workload | `summaries/committee-workload.csv` (`year, committee, received, reported`; 435) | none |
| Parties | `party/distribution_annual_party_votes.csv` (`year, party, vote_count, yes_votes, no_votes, absent`; 210, to 2026) | `party/distribution_party_performance.csv`, `distribution_party_effectiveness_trends.csv`, `distribution_party_momentum.csv`, `distribution_coalition_alignment.csv`, `distribution_annual_party_members.csv` |
| Coalitions | `party/distribution_coalition_alignment.csv` (`party1, party2, shared_votes, aligned_votes, opposed_votes, alignment_rate, coalition_likelihood, bloc_relationship`; 36, no period) | `parties/distribution_behavioral_patterns_by_party.csv`, `parties/distribution_decision_patterns_by_party.csv`, `anomaly/distribution_anomaly_by_party.csv`, `voting/distribution_annual_party_votes.csv`, `voting/distribution_decision_trends.csv`, `distribution_party_momentum.csv`; coalition status: `view_riksdagen_party_summary_sample.csv`, `view_riksdagen_party_role_member_sample.csv`, `view_riksdagen_politician_sample.csv`, `view_riksdagen_politician_experience_summary_sample.csv`, `view_riksdagen_goverment_role_member_sample.csv` |
| Committees | `distribution_annual_committee_documents.csv` (`year, committee, doc_count`; 828) | `distribution_committee_productivity_matrix.csv`, `view_riksdagen_committee_decisions.csv`, `view_riksdagen_committee_ballot_decision_party_summary.csv`, `percentile_seasonal_activity_patterns.csv` |
| Ministers | `distribution_ministry_effectiveness.csv` (`ministry_name, year, quarter, documents_produced, government_bills, active_members, effectiveness_assessment`; 12, Kulturdepartementet only) | `distribution_ministry_risk_levels.csv`, `distribution_ministry_productivity_matrix.csv`, `percentile_politician_influence_metrics.csv`, `distribution_ministry_decision_impact.csv`, `distribution_ministry_risk_quarterly.csv`, `ministry/view_ministry_productivity_matrix_sample.csv`, `ministry/view_ministry_risk_evolution_sample.csv` |
| Members (politician) | `politician/view_politician_risk_summary_sample.csv` (`person_id, first_name, last_name, party, status, total_violations, latest_violation_date, absenteeism_violations, effectiveness_violations, discipline_violations, productivity_violations, collaboration_violations, annual_absence_rate, annual_rebel_rate, annual_vote_count, documents_last_year, risk_score, risk_level, risk_assessment`; 410, 331 serving) | `politician/view_riksdagen_politician_influence_metrics_sample.csv`, `view_politician_behavioral_trends_sample.csv`, `distribution_experience_levels.csv`, `distribution_influence_buckets.csv`, `distribution_assignment_roles.csv` |
| Election cycle | `election-cycle/view_election_cycle_comparative_analysis_sample.csv` (per year: ballots, attendance, documents, motions, z-scores, election proximity; 25) | `view_election_cycle_decision_intelligence_sample.csv` (party per semester, 420), `view_election_cycle_predictive_intelligence_sample.csv` (40), `view_election_cycle_temporal_trends_sample.csv` (74) |
| Before the election | `pre-election/view_riksdagen_pre_election_quarterly_activity_sample.csv` (3 rows) | `pre-election/view_riksdagen_q4_election_year_comparison_sample.csv` (24 years) |
| Seasonal patterns | `seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv` (per quarter, 87) | none |
| Unusual activity | `seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv` (z-scores per quarter, `anomaly_type`, `anomaly_direction`, `anomaly_severity`; 25) | none |
| Risk indicators | `distribution_risk_by_party.csv` (`party, risk_level, politician_count, avg_risk_score`; 20) | `politician/view_politician_risk_summary_sample.csv` |
| Hub | `view_riksdagen_party_summary_sample.csv` (12) | `election/election_forecast.csv`, `election/coalition_scenarios.csv` and the CIA Data Library panels |

### 7.2 Large row-level exports

| File | Rows | Key fields | Date range seen |
|---|---:|---|---|
| `view_riksdagen_committee_ballot_decision_party_summary.csv` (14 MB) | 39,973 | `embedded_id_party`, `ballot_id`, `committee_report`, `rm`, `title`, `org`, `vote_date`, chamber and party yes/no/abstain/absent counts and shares, `winner`, `approved` | latest `vote_date` 2025-02-26; session 2024/25 holds one ballot |
| `view_riksdagen_committee_decisions.csv` (11 MB) | 50,080 | `title`, `header`, `committee_report`, `rm`, `org`, `created_date`, `public_date`, `decision_type`, `ballot_id`, `against_proposal_parties`, `winner` | to 2026-05-28 |
| `view_riksdagen_politician_sample.csv` (554 KB) | 2,086 | `person_id`, names, `party`, `born_year`, `gender`, first/last assignment dates, days served by kind, `active`, current committee/ministry/party assignments | current |
| `view_riksdagen_politician_experience_summary_sample.csv` (6 MB) | 2,100 | days by kind, `knowledge_areas_json`, `roles_json`, `experience_level`, `career_phase`, `leadership_profile` | current |
| `view_riksdagen_goverment_role_member_sample.csv` | 503 | `detail` (ministry), `role_code`, names, `from_date`, `to_date`, `person_id`, `party`, `active`, `total_documents`, `documents_last_year`, `total_propositions`, `total_government_bills` | 24 active |
| `view_riksdagen_party_role_member_sample.csv` | 302 | party roles with `total_motions`, `total_interpellations`, `total_written_questions` per holder | current |
| `voting/view_riksdagen_voting_anomaly_detection_sample.csv` | 1,065 | `person_id`, names, `party`, `total_rebellions`, strong and very strong consensus rebellions, `anomaly_classification` | snapshot |
| `risk/view_risk_score_evolution_sample.csv` | 30 | per member and period: absence, rebel rate, ballots, documents, violations, `risk_score`, `prev_risk_score`, `risk_trend` | snapshot |
| `committee/view_committee_productivity_sample.csv` | 32 | committee staffing, decisions all time, last year, last month, `avg_approval_rate`, `productivity_score` | snapshot |
| `party/view_riksdagen_party_longitudinal_performance_sample.csv` | 210 | party per semester: participation, win rate, approval, members, rank and percentile fields, previous-semester values | per semester |

### 7.3 Data support for the drawn boards

| Board figure | Source | Verdict |
|---|---|---|
| Data date under every chart | latest `vote_date`, `year`, `public_date` or quarter in each source; nothing carries it to the views today | Needs a summary column or manifest; ballot-based boards will read early 2025 |
| Parties: votes won by the government side; members voting against their party; shift against last term | `summaries/government-alignment.csv`; anomaly export `total_rebellions`; annual party votes and longitudinal performance | Supported |
| Coalitions: pairs against last term; votes where two parties split | ballot export per party per ballot (prebuild) | Derivable, to Feb 2025 only |
| Committees: how often the chamber follows; latest reports and decisions | committee decisions (`decision_type`, `winner`, titles, dates), committee productivity | Supported |
| Ministers: bills per ministry against last term | `ministry/distribution_ministry_productivity_matrix.csv` (11 ministries, by year) | Supported |
| Ministers: questions answered on time; latest bills from a ministry | none | Not supported |
| Members: ten most active by motions and questions | party-role file | Partly (party-role holders only) |
| Members: speeches; a member's latest motions | none | Not supported |
| Election cycle and Before the election: per year and autumn before each election | comparative analysis (25 years), Q4 comparison (24 years) | Supported |
| Before the election: closest votes of autumn 2025 | ballot export | Not supported (ends Feb 2025) |
| Seasonal: per quarter; busiest weeks | seasonal patterns; ballot `vote_date` | Quarters yes; weeks to Feb 2025 |
| Unusual activity: distance from normal | seasonal anomaly z-scores | Supported |
| Risk: average per party; members with highest scores and their signs | risk by party; member risk summary violation categories | Supported (by category; no rule-level data for "45 rules") |
| Member profile basics (party, years, roles over time) | politician export, experience summary `roles_json` | Supported; constituency and photo not in the exports |
| Member profile figures (attendance, votes against party, motions, questions) | risk summary (`annual_absence_rate`, `annual_rebel_rate`, `annual_vote_count`), anomaly `total_rebellions`, party-role file | Supported (motions and questions only for party-role holders) |
| Member profile voting record and votes by subject | members' `voting-history/<person id>.json` (server-checked) | Record supported; "by subject" needs a join to committee or ballot data |
| Minister profile (ministry, time in office, bills) | minister roles export, ministry decision impact | Supported |
| Minister profile: questions answered on time, interpellations answered | none | Not supported |

## 8. Newsroom file contracts *(2026-12-14)*

From the focused scan at `418f9b25`. These are the on-disk contracts between the old newsroom's steps; a new orchestrator that reuses the CLIs inherits them.

### 8.1 Download CLI

`npx tsx scripts/download-parliamentary-data.ts [--date YYYY-MM-DD|today] [--limit N] [--doc-type T] [--document-ids a,b] [--auto-full-text-top-n N | --full-text-for-all] [--aggregate weekly] [--rm]`

| Flag | Meaning |
|---|---|
| `--doc-type` | `propositions`, `motions`, `committeeReports`, `votes`, `speeches`, `questions`, `interpellations`; without it all types go into `analysis/daily/<date>/` |
| `--limit` | per-type cap, default 20; the long-horizon floor applies from 30 |
| `--auto-full-text-top-n`, `--full-text-for-all` | full-text fetch for the top N or every document |
| `--aggregate weekly` | writes `analysis/weekly/<YYYY-WNN>/weekly-data-summary.md` instead |

Outputs per run folder: `data-download-manifest.md` (sections Document Counts by Type, Data Quality Notes, MCP Query Diagnostics, MCP Coverage State, Full-Text Fetch Outcomes, Deferred Retrieval Queue), `documents/<dok_id>.json` (collision-suffixed), full-text sidecars. Side outputs: `analysis/data/mcp-responses/<server>/<tool>/<id>.json`, `data/mcp-retry-queue.json`. With no documents on the date it looks back up to `MAX_LOOKBACK_BUSINESS_DAYS` (5) business days.

### 8.2 Analysis folder

`analysis/daily/<date>/<sub>/` holds, at a full run: 23 required root artifacts (`README.md`, `executive-brief.md`, `synthesis-summary.md`, `significance-scoring.md`, `classification-results.md`, `swot-analysis.md`, `risk-assessment.md`, `threat-analysis.md`, `stakeholder-perspectives.md`, `data-download-manifest.md`, `cross-reference-map.md`, `scenario-analysis.md`, `comparative-international.md`, `devils-advocate.md`, `intelligence-assessment.md`, `methodology-reflection.md`, `election-2026-analysis.md`, `voter-segmentation.md`, `coalition-mathematics.md`, `historical-parallels.md`, `media-framing-analysis.md`, `implementation-feasibility.md`, `forward-indicators.md`), `documents/<dok_id>.json` and `documents/<dok_id>-analysis.md`, optional supplementary files, `executive-brief_<lang>.md` (13, from translation), `article.md` (aggregator) and `pass1/` (gitignored). Subfolder names are not uniform: the downloader uses `committeeReports`, the registry `committee-reports`; realtime runs wrote `realtime-HHMM` and `realtime-pulse` folders while the registry says `realtime-monitor`.

### 8.3 Aggregator and renderer

- `npx tsx scripts/aggregate-analysis.ts --date D --subfolder S` (or `--all`): fails for a folder without `executive-brief.md`; writes `article.md` with front matter `date`, `subfolder`, `slug`, `source_folder`, `generated_at`, `language`, `layout`.
- `npx tsx scripts/render-articles.ts --date D --subfolder S [--lang en,sv|core|all | --core] [--all]`: aggregates first if `article.md` is missing; writes `news/<date>-<sub with / as ->-<lang>.html`; reads `executive-brief_<lang>.md` for a non-English lead and metadata.
- `npx tsx scripts/validate-article.ts [path]`: no path walks `analysis/daily/**/article.md`; exit 1 on any violation.
- `npx tsx scripts/check-analysis-language.ts [dir]`: default `analysis/daily`; exit 1 when an artifact reads as Swedish.

## 9. Newsroom run files, published articles and article lists *(2026-12-15, updated 2026-12-16)*

### 9.1 Run files (workflow artifacts only, 90 days)

| File | Main fields |
|---|---|
| `bundle.json` | `bundleVersion` 1, `bundleId`, `runDate`, `window` (`start`, `end`, `basisDate`), `documentSets` with `sha256`, `contextSources`, `election` |
| `<type>/documents.json` | per document: `dokId`, `title`, `published`, `organ`, `authors`, `significance`, `summary`, `fullTextExcerpt`, `sourceUrl` (https); optional `dates` |
| `context/<name>.json` | `name`, `fetchedAt`, `sourceUrls`, `digest` (at most 3,000 characters), `raw` |
| `handoffs/<type>/<role>.json` | see below |
| `articles/<type>/` | the parts, `article.md`, `article.sv.md` and `evidence.json`. Any other file there stops the job (`analyse/files.ts:67-79`) |
| `call-journal.jsonl` | one line when a call is reserved and one when it ends |
| `run-log.json` | `schemaVersion` 1, `runId`, `mode`, `stopReason`, `callRecords`, `articles` (outcomes), `jobs`, `notes`, `totals` |

A handoff (`analyse/handoff.ts`) is:

```text
schemaVersion 1, articleId, roleId, summary, confidence,
findings[]: statement, confidence (high | medium | low),
            evidence[]: source, excerpt, url (optional)
openQuestions[], adjustments[]
```

- `articleId` is `<runDate>-<documentType>`. `source` is a `dokId`, a digest name (`votes`, `calendar`, `imf`, `scb`, `riksbank`) or `election-result`.
- `url` is looked up in the bundle, never taken from the reply. Evidence from a digest has no `url`.
- At most 8 findings, 4 pieces of evidence each, and 12,000 characters. Evidence that names a source the role was not given is dropped.
- The excerpt is what the model copied, and it is kept in the handoff without being compared with the document. `analyse/originals.ts` makes that comparison (title, summary and the beginning of the text), but only to choose quotations for the translator; the handoff is not changed.

An article's outcome (`analyse/outcome.ts:88-105`) holds `articleId`, `documentType`, `status` (`ready`, `dropped`, `skipped`), `reason`, `detail`, `folder`, `files`, `title`, `words`, `specialists`, `gate` and `translation`. Every text and list has a maximum, and publish refuses a run log with an outcome that does not pass the check. Unknown extra fields are not refused.

### 9.2 Published article folder

`analysis/daily/<date>/<type>/` holds the parts (`executive-brief.md`, `synthesis-summary.md`, `intelligence-assessment.md`, `forward-indicators.md`, `risk-assessment.md`; another five for the election article), `documents/<dokId>-analysis.md`, `article.md`, `article.sv.md` and, since #16, `evidence.json`.

- `article.md` front matter: `date`, `subfolder`, `slug`, `source_folder`, `generated_at` (build time), `language`, `layout`. It has no title or description; those come from `executive-brief.md`.
- `article.sv.md` front matter has its own title and description.
- Only `.md` files and `evidence.json` are accepted, at most 30 files per article.
- `evidence.json` (`scripts/article-feed/evidence.ts`): `schemaVersion` 1, `articleId`, `covers` (`start`, `end`), `documents` (`id`, `title`, `published`, `url`), `specialists` (`role`, `summary`, `confidence`, `findings` with evidence, `openQuestions`) and optional `corrections` (`role`, `statement`, `reason`). An unknown field makes the file invalid.

### 9.3 Article page metadata

JSON-LD `NewsArticle`: `headline`, `description`, `datePublished` (the article date), `dateModified` (build time), `inLanguage`, `url`, `mainEntityOfPage` (a plain address), `isBasedOn`, `keywords`, `articleSection`. Headline and description are the shortened search versions. Addresses start with `https://riksdagsmonitor.com`, not the Netlify address the site is served from.

### 9.4 Article lists

| List | Source | Content | Limits |
|---|---|---|---|
| `rss.xml`, `rss_sv.xml` | top level of `news/` | title, description, link, date, category, language alternates | 50 newest; no text, evidence, version or change date |
| `data/news-articles.json` | JSON-LD of `news/**/*.html` | `slug`, `file`, `lang`, `headline`, `description`, `datePublished`, `dateModified`, `articleSection`, `wordCount`, `inLanguage`, `keywords`, `image`, `url` | one entry per page and language; not deployed |
| *(2026-12-16)* `feed/v1/index.json` (skimmed) | the list above, the source folders and `data/article-changes.json` | per article `id`, `version`, `status` (`published`, `withdrawn`), `type`, `publishedOn`, `changedOn`, `title`, `hasBody`, `hasEvidence`, number of `changes`, `url` | newest first; `schemaVersion` 1 |
| *(2026-12-16)* `feed/v1/articles/<id>.json` (skimmed) | the same | `covers`, `languages` (title, summary, page address, body as Markdown), `documents`, `evidence`, `changes`, `aiGenerated: true` | the body is `null` for articles from before 2026-12-15. `evidence.reviewed` is always `false`, with a note that the evidence is AI working notes that nobody has reviewed. New fields may be added; other changes need an agreement with Torgny (`feed.ts:8-9`) |

In the copy of `data/news-articles.json` read on 2026-12-15 (1,035 entries, generated 2026-12-08), `url` is empty in 571 entries, because the script reads `mainEntityOfPage['@id']` and current pages write a string. `keywords` is a list in 559 entries and a string in 476.

### 9.5 Outgoing notices

*(2026-12-16)* After a deploy, `scripts/notify-article-feed.ts` (skimmed) compares the feed index before and after and sends each subscriber a `POST` of `{ event, id, version }`, where `event` is `published`, `changed` or `withdrawn`. The signature is HMAC-SHA256 over `<timestamp>.<body>` with the subscriber's secret. Subscribers are a JSON list in the secret `FEED_SUBSCRIBERS`; without it nothing is sent. A failure here does not fail the deploy.

Incoming Stripe webhooks are checked the same way in `supabase/functions/_shared/billing/webhook-signature.ts`: HMAC-SHA256 over `<timestamp>.<raw body>`, header `t=…,v1=…`, 300 seconds' tolerance.

## 10. Newsroom: Claude calls, cost records and pull requests *(2026-12-16)*

From the focused scan at `bf9cce72`.

### 10.1 Claude calls

Every call goes through `callClaude(kind, agent, articleId, request)` in `scripts/newsroom/claude/gateway.ts:207-230`. A request is system text and a prompt; **no tools are offered to the model**. The answer is `ok` with a text, or an outcome from a closed list. It never throws.

| Kind | Model | Input, at most | Output, at most | Effort | Agent name |
|---|---|---:|---:|---|---|
| `specialist` | Sonnet 5.5 | 30,000 | 6,000 | medium | the role, such as `documents` |
| `writer` | Opus 5.5 | 40,000 | 16,000 | medium | `writer` |
| `writer-repair` | Opus 5.5 | 60,000 | 16,000 | medium | `writer` |
| `translation` | Sonnet 5.5 | 18,000 | 20,000 | low | `translator` |
| `translation-repair` | Sonnet 5.5 | 40,000 | 20,000 | low | `translator` |

Sizes are in tokens (`claude/limits.ts:17-23`). Other limits: $4.00 per run, 10 minutes per call, 3 attempts, and no new calls 55 minutes after the job started. The worst case of an article is $2.36, or $2.495 with the election specialist (`tests/newsroom/claude/prices.contract.test.ts`).

A new kind of call needs an entry in `CALL_KINDS` (`shared/types.ts:10`), in `CALL_KIND_LIMITS`, and in `articleWorstCaseMicros` (`claude/prices.ts:95-99`), which has its own list.

### 10.2 Cost records

Each attempt is one `CallRecord` (`shared/types.ts:91-112`): `callId`, `requestId`, `articleId`, `agent`, `kind`, `model`, `attempt`, tokens in, out and cached, `reservedMicros`, `costMicros`, `estimatedCostUsd`, `outcome`, `errorType`. Money is whole millionths of a dollar. `totals.byAgent` is worked out from the records every time the run log is written, and the pull request's cost table is made from it.

### 10.3 Pull requests

Through `gh api`, as the workflow's built-in user (`publish/github.ts`):

| Call | Sends | Use |
|---|---|---|
| `GET /repos/{repo}/pulls?state=open&head=…` | nothing | Find the date's pull request. One opened by someone else stops the job |
| `POST /repos/{repo}/pulls` | `title`, `body`, `head`, `base: main` | Open it. Not as a draft |
| `PATCH /repos/{repo}/pulls/{number}` | `title`, `body` | Update it |
| `GET /repos/{repo}/compare/main...{commit}` | nothing | Find the common commit |

The branch is `newsroom/<date>`. The text has one section per run between hidden marks, so a repeated job replaces its own section. It is at most 60,000 characters, and the oldest sections are left out first (`publish/pull-request-text.ts:210-230`).
