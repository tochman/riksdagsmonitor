# Dependencies: riksdagsmonitor

Library versions are in `technology-stack.md`. This file covers **relationships**: the internal component graph, external runtime and service dependencies, and dependency risks. Sections marked *(2026-12-08)* come from the focused scan of the dashboards at commit `5e114186`; sections marked *(2026-12-14)* come from the focused scan of the newsroom at commit `418f9b25`; notes marked *(2026-12-16)* come from the focused scan at commit `bf9cce72`.

## Internal Component Dependencies

```mermaid
flowchart TD
  NEWSWF["Agentic Newsroom Workflows"] --> PDD["Parliamentary Data Downloader"]
  NEWSWF --> ECC["Economic and Agency Data Clients"]
  NEWSWF --> GATE["Analysis Gate"]
  NEWSWF --> AGG["Article Aggregator and Renderer"]
  NEWSWF --> VAL["Content Validators"]
  PDD --> MCPC["MCP Riksdag Client"]
  GATE --> AKB["Analysis Knowledge Base"]
  AGG --> AKB
  ECC --> AKB
  IDX["Site Index Generators"] --> AGG
  IDX --> SSP["Static Site Pages"]
  VPL["Vite Build Plugins"] --> SSP
  VPL --> IDX
  CIPL["CI and Release Pipelines"] --> VPL
  CIPL --> TESTS["Test Suites"]
  SYNC["CIA Data Sync"] --> SSP
  SSP --> HOME["Homepage Dashboards"]
  SSP --> CIAE["CIA Intelligence Dashboard Entry"]
  SSP --> CLS["Classic Browser Scripts"]
  HOME --> SHARED["Browser Shared Library"]
  HOME --> CIALIB["CIA Data Library"]
  CIAE --> CIALIB
  CIALIB --> SHARED
```

Text fallback:

- The Agentic Newsroom Workflows depend on the Parliamentary Data Downloader (which uses the MCP Riksdag Client), the Economic and Agency Data Clients, the Analysis Gate, the Article Aggregator and Renderer, and the Content Validators.
- The gate, the aggregator, and the economic clients all read or write the Analysis Knowledge Base.
- Site Index Generators depend on the aggregator output and the Static Site Pages. Vite Build Plugins consume both. CI and Release Pipelines drive the build and the Test Suites.
- CIA Data Sync feeds the data behind the Static Site Pages.
- In the browser, the Homepage Dashboards and the CIA Intelligence Dashboard Entry use the CIA Data Library, which uses the Browser Shared Library.

### Presentation layer dependencies *(2026-12-06)*

```mermaid
flowchart LR
  LOC["Interface Translation Layer: locales frame namespace"] --> FRAME["Shared Page Frame"]
  SECT["src/browser/frame/current-section.ts"] --> FRAME
  FRAME --> HOMEP["Direction A Homepage"]
  FRAME --> PCP["Public Content Pages"]
  FRAME --> AMP["Account and Members Pages"]
  FRAME --> SSP2["Static Site Pages"]
  DAF["Direction A Design Foundation"] --> HOMEP
  DAF --> PCP
  DAF --> AMP
  DAF --> SSP2
  LSS["Legacy Site Stylesheet"] -->|"overrides on ties"| DAF
  FONTS["Fontsource packages to public/fonts"] --> DAF
  THEME["shared/theme.ts chart palettes"] --> SSP2
```

Text fallback: the frame texts come from the `frame` namespace of the locale files and the menu from `current-section.ts`; the Shared Page Frame is written into the homepage, the public content pages, the account and members pages and the hand-maintained dashboard pages. All of them are styled by the Direction A Design Foundation, which depends on the self-hosted fonts, and by the Legacy Site Stylesheet, which comes later in the cascade and wins ties. Dashboard charts take colours from `src/browser/shared/theme.ts`.

