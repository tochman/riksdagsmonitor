# API Documentation: riksdagsmonitor

The system **exposes no server-side API**. It is a static site. Its API surfaces are:
(1) outbound APIs it consumes at build and run time, (2) the npm library API it publishes, (3) static machine-readable outputs that third parties may consume, and (4) internal CLI contracts between pipeline steps.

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

### 1.3 CIA data (browser and CI)

- **CI**: `.github/workflows/update-cia-csv-data.yml` resolves a `Hack23/cia` ref to a SHA and refreshes the tracked `cia-data/**/*.csv` and `cia-data/production-stats.json`. Helper scripts: `cia-data/download-csv.sh`, `refresh-dashboard-data.sh`, `validate-csv.sh`, `scripts/update-stats-from-cia.ts`, `scripts/load-cia-stats.ts` (env `CIA_EXTRACTION_SUMMARY_URL`).
- **Browser**: same-origin `GET /cia-data/<subsystem>/<file>.csv`. On failure it falls back to `https://raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/<file>.csv` (about 20 files; `src/browser/cia/sources.ts`, `src/browser/dashboards/*`). The CSV column contracts are declared in `src/browser/cia/csv-contracts.ts` and checked by `csv-validator.ts`. A fixture is built by `scripts/build-csv-contracts-fixture.ts`, with E2E coverage in `cypress/e2e/dashboards-per-chart/csv-contracts.cy.js`.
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

### Data loader contract (`src/browser/shared/data-loader.ts`)

- `loadText(source: DataSource, options?: LoadOptions)` tries `source.primary` and then `source.fallbacks[]` in order. Each URL gets `fetchWithRetry` (default 3 attempts, backoff 2000 ms times the attempt number). It caches in `localStorage` under `rdm_dl_<key>` with a default TTL of 7 days, evicts the oldest entries on `QuotaExceededError`, and throws once every source has failed.
- `loadCSV` parses with PapaParse when it is present and otherwise uses a simple parser. `loadJSON<T>` parses JSON.

## 3. Static machine-readable outputs (public contracts)

| Output | Producer | Format |
|---|---|---|
| `rss.xml`, `rss_<lang>.xml` (14) | `scripts/generate-rss.ts`, `scripts/rss/` | RSS 2.0 |
| `sitemap.xml` (13.5 MB) | `scripts/generate-sitemap.ts`, `scripts/sitemap-xml/` | Sitemap XML with `hreflang` |
| `sitemap*.html` (14) | `scripts/generate-sitemap-html.ts`, `scripts/sitemap-html/` | HTML |
| Article JSON-LD (`NewsArticle`, `isBasedOn`, breadcrumbs, FAQ) | `scripts/render-lib/jsonld.ts`, `article-head-metadata.ts` | schema.org JSON-LD |
| `data/news-articles.json` | `scripts/extract-news-metadata.ts` | JSON index of articles |
| `news/metadata/*.json` | newsroom workflows | quality metrics and workflow state (schemas `quality-metrics.schema.json`, `workflow-state.schema.json`) |
| `manifest.json`, `public/site.webmanifest`, `public/robots.txt` | static | PWA manifest, robots |

## 4. Internal CLI contracts (pipeline steps)

| Command (`package.json`) | Script | Input to output |
|---|---|---|
| `npm run download-data[:today/:weekly]` | `download-parliamentary-data.ts` | MCP to `analysis/daily/<date>/<sub>/documents/` plus manifest |
| `npm run aggregate-analysis` | `aggregate-analysis.ts --date --subfolder / --all` | `analysis/daily/<date>/<sub>/*.md` to `article.md` |
| `npm run render-articles` / `generate-news` | `render-articles.ts --all --lang all` | `article.md` to `news/*.html` (14 languages) |
| `npm run generate-news-indexes` | `generate-news-indexes.ts` (prebuild uses `generate-news-indexes/index.ts`) | news to `news/index*.html` |
| `npm run generate-rss`, `generate-sitemap`, `generate-sitemap-html`, `generate-political-intelligence` | see section 3 | |
| `npm run validate-article`, `validate-news`, `validate-translations`, `validate-exec-brief-translations`, `validate:mermaid`, `check:*` | validators | exit code gate |
| Analysis gate | `scripts/agentic/index.ts` (`validateAnalysisGate(dir)`) | analysis folder to `GateValidationResult` (pass/fail with failures) |

The article-type registry (`analysis/article-types.json`, schema `schemas/article-types.schema.json`) is the declared single source of truth for article types. Per its own description, only `horizon-context.ts` and `render-lib/aggregator/order.ts` consume it so far.
