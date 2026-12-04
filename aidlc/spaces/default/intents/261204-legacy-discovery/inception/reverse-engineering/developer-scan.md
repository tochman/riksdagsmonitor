# Developer Code Scan: riksdagsmonitor

- Repo: `riksdagsmonitor` (unrecorded project-root repo)
- Breadth: full scan of `./`
- Depth: Comprehensive
- Commit: `7013442c526d635cef025a1adf1f30262429c29c` (HEAD on `main`, 2026-11-30 "mermaid missing")
- Scan date: 2026-12-04
- Method: tracked files listed with `git ls-files` (this honours `.gitignore`), folder by folder. Configs, entry points, and representative modules were read. Generated or vendored trees were sized and sampled at directory level only. No build, test, or program was run.

## Developer Code Scan Results

### Scan Coverage

- **Analyzed deeply** (read and understood: configs in full, entry points in full, modules sampled by header and key functions):
  - `package.json`, `package-lock.json` (presence and version only), `vite.config.js`, `vitest.config.js`, `eslint.config.js`, `cypress.config.js`, `typedoc.json`, `tsconfig.browser.json`, `tsconfig.lib.json`, `tsconfig.scripts.json`, `tsconfig.npm-scripts.json`, `tsconfig.typedoc.json`, `knip.json`, `.sonarcloud.properties`, `.npmrc`, `.nvmrc`, `.gitignore`, `.gitattributes`, `.htmlhintrc`, `CODEOWNERS`, `manifest.json`, `budget.json`
  - `src/browser/` (50 TS files, about 15.4k lines): `main.ts`, `cia-entry.ts`, `lazy-loader.ts`, `shared/`, `cia/`, `cia/loaders/`, `dashboards/`, `ui/`
  - `js/*.js` (4 classic scripts) and `public/` (`sw.js`, `js/`, `robots.txt`, `site.webmanifest`)
  - `scripts/` (541 code files, about 80.7k lines; TS, plus 4 Python, 4 CJS, 1 MJS, 6 shell): all top-level entry points by header; subpackages `mcp-client/`, `parliamentary-data/`, `download-parliamentary-data/`, `render-lib/` (incl. `aggregator/`, `markdown/`), `agentic/` (analysis gate), `validators/`, `imf/`, `imf-fetch/`, `statskontoret/`, `generate-news-indexes/`, `political-intelligence/`, `rss/`, `sitemap-xml/`, `sitemap-html/`, `types/`, `data-transformers/`, `normalize-static-html-chrome/`, `fetch-calendar/`, `analysis-reader/`, `roll-forward-pirs/`, `committees-dashboard/`, `coalition-dashboard/`, `backfill-lib/`, `translation-dictionary/`, `rewrite-article-metadata/`, `audits/`
  - `tests/` (249 Vitest files, 12 of them JS) and `cypress/` (22 specs plus support)
  - `.github/workflows/` (25 standard `.yml`, 14 agentic `news-*.md` sources, 14 compiled `.lock.yml`, README), `.github/actions/`, `.github/prompts/`, `.github/aw/`, `.github/copilot-mcp.json`, `.github/copilot-instructions.md`, `.github/dependabot.yml`, `.github/labeler.yml`, `.github/release-drafter.yml`
  - `schemas/`, `data/` (JSON/CSV state files), `cia-data/` (scripts, README, manifests; CSV payloads sized only)
  - Root documentation set: `README.md`, `AGENTS.md`, `SKILLS.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `FLOWCHART.md`, `STATEDIAGRAM.md`, `MINDMAP.md`, `SWOT.md`, all `FUTURE_*.md`, `SECURITY.md`, `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `CRA-ASSESSMENT.md`, `BCPPlan.md`, `End-of-Life-Strategy.md`, `FinancialSecurityPlan.md`, `WORKFLOWS.md`, `Article-Generation.md`, `TESTING.md`, `RELEASE_PROCESS.md`, `TRANSLATION_GUIDE.md`, `LABELS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `media-framing-analysis.md`, `SwedishElection2026PoliticalAttacks.md`, `PROJECT_DELIVERY_SUMMARY.txt`. Each was read for header metadata, purpose, and structure, and checked mechanically for dangling code-path references.
  - `docs/` hand-written files: `docs/API_README.md`, `docs/JSDOC_README.md`, `docs/adr/`
  - `analysis/` hand-maintained parts: `analysis/README.md`, `analysis/article-types.json`, `analysis/methodologies/`, `analysis/templates/` (READMEs and headers)
- **Skimmed only** (directory-level sizing, naming, and date range; a few files sampled):
  - `analysis/daily/` (13,724 AI-generated artifacts, 2026-03 to 2026-06-13), `analysis/weekly/`, `analysis/monthly/`, `analysis/data/`, `analysis/imf/`, `analysis/worldbank/`, `analysis/statskontoret/`, `analysis/reference/`, `analysis/audits/`, `analysis/metadata-backfill/`, `analysis/schemas/`
  - `news/` (6,142 generated article HTML and metadata files, 2026-02-10 to 2026-06-13)
  - Generated or derived root HTML and XML: `index*.html`, `politician-dashboard*.html`, `political-intelligence*.html`, `sitemap*.html`, `sitemap.xml`, `rss*.xml`, `dashboard/`, `dashboards/`
  - `.github/agents/` (25 files) and `.github/skills/` (92 `SKILL.md`): counted and catalogued by name, not read in full
  - `scripts/prompts/`, `scripts/build-dashboard-pages.snapshot/`
  - `styles.css` (14,165 lines), `styles/`, `images/`, `public/images/`
  - `.devcontainer/`, `.zap/`
- **Left out** (not opened; "What to Skip" or brief exclusions):
  - `node_modules/` (dependencies; gitignored)
  - `dist/`, `builds/`, `.vite/`, `.cache/` (build output; gitignored)
  - `js/lib/` (112 vendored third-party bundles: Chart.js, D3, Mermaid, date-fns adapter)
  - `docs/api/` (TypeDoc output), `docs/coverage/` (coverage report; only the top-level summary percentages were read), `docs/test-results/`, `docs/cypress/`, `docs/dependencies/` (generated reports)
  - `.claude/`, `aidlc/`, `aidlc.settings.json`, the AI-DLC block of `.gitignore` (AI-DLC install), `.thadeus/` (untracked tool directory)

### Packages Found

This is one npm package (`riksdagsmonitor@1.0.102`, ESM, Apache-2.0) with no workspaces. It has these logical modules:

- `src/browser/shared` — library — TypeScript — theme, logger, DOM utilities, resilient data loader (retry, localStorage cache, fallback URLs), chart factory, error boundary, global-lib registration. Published to npm as `riksdagsmonitor` and `riksdagsmonitor/shared/*`.
- `src/browser/cia` — library — TypeScript — CIA (Citizen Intelligence Agency) CSV contracts, sources, validators, loaders, visualisations, election predictions, i18n. Published as `riksdagsmonitor/cia/*`.
- `src/browser/dashboards` — UI — TypeScript — 12 lazily loaded Chart.js/D3 dashboards (coalition, election cycle, party, committees, seasonal, pre-election, anomaly, ministry, risk, politician, stats). Published as `riksdagsmonitor/dashboards/*`.
- `src/browser/main.ts`, `cia-entry.ts`, `lazy-loader.ts` — UI entry points (Vite module entries for the homepages, dashboard pages, and the CIA dashboard).
- `js/` — UI — JavaScript — classic scripts: theme init and toggle, back-to-top, `chart-init.js` (for legacy article charts).
- `public/sw.js` — UI — JavaScript — service worker with build-id stamping.
- `scripts/` (build-time and CI CLI tooling, Node 26 run through `tsx`):
  - Data acquisition: `mcp-client/` (JSON-RPC 2.0 client for the `riksdag-regering` MCP server), `parliamentary-data/` and `download-parliamentary-data/`, `fetch-calendar/`, `imf/` with `imf-fetch/` and `check-imf-connectivity.ts`, `scb-*`, `world-bank-*`, `statskontoret/`, `riksbank-fetch.ts`, `polling-fetch.ts`, `lagradet-fetch.ts`, `rir-followups-client.ts`, `fetch-voting-records.ts`, CIA schema sync, validation, and stats scripts
  - Analysis governance: `agentic/` (blocking analysis gate with 22 checks), `analysis-reader/`, `roll-forward-pirs/`, `statistical-claims-detector.ts`, `check-*-language.ts`, `check-headline-quality.ts`
  - Publishing: `aggregate-analysis.ts` with `render-lib/aggregator/` (analysis artifacts to `article.md`), `render-articles.ts` with `render-lib/` (unified/remark/rehype with sanitisation to HTML in 14 languages), `generate-news-indexes/`, `rss/`, `sitemap-xml/`, `sitemap-html/`, `political-intelligence/`, `normalize-static-html-chrome/`, `fix-hreflang.ts`, `optimize-images.ts`, `copy-vendor-mermaid.ts`, `bake-stats-html.ts`, `minify-dist.ts`
  - Build plugins: `vite-plugin-static-pages.js` (emits about 3,500 static pages outside Rollup) and `vite-plugin-sw-build-id.js`
  - Validation: `validators/` (article, mermaid, news and executive-brief translations), `validate-*.ts`, `test-article-headers.ts`
  - Deploy: `deploy-s3.sh`, `fix-s3-mimetypes.sh`, `gh-aw-pat-pr-fallback.sh`, `mcp-setup.sh`
  - Legacy or orphan candidates: `committees-dashboard.ts` and `coalition-dashboard.ts` (browser IIFEs in `scripts/`, excluded from `tsconfig.scripts.json`), and 4 Python scripts plus `translate-propositions.cjs` and `add-language-switchers.sh` (see Technical Debt Signals)
- `.github/workflows/news-*.md` — agentic workflow sources (GitHub Agentic Workflows, `gh-aw`), compiled to `.lock.yml`. They run Claude (`claude-opus-5.5`; translation uses `claude-sonnet-4.6`) with modular prompts from `.github/prompts/`.

### Build System

- **Type**: npm with Vite 8 (static multi-page site), `tsc` (library build to `dist/lib`), `tsx` (scripts), TypeDoc (API docs)
- **Config Files**: `package.json`, `vite.config.js`, `vitest.config.js`, `cypress.config.js`, `tsconfig.*.json` (5), `typedoc.json`, `eslint.config.js`, `knip.json`, `.htmlhintrc`, `.npmrc` (`audit-level=high`), `.nvmrc` (`26`)
- **Build Dependencies**:
  - `npm run build` = `prebuild` (a 16-step `tsx` chain: optimize images, generate article-types doc, copy vendor Mermaid, CSV-contract fixture, aggregate analysis, render articles (all languages), news indexes, news metadata, HTML sitemap, political-intelligence pages, RSS, XML sitemap, normalise chrome, backfill translated chrome, strip legacy script tags, fix hreflang), then `vite build`, then `postbuild` (copies RSS, sitemap, `cia-data/`, and manifest into `dist/`)
  - The Vite inputs are 14 `index*.html`, 14 `politician-dashboard*.html`, 14 `dashboard/index*.html`, plus `dashboards/*` through page sets. News articles, sitemaps, and political-intelligence pages go through `staticPagesPlugin`.
  - `npm run build:lib` runs `tsc -p tsconfig.lib.json` (from `src/browser` to `dist/lib`) and `tsconfig.npm-scripts.json`. `prepublishOnly` runs lint, `build:lib`, and test.

### APIs Discovered

- MCP (JSON-RPC 2.0 over HTTP) — `scripts/mcp-client/` — client methods for documents, members, votes, speeches, reports, and calendar. Tools invoked: `search_dokument`, `get_dokument_innehall`, `search_voteringar`, `get_voting_group`, `search_ledamoter`, `search_anforanden`, `search_regering`, `get_propositioner`, `get_motioner`, `get_interpellationer`, `get_fragor`, `get_betankanden`, `get_calendar_events` (13 tool names). The direct endpoint is `https://riksdag-regering-ai.onrender.com/mcp`. Inside `gh-aw` it resolves to the AWF MCP gateway (`host.docker.internal:8080`).
- REST (outbound) — `scripts/imf/` (IMF Datamapper and SDMX 3.0; optional `IMF_SDMX_SUBSCRIPTION_KEY`), `scripts/world-bank-client.ts` (World Bank v2 API), `scripts/scb-client.ts` (SCB PxWeb v2 through an MCP server), `scripts/statskontoret/`, `scripts/riksbank-fetch.ts`, `scripts/polling-fetch.ts` (Sifo, Novus, Demoskop page scrape), `scripts/lagradet-fetch.ts`, `scripts/fetch-calendar/scraper` (riksdagen.se calendar scrape fallback)
- Static HTTP (browser) — `src/browser/**` loads `/cia-data/**/*.csv` same-origin, falling back to `raw.githubusercontent.com/Hack23/cia/master/service.data.impl/sample-data/*` (about 20 CSV endpoints)
- Published library API — npm `exports` map: `.`, `./shared`, `./shared/*`, `./cia/*`, `./dashboards/*`, `./ui/*`
- Public static outputs (consumer-facing contracts): `rss*.xml` (14), `sitemap.xml`, `sitemap*.html`, JSON-LD `NewsArticle` in article HTML, `data/news-articles.json`
- No server-side HTTP API exists. The site is static and served from S3 and CloudFront.

### Frameworks & Libraries

- TypeScript — `npm:@typescript/typescript6@6.0.3` aliased as `typescript`, plus `typescript-7` (`typescript@7.0.2`) side by side — language
- Vite — 8.3.6 — bundler and dev server
- Vitest — 5.1.0 (with `@vitest/coverage-v8` and `@vitest/ui` 5.1.0), `happy-dom` 21.0.4 — unit tests
- Cypress — 16.2.1 (optional dependency), `start-server-and-test` 3.0.13 — E2E
- Chart.js — 4.6.1 (npm peer and dev dependency); a vendored Chart.js 4.4.1 UMD bundle in `js/lib/` serves legacy articles — charts
- chartjs-plugin-annotation 3.1.0 (vendored 3.0.1), D3 7.9.2 (vendored 7.9.0), PapaParse 5.7.0 — visualisation and CSV
- Mermaid — 12.3.0 (vendored copy under `js/lib/mermaid/`) — diagrams in articles
- unified / remark-parse 11 / remark-gfm 4 / remark-rehype 11 / rehype-raw 7 / rehype-sanitize 6 / rehype-stringify 10 / rehype-autolink-headings 7 — Markdown to HTML
- gray-matter 4.0.3, js-yaml 5.5.0, ajv 8.20.0 with ajv-formats 3.0.1, json-schema-to-typescript 16.0.0 — frontmatter, YAML, schema validation, typegen
- sharp 0.35.5 — image optimisation; minify 15.3.1 — dist minification; jszip 3.10.2
- ESLint 10.14.0, typescript-eslint 8.72.1, knip 6.44.1, htmlhint 1.9.2, TypeDoc 0.28.20 — quality tooling
- worldbank-mcp 1.0.1 — MCP server package (dev dependency)
- Runtime: Node.js >= 26 (`engines`, `.nvmrc`)

### Test Coverage

- **Test Directories**: `tests/` (249 files: about 3,810 statically counted `it`/`test` cases; subfolders `agentic/`, `parliamentary-data/`, `mcp-client/`, `imf/`, `imf-fetch/`, `fetch-calendar/`, `validators/`, `generate-news-indexes/`, `pir-status-contract/`, `backfill-article-metadata/`, `helpers/`), `cypress/e2e/` (22 specs: homepage, accessibility, dashboards and per-chart dashboard specs, news, sitemap, multi-language sanity)
- **Test Frameworks**: Vitest (happy-dom, forks pool, `maxWorkers: 1`), Cypress
- **Coverage Config**: present. In `vitest.config.js`: v8 provider, thresholds lines 80 / statements 80 / functions 70 / branches 70, `all: true`, include `src/browser/**`, `js/**`, `scripts/**`. There are 159 explicit exclude entries (browser-only and CLI glue). The committed report (`docs/coverage/`, v1.0.102) shows 86.88% statements, 77.4% branches, 91.3% functions, and 87.94% lines over the included set.

### Code Quality Indicators

- **Linting**: ESLint flat config at `eslint.config.js` (`@typescript-eslint/no-explicit-any: error`, `no-unused-vars`, `no-undef`); it ignores `cypress/**`, `js/lib/**`, and generated docs. HTMLHint uses `.htmlhintrc`. Knip runs dead-code checks (`knip.json`, CI `knip.yml`). SonarCloud uses `.sonarcloud.properties` (sources `src`, `scripts`). TypeScript runs strict mode in browser and scripts configs.
- **CI/CD**: `quality-checks.yml` (ESLint, HTMLHint, linkinator), `javascript-testing.yml` (tsc type-check for browser and scripts, TypeDoc, Vitest with coverage, Vite build, multi-language Cypress, Node nightly canary), `codeql.yml`, `dependency-review.yml`, `scorecards.yml`, `knip.yml`, `lighthouse-ci.yml`, `zap-scan.yml` (DAST), `test-homepage.yml` / `test-dashboard.yml` / `test-news.yml` (Cypress), `translation-validation.yml`, `exec-brief-translation-checks.yml`, `release.yml` (SBOM, SLSA attestations, GitHub Pages DR deploy), `deploy-s3.yml` (manual dispatch; OIDC role; S3 and CloudFront), `update-cia-csv-data.yml` (daily 03:30 UTC CIA refresh PR), 14 agentic news workflows, `compile-agentic-workflows.yml`, `agentics-maintenance.yml`, `news-pat-pr-fallback.yml`. All jobs use `step-security/harden-runner` and SHA-pinned actions.
- **Documentation**: very large. 35 root-level Markdown documents (about 44k lines), 120 `.github` agent, skill, and prompt files, about 90 `analysis/` methodology and template documents, 2 ADRs, and committed generated docs (TypeDoc, coverage, test results). Files carry ISMS-style headers (Owner, Version, Last Updated, Next Review). Source JSDoc is extensive and adds custom `@intelligence`, `@business`, and `@marketing` tags.

### Technical Debt Signals

- **Doc and code version drift.** `README.md` states Vite 8.1.3, Chart.js 4.5.1, Vitest 4.1.10 ("2,890 unit tests ... 70% line coverage"), Cypress 15.18.1, TypeScript 6.0.2 / 7.0.1-rc, and Claude Opus 4.8. `package.json` has Vite 8.3.6, Chart.js 4.6.1, Vitest 5.1.0, Cypress 16.2.1, and TS 6.0.3 / 7.0.2, and the workflows use `claude-opus-5.5` (upgraded 2026-10-02, PR #3451). The coverage threshold is 80%.
- **Removed feature still documented.** `README.md` says "SRI via `vite-plugin-sri-gen`", but `vite.config.js` documents that plugin's removal.
- **Dangling file references in docs** (mechanical check of `scripts|src|js|tests|...` paths): `PROJECT_DELIVERY_SUMMARY.txt` (dated 2025-01-20) references 6 `.js` scripts that no longer exist. `TESTING.md` has 7 of 23 missing (e.g. `src/browser/cia/visualizations.js`, `tests/imf-client.test.ts`). `STATEDIAGRAM.md` has 3 of 5, `BCPPlan.md` 3 of 4, `cia-data/README.md` 2 of 3 (`js/risk-dashboard.js`, `js/election-cycle-dashboard.js`), `analysis/README.md` 2 of 10 (`scripts/analysis-framework/*`), `ARCHITECTURE.md` 3 of 41, and `Article-Generation.md` 6 of 71 (`js/article-*.mjs`). `docs/JSDOC_README.md` describes `stats-loader.js`, `cia-data-loader.js`, and similar files, but the code is now TS and documented by TypeDoc.
- **Overdue document reviews.** 17 documents declare "Next Review" dates between 2026-05-20 and 2026-09-02, all before the scan date (2026-12-04): `ARCHITECTURE.md`, `FLOWCHART.md`, `STATEDIAGRAM.md`, `MINDMAP.md`, `SWOT.md`, `CRA-ASSESSMENT.md`, `BCPPlan.md`, `WORKFLOWS.md`, `THREAT_MODEL.md`, `SECURITY.md`, `CONTRIBUTING.md`, `FUTURE_ARCHITECTURE.md`, `FUTURE_FLOWCHART.md`, `FUTURE_STATEDIAGRAM.md`, `FUTURE_SWOT.md`, `FUTURE_MINDMAP.md`, `FUTURE_THREAT_MODEL.md`. `FUTURE_DATA_MODEL.md` and `FUTURE_WORKFLOWS.md` are still in date (2027). Several documents carry two conflicting "Next Review" dates (e.g. `FLOWCHART.md`: 2026-08-06 and 2026-05-25).
- **Content generation stopped mid-2026 in the committed tree.** The newest `news/` and `analysis/daily/` items are dated 2026-06-13. Since 2026-06-15 there have been 751 commits, mostly dependabot, releases (v1.0.98 to v1.0.102), and gh-aw upgrades.
- **Orphan scripts** (0 references from workflows, package scripts, tests, or docs): `scripts/update-news-indexes-and-sitemap.py`, `scripts/update-dashboard-i18n.py`, `scripts/patch-dashboard-bootstrap.py`, `scripts/translate-propositions.cjs`, `scripts/add-language-switchers.sh`. Browser IIFEs `scripts/committees-dashboard.ts` (1,369 lines) and `scripts/coalition-dashboard.ts` (1,223 lines) are not loaded by any HTML page; they duplicate `src/browser/dashboards/committees-dashboard.ts` and `coalition-dashboard.ts`.
- **Stale exclusion.** `tsconfig.scripts.json` excludes the non-existent `scripts/validate-articles-playwright.ts`.
- **Duplicate files.** `js/back-to-top.js` and `js/theme-toggle.js` are byte-identical to `public/js/*`. CIA data lives in both `cia-data/` (used by the browser) and `data/cia/` plus `data/cia-exports/` (only referenced by `scripts/sync-cia-schemas.ts`).
- **Vendored libraries lag npm.** `js/lib/` has Chart.js 4.4.1 (npm 4.6.1), annotation 3.0.1 (3.1.0), and D3 7.9.0 (7.9.2).
- **Large committed generated artefacts.** 14 `political-intelligence*.html` files at about 6 MB each (about 84 MB), `sitemap.xml` at 13.5 MB, about 6,100 news HTML files, and about 5,500 generated docs files. The `.gitignore` lines that would ignore them are commented out. The tracked file count is 27,591.
- **Inconsistent naming in generated content.** `analysis/daily/*/committeeReports/` and `committee-reports/` coexist.
- **Monoliths.** `styles.css` has 14,165 lines. Five browser dashboards exceed 1,000 lines (`ministry-dashboard.ts` 1,292, `party-dashboard.ts` 1,212, `anomaly-detection.ts` 1,199, `committees-dashboard.ts` 1,088). Translated pages are full HTML copies per language (14 `index_*.html` of about 55 KB each).
- **Large coverage exclude list.** 159 entries reduce the measured surface.
- **Unescaped `innerHTML`.** `src/browser/**` has 39 occurrences. Some interpolate CSV-derived strings, e.g. `src/browser/dashboards/risk-dashboard.ts:897` (`${d.politician}`, `${d.party}`).
- **Cache TTL mismatch.** `README.md` claims a "1-hour cache"; `src/browser/shared/data-loader.ts` has `DEFAULT_CACHE_TTL` = 7 days, and the committees dashboard uses 24 hours.
- **Unpinned MCP package.** `.github/copilot-mcp.json` runs `@playwright/mcp@latest` without a pinned version.
- **Low debt-marker counts.** Only 6 TODO/FIXME/HACK markers (all deliberate test fixtures), 3 `eslint-disable`, and 5 `any` occurrences.
- **Speculative business claims in JSDoc.** `@business` and `@marketing` tags make claims such as "API subscribers" and a "freemium/enterprise subscription model" (`src/browser/main.ts`, `src/browser/cia-entry.ts`). No code backs these claims.

## Handoff Summary

- **Intent-relevant finding**: The repo is a static, multilingual political-intelligence website plus an autonomous AI "newsroom". The hand-written code is about 15k lines of browser TS in `src/browser/` and about 80k lines of build and CI tooling in `scripts/`. Over 95% of the 27,591 tracked files are generated content or generated docs: `analysis/daily/` has 13.7k files, `news/` has 6.1k, and `docs/api`, `docs/coverage`, and `docs/test-results` hold about 5.5k. The hand-written documentation is very large: 35 root Markdown files totalling about 44k lines, ISMS-styled, CEO-owned. That documentation has measurable drift: version numbers in `README.md` disagree with `package.json`, 11 of the 28 docs checked mechanically reference files that no longer exist, and review dates are overdue in 17 documents. Evidence is in the Technical Debt Signals above.
- **Risks / follow-up**: (1) No infrastructure-as-code is in the repo. The S3 bucket, CloudFront stack `riksdagsmonitor-frontend`, the claimed eu-west-1 replica, and IAM role `GithubWorkFlowRole` are referenced by name only (`.github/workflows/deploy-s3.yml`), so the documented dual-region claim cannot be verified from code. (2) The `riksdag-regering` MCP server is an external dependency hosted on onrender.com with cold-start mitigation. (3) Committed news and analysis content stops at 2026-06-13. Whether the newsroom is paused or publishes elsewhere cannot be determined from the repo (open question for the person). (4) `deploy-s3.yml` has been manual-dispatch only since 2026-05-17, which differs from the org default "deploy on merge". (5) The `codekb-scope-diff --mint` fingerprint printed `unknown` for `./`.