- **Build scripts import browser modules**: `scripts/render-lib/chrome/header.ts` imports `src/browser/frame/current-section.ts`; `scripts/i18n-static-pages.ts` imports `src/browser/i18n/head-script.ts` and `languages.ts`; `scripts/generate-homepage/render.ts` imports `src/browser/cia/csv-utils.ts` and `src/browser/shared/analytics/periods.ts`. A change to those browser modules changes generated pages.
- **Frame texts are read from JSON at build time** (`scripts/render-lib/chrome/frame-text.ts` reads `src/browser/i18n/locales/<lang>.json`) and fail loudly, naming each key, when a locale lacks a frame text (`tests/design-foundation/header.test.ts`).
- **One stylesheet for every page**: all pages, including the 560 unmigrated news articles, link the same `styles.css`, so removing a legacy rule affects every page at once.

### Dashboard dependencies *(2026-12-08)*

```mermaid
flowchart LR
  DPH["Dashboard Pages and Hub"] --> SAG["Subscriber Access Gates"]
  DPH --> DFV["Dashboard Framework and Views"]
  DPH --> DCM["Dashboard Chart Modules"]
  SAG --> BILL["src/browser/billing/api.ts"]
  SAG --> ACCAPI["account API: subscription-status, members-file"]
  DCM --> DFV
  DCM --> SHARED2["Browser Shared Library"]
  DFV --> SHARED2
  DFV --> ANA["src/browser/shared/analytics"]
  DSB["Dashboard Summaries Builder"] --> DFV
  DSB --> ANA
  DSB --> CDE["CIA Data Exports"]
  DFV --> CDE
  DCM --> CDE
  SYNC2["CIA Data Sync"] --> CDE
  MEMB["scripts/build-members-content"] --> CDE
  MEMB --> ACCAPI
  CIAC["CIA Data Library csv-contracts.ts"] --> CDE
  I18N["Interface Translation Layer"] --> DFV
  I18N --> SAG
  I18N --> DCM
```

Text fallback: the dashboard pages depend on the gates, the framework and views, and the older chart modules. The gates use the billing API helpers and the account API (subscription status for the dashboard gate, members' files for the members' pages). The older chart modules mount their framework section and use the shared library. The framework and views use the shared library and the shared analytics. The summaries builder imports the views' pure builders and the shared analytics and reads and writes the CIA data exports, which the views and the older modules also read. CIA Data Sync refreshes the exports; the nightly members' content job reads them and uploads the members' files. The CSV contracts describe the exports. Texts come from the interface translation layer.

- **Build script imports browser modules** *(2026-12-08)*: `scripts/build-dashboard-summaries/build.ts` imports `src/browser/dashboard-views/summaries.ts`, `src/browser/cia/csv-utils.ts` and `src/browser/shared/analytics/records.ts`; `scripts/build-members-content/` imports `src/browser/cia/csv-utils.ts`, `src/browser/shared/analytics/periods.ts` and `supabase/functions/_shared/members/paths.ts`. A change to a summary builder changes the prebuilt CSVs and the browser parsers together.
- **Gate to members' code** *(2026-12-08)*: `src/browser/dashboards/gate.ts` imports `src/browser/members/access.ts` and `src/browser/billing/api.ts`; `src/browser/main.ts` imports the gate statically and every chart module dynamically.
- **Older modules to the framework** *(2026-12-08)*: each of the 10 older modules imports its view from `dashboard-views/existing/` and `mountWithCharts`; the views never import the older modules. No circular imports were seen in the files read.
- **Tests pin the CSV columns and canvases** *(2026-12-08)*: `csv-contracts.ts` (unit, runtime and Cypress) and the per-chart Cypress specs pin the older modules' files, columns and canvas ids, so moving or dropping an older chart changes those tests in the same change.

### Newsroom dependencies *(2026-12-14)*

