# Component Inventory: riksdagsmonitor

Each H3 heading is a canonical component name. The scope block in `reverse-engineering-timestamp.md` uses the same names. Sizes are line counts at commit `7013442c`. External library versions are in `technology-stack.md`.

## Browser (runtime in the visitor's browser)

### Browser Shared Library
- **Paths**: `src/browser/shared/` (13 files, about 1.5k lines)
- **Responsibility**: theme colours and breakpoints, logger, DOM helpers (loading, empty, and error overlays), resilient data loader (retry, fallback URLs, `localStorage` cache), safe storage, fallback UI, error boundary, Chart.js factory, registration of the Chart, D3, and PapaParse globals.
- **Depends on**: Chart.js, D3, PapaParse (as globals or peer dependencies).
- **Used by**: Homepage Dashboards, CIA Data Library, CIA Intelligence Dashboard Entry. Published as the npm package root.

### CIA Data Library
- **Paths**: `src/browser/cia/` with `cia/loaders/` (21 files, about 4.3k lines)
- **Responsibility**: CSV source map and contracts for CIA exports, CSV parsing and validation, panel loaders (overview, parties, top-10, voting, committees, election, ministries, demographics, documents, risk), the `CIADataLoader` facade, `CIADashboardRenderer` visualisations, election predictions, dashboard i18n (14 languages).
- **Depends on**: Browser Shared Library, `cia-data/` CSVs (same-origin) with a GitHub raw fallback.

### Homepage Dashboards
- **Paths**: `src/browser/main.ts`, `src/browser/lazy-loader.ts`, `src/browser/dashboards/` (12 files, about 10.0k lines), `src/browser/ui/back-to-top.ts`
- **Responsibility**: the entry point for `index*.html`, `dashboards/*.html`, and `politician-dashboard*.html`. Eager hero stats (`stats-loader.ts`) plus 11 lazily loaded dashboards: coalition status, election cycle, party, committees, coalition and voting, seasonal patterns, pre-election, anomaly detection, ministry, risk, politician.
- **Depends on**: Browser Shared Library, CIA Data Library (some loaders), `cia-data/`.
- **Notes**: the largest files are `ministry-dashboard.ts` (1,292), `party-dashboard.ts` (1,212), `anomaly-detection.ts` (1,199), and `committees-dashboard.ts` (1,088).

### CIA Intelligence Dashboard Entry
- **Paths**: `src/browser/cia-entry.ts`, `src/browser/cia/dashboard-init.ts`, `src/browser/shared/register-globals-bootstrap.ts`
- **Responsibility**: the entry point for `dashboard/index*.html`. Registers the globals before the CIA modules evaluate (import-order contract, tested by `cia-dashboard-entry-contract.test.ts`), then starts the CIA dashboard.
- **Depends on**: CIA Data Library, Browser Shared Library.

### Classic Browser Scripts
- **Paths**: `js/theme-init.js`, `js/theme-toggle.js`, `js/back-to-top.js`, `js/chart-init.js`, `public/js/` (byte-identical copies of two of those), `public/sw.js` (service worker, 236 lines)
- **Responsibility**: theme bootstrap without flash, theme toggle, back-to-top, Chart.js init for legacy translated articles (with the vendored Chart.js 4.4.1 UMD bundle in `js/lib/`), and offline caching with a build-id stamp.
- **Depends on**: vendored libraries in `js/lib/`.

### Static Site Pages
- **Paths**: `index*.html` (14), `politician-dashboard*.html` (14), `dashboards/*.html` (9 dashboards in 14 languages), `dashboard/index*.html` (14) with `dashboard/styles.css`, `styles.css` (14,165 lines), `styles/`, `images/`, `public/`, `manifest.json`
- **Responsibility**: hand-maintained, per-language HTML shells and the cyberpunk theme CSS. `dashboards/*` is generated from `index*` by `scripts/build-dashboard-pages.py`. Hero stats are baked in at deploy (`scripts/bake-stats-html.ts`).
- **Depends on**: Homepage Dashboards, CIA Intelligence Dashboard Entry, Classic Browser Scripts.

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
- **Depends on**: GitHub (Hack23/cia).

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

### Project Documentation Portfolio
- **Paths**: 35 root `*.md` files plus `PROJECT_DELIVERY_SUMMARY.txt`, `docs/` (`adr/`, READMEs, and generated `api/`, `coverage/`, `test-results/`, `cypress/`, `dependencies/`), data-folder READMEs, `.github/workflows/README.md`, `.github/prompts/README.md`
- **Responsibility**: product, architecture (current and future), ISMS and compliance, process, and newsroom-contract documentation. Mapped in `code-structure.md` (Documentation Map) and assessed in `code-quality-assessment.md`.

### Legacy and Orphan Scripts
- **Paths**: `scripts/committees-dashboard.ts` (1,369) with `scripts/committees-dashboard/`, `scripts/coalition-dashboard.ts` (1,223) with `scripts/coalition-dashboard/`, `scripts/back-to-top.ts`, `scripts/update-news-indexes-and-sitemap.py`, `scripts/update-dashboard-i18n.py`, `scripts/patch-dashboard-bootstrap.py`, `scripts/translate-propositions.cjs`, `scripts/add-language-switchers.sh`, `scripts/prompts/v2/`, `data/cia/`, `data/cia-exports/`
- **Responsibility**: none current (**hypothesis**). No HTML page loads the IIFE dashboards in `scripts/`, which duplicate `src/browser/dashboards/`. The Python, CJS, and shell scripts have zero references from workflows, `package.json`, tests, or docs. `data/cia*` is referenced only by `scripts/sync-cia-schemas.ts`. Candidates for removal after confirming with the owner.