```mermaid
flowchart LR
  WF["news-*.lock.yml"] --> PRE["news-prewarm action"]
  WF --> AGENT["Copilot agent"]
  AGENT --> DLC["download-parliamentary-data.ts"]
  DLC --> PD["scripts/parliamentary-data/"]
  PD --> MC["scripts/mcp-client/"]
  MC --> RENDER["riksdag-regering MCP (Render)"]
  AGENT --> FETCH["imf-fetch, scb-fetch, riksbank-fetch, fetch-voting-records, fetch-calendar"]
  FETCH --> MC
  FETCH --> PDP["parliamentary-data/data-persistence.ts"]
  AGENT --> AGGA["aggregate-analysis.ts"]
  AGGA --> RLA["render-lib/aggregator/"]
  RLA --> ATR["render-lib/article-types.ts"]
  ATR --> REG["analysis/article-types.json"]
  AGENT --> RA["render-articles.ts"]
  RA --> RLA
  RA --> RLART["render-lib/article.ts"]
  AGENT --> VA["validate-article.ts"]
  VA --> VAL["scripts/validators/article/"]
  VAL --> ATR
  AGENT --> CAL["check-analysis-language.ts"]
  AGENT --> SO["gh-aw safe outputs"]
  FB["news-pat-pr-fallback.yml"] --> WF
```

Text fallback: the compiled workflow runs the pre-warm action and the agent. The agent calls the download CLI, which goes through `scripts/parliamentary-data/` to the MCP client and the Render server; the other fetch CLIs use the MCP client or HTTPS and share `data-persistence.ts`. The aggregator CLI and the renderer both use `render-lib/aggregator/`; the aggregator, the renderer's word-floor and the article validator read the type registry through `render-lib/article-types.ts`. The language check stands alone. The PR leaves through gh-aw safe outputs, and the fallback workflow listens for every news workflow's completion. `scripts/analysis-reader.ts` is used only for three types (`scripts/types/article.ts`), and `scripts/analysis-references.ts` has no importer.

### Newsroom pipeline and article output dependencies *(2026-12-15, updated 2026-12-16)*

```mermaid
flowchart LR
  COL["newsroom collect"] --> BUN["bundle contract"]
  BUN --> ANA["newsroom analyse"]
  ANA --> DOOR["claude gateway"]
  DOOR --> BUD["budget guard"]
  DOOR --> JRN["journal and run log"]
  ANA --> AGG["render-lib/aggregator"]
  ANA --> TRA["newsroom translate"]
  TRA --> DOOR
  ANA --> OUT["run log outcomes and article files"]
  OUT --> PUB["newsroom publish"]
  PUB --> AGG
  PUB --> PAG["render-lib/article-pages"]
  AGG --> DAILY["analysis/daily"]
  PAG --> NEWS["news pages"]
  NEWS --> META["extract-news-metadata"]
  NEWS --> RSS["generate-rss"]
  META --> JSON["data/news-articles.json"]
  JSON --> FEED["build-article-feed"]
  DAILY --> FEED
  FEED --> DIST["dist, deployed"]
  RSS --> DIST
  NEWS --> DIST
```

Text fallback: collect writes the bundle that analyse reads. Every Claude call, also the translator's, goes through one gateway, which asks the budget guard and writes the journal and the run log. Analyse and publish both call the site's own aggregator, so a run and the site build must give the same `article.md`. Publish also renders the pages with the same code as `prebuild`. The article list and RSS are made from the finished pages, not from the source folders. The article feed is made from the list, the source folders and `data/article-changes.json`. The feed, RSS and the pages reach `dist/`; `data/news-articles.json` does not.

Import rules that tests enforce *(2026-12-16)*:

- Only `claude/client.ts` may import the Anthropic SDK (`tests/newsroom/claude/single-door.test.ts`).
- The push step, which holds the GitHub token, may load only Node modules and nothing that handles article text (`tests/newsroom/publish/imports.test.ts:42-53`).
- `analyse/` has a fixed number of modules, and `outcome.ts`, which publish reads, imports no other module of `analyse/` (`tests/newsroom/analyse/imports.test.ts:33-51`).

### Module-level notes

- `src/browser/` has a clean layering: `shared` has no imports from `cia` or `dashboards`, and `cia` imports `shared`. Dashboards import `shared` and some `cia` modules. No circular imports were observed in the files read. A full graph was not computed.
- `scripts/` uses a **shim-to-folder** pattern: `scripts/X.ts` re-exports `scripts/X/`. Cross-folder imports go through `scripts/types/` and `scripts/html-utils.ts`. `tsconfig.scripts.json` declares the path aliases `@scripts/*` and `@types/*`.
- Browser code and scripts share no source. The browser library is built separately (`tsconfig.lib.json`). *(2026-12-06/2026-12-08: no longer true; several build scripts import browser modules, listed above.)*
- Tests import scripts directly, so the shims exist partly to keep test imports stable.

## External Runtime and Service Dependencies

| Dependency | Type | Used by | Criticality | Failure handling |
|---|---|---|---|---|
| riksdag-regering MCP server (`riksdag-regering-ai.onrender.com`) | Hosted MCP (Render.com) | Parliamentary Data Downloader, agents | **Critical** for the newsroom | Pre-warm, retry, timeout, retry queue; calendar has a scrape fallback. *(2026-12-14)* Reachable anonymously without a session from a plain Actions job |
| AWF MCP gateway (inside gh-aw) | gh-aw infrastructure | MCP Riksdag Client | Critical in workflows | Falls back to the direct URL when no gateway key is set |
| Anthropic Claude through GitHub Copilot and gh-aw | AI service | Agentic Newsroom Workflows | Critical for content | `max-turns`, `max-ai-credits`; a failed run produces no PR. *(2026-12-14)* No direct Anthropic API client exists in the repository. *(2026-12-15)* The Newsroom Pipeline now calls the Claude API directly through `@anthropic-ai/sdk` |
| *(2026-12-16)* Claude API (`api.anthropic.com`) | AI service | Newsroom Pipeline, analyse job only | Critical for new articles | At most 3 attempts per call, 10 minutes per call, $4.00 per run; a call that fails becomes an outcome of the article, not a crash |
| *(2026-12-15)* Netlify | Hosting | CI and Release Pipelines | Critical for production | Draft is probed before it is published; a rollback is a restore by hand in Netlify |
| GitHub (Actions, Pages, raw content, API) | Platform | everything; the browser fallback reads `raw.githubusercontent.com` | Critical | GitHub Pages is DR for S3 |
| Hack23/cia repository CSV exports | Upstream data | CIA Data Sync, browser fallback | High for dashboards | Local `cia-data/` copy committed; nightly PR. *(2026-12-08)* No freshness check: a stale upstream export (the ballot export ends 2025-02-26) passes every gate |
| IMF (Datamapper and SDMX) | REST | Economic and Agency Data Clients | Medium | Pre-flight gate writes `imf-unavailable.flag`; agents annotate degradation |
| World Bank, SCB (via MCP on onrender.com), Statskontoret, Riksbank | REST or MCP | Economic and Agency Data Clients | Medium | Per-client error handling |
| Sifo, Novus, Demoskop sites; lagradet.se; riksdagen.se | HTML scrape | polling, Lagradet, calendar fallback | Low to medium | Versioned cache keeps the last good data |
| AWS S3, CloudFront, IAM (account 172017021075) | Hosting | CI and Release Pipelines | Critical for production. *(2026-12-15)* No longer used | Manual redeploy; GitHub Pages DR |
| npm registry | Packages | CI | High | `npm ci` with a lockfile; retries for htmlhint and linkinator installs |
| Supabase, Stripe, email provider *(2026-12-06)* | Account, billing and alert services behind `/api/*` | Account and Members Pages, Shared Page Frame (session check) | Medium (paid tier only) | The frame and free pages keep working when the session check fails (`session-state.ts`); members' content stays hidden |
| *(2026-12-08)* `GET /api/subscription-status` | Account API | Subscriber Access Gates | High for the 10 subscriber dashboards | `unavailable` shows an alert and mounts nothing; not cached, so the next page asks again; other results cached 5 minutes |
| *(2026-12-08)* Riksdag open-data votes API | REST (data.riksdagen.se) | `scripts/build-members-content/` nightly | Medium (members' voting histories) | A member whose votes fail keeps last night's file; any failure exits non-zero |

## Dependency Management

- **Lockfile**: `package-lock.json` is committed and installs use `npm ci`. All direct versions are exact pins (no `^` or `~`).
- **Dependabot**: `.github/dependabot.yml` covers npm and GitHub Actions, with grouped updates. About 596 dependabot commits appear in 2026.
- **Review gates**: `dependency-review.yml` on PRs, CodeQL, OpenSSF Scorecard, `npm audit` at `audit-level=high`.
- **Peer dependencies**: the published library declares Chart.js, the annotation plugin, D3, and PapaParse as optional peers.
- **Vendored code**: `js/lib/` holds Chart.js, D3, annotation, the date-fns adapter, and Mermaid. Except for Mermaid, these are not managed by npm or Dependabot, so they lag npm (see `technology-stack.md`).
- **SBOM**: `release.yml` generates an SPDX SBOM and SLSA provenance (doc claim, confirmed by workflow step names). `package.json` has an `x-external-mcp` manifest field, currently empty.

## Dependency Risks

| Risk | Evidence | Impact | Note |
|---|---|---|---|
| Single external parliamentary data source | `DIRECT_MCP_SERVER_URL` on onrender.com | Newsroom halts or produces degraded artifacts if the server is down or altered | Integrity: the agents trust its responses; the evidence-citation gate checks presence, not authenticity |
| Unpinned `@playwright/mcp@latest` | `.github/copilot-mcp.json` | Supply-chain drift in the Copilot agent environment | Pin a version |
| Vendored libraries outside Dependabot | `js/lib/*` | Missed security fixes for legacy article charts | Generate from npm, as already done for Mermaid |
| Dual TypeScript toolchains | `typescript` (6.x alias) and `typescript-7` | Maintenance overhead and possible divergence | Migration not finished |
| Dev-only dependency set | All runtime libraries are devDependencies or peers | Correct for a static site; the npm package consumer supplies the peers | Informational |
| Caret range on i18next *(2026-12-06)* | `"i18next": "^27.2.10"`, the only non-exact pin | A lockfile refresh can move the translation runtime | Pin exactly, like every other dependency |
| No IaC for AWS resources | Names hard-coded in `deploy-s3.yml` | Configuration drift; documented controls (replica, WAF) cannot be verified | See `architecture.md` |
| *(2026-12-08)* Stale upstream ballot export | `view_riksdagen_committee_ballot_decision_party_summary.csv` latest `vote_date` 2025-02-26 | All four free dashboards and every ballot-derived subscriber figure stop at early 2025; "this session" means 2024/25 with one ballot | Needs an upstream refresh or a maintainer decision; new data sources are out of the intent's scope |
| *(2026-12-08)* Thin or partial exports | ministry effectiveness (one ministry), pre-election quarterly (3 rows), member behaviour (26 members), coalition alignment (no period) | Findings that read as complete but cover a sliver | Show coverage in the finding or switch to a fuller export already present (for example the ministry productivity matrix) |
| *(2026-12-08)* Duplicate copies of exports | coalition alignment in `coalition/`, `distribution/`, `party/`; ministry and risk files in two folders; summary and root copies of committee files | Dashboards may read different copies of "the same" data after a partial refresh | Pick one path per export in `csv-contracts.ts` |
| *(2026-12-08)* Missing exports for drawn figures | no answer timing, no interpellation answers, no per-member document lists, no speeches, no photos | Some board figures cannot be built from current data | Dropped or replaced per review with the maintainer's approval (initiative brief) |
| *(2026-12-14)* Two Render-hosted MCP servers with cold starts | `riksdag-regering-ai.onrender.com`, `scb-mcp.onrender.com` | A first call after idle can exceed the 30 s client timeout; the old runs spent up to 2 minutes warming | Keep a warm-up step before the collect step |
| *(2026-12-14)* Collect outputs scattered over three trees | `analysis/daily/`, `analysis/data/`, `data/` | A run's pull request picks up side files unless staging is selective | Decide which outputs a run commits |
| *(2026-12-16)* One supplier for writing and any review of it | Two priced models, both from Anthropic (`scripts/newsroom/claude/prices.json`) | A reviewer can share the blind spots of the model it reviews | A different model or a clearly different brief, as US-0209 says |
