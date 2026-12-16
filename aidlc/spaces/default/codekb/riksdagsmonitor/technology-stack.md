# Technology Stack: riksdagsmonitor

Versions come from `package.json` (exact pins) at commit `7013442c`, with the front-end additions from the focused scan at `418d9609` (2026-12-06) marked *(2026-12-06)* the dashboard checks from the focused scan at `5e114186` (2026-12-08) marked *(2026-12-08)*, and the newsroom checks from the focused scan at `418f9b25` (2026-12-14) marked *(2026-12-14)*. Notes marked *(2026-12-16)* come from the focused scan at `bf9cce72`. The versions `README.md` states differ in several places; see the drift table at the end.

## Languages

| Language | Where | Share of hand-written code |
|---|---|---|
| TypeScript (strict) | `src/browser/` (about 15.4k lines), `scripts/` (most of about 80.7k lines), `tests/` | Dominant |
| JavaScript (ESM/CJS) | `js/*.js`, `public/sw.js`, Vite plugins, configs, `cypress/`, 12 test files, 4 `.cjs` and 1 `.mjs` scripts | Minor |
| Python 3 | `scripts/build-dashboard-pages.py`, `patch-dashboard-bootstrap.py`, `update-dashboard-i18n.py`, `update-news-indexes-and-sitemap.py` | 4 files (3 orphaned) |
| Bash | `scripts/deploy-s3.sh`, `fix-s3-mimetypes.sh`, `gh-aw-pat-pr-fallback.sh`, `mcp-setup.sh`, `add-language-switchers.sh`, `cia-data/*.sh` | Deploy and CI glue |
| HTML5 / CSS3 | *(2026-12-06)* one file per interface page (homepage, 14 dashboard pages, politician dashboard, news list, Learn, open data, 8 billing and members pages) plus EN/SV content pages; `styles.css` (14,262 lines), `styles/` (11 files, 3,827 lines), `dashboard/styles.css` (856; *(2026-12-08)* 405 at `5e114186`) | Static shell |
| CSV | *(2026-12-08)* `cia-data/` (143 tracked files, about 31 MB, the two largest 14 MB and 11 MB) | Data contract (section 7 of `api-documentation.md`) |
| Markdown | documentation, agent prompts, analysis artifacts | Very large |

*(2026-12-08)* Dashboard code by area: `src/browser/dashboards/` 10,544 lines (14 files: 11 older chart modules, `stats-loader.ts`, `access-policy.ts`, `gate.ts`), `src/browser/dashboard-framework/` 1,347, `src/browser/dashboard-views/` 1,651, `src/browser/members/` 853, `scripts/build-dashboard-summaries*` 216.

## Runtime and Platform

- **Node.js**: `>=26` (`engines`, `.nvmrc` = 26). CI uses `node-version: '26'` plus a Node nightly canary job.
- **Browser target**: ES2025 (`tsconfig.browser.json`), DOM, ES modules, IntersectionObserver, `localStorage`, Service Worker. *(2026-12-08)* Also `sessionStorage` (access cache), `Intl.NumberFormat` (figures by interface language) and `Intl.ListFormat` (free-dashboard list in the gate, with a fallback).
- **Hosting**: AWS S3 (us-east-1 bucket `riksdagsmonitor-frontend-us-east-1-172017021075`) with CloudFront (stack `riksdagsmonitor-frontend`), deployed through GitHub OIDC (`GithubWorkFlowRole`). GitHub Pages is the DR mirror. No IaC is in the repo. *(2026-12-16)* AWS is no longer used; the site is on Netlify, see below.
- **CI/CD**: GitHub Actions with SHA-pinned actions, `step-security/harden-runner`, runner `ubuntu-26.04`.
- **AI**: GitHub Agentic Workflows (`gh-aw`, CLI v0.93.2 per commit history) with Claude `claude-opus-5.5` (13 workflows) and `claude-sonnet-4.6` (translate). GitHub Copilot coding agent with custom agents and skills.
- **Dev container**: `mcr.microsoft.com/devcontainers/javascript-node:24-trixie` with the Node 26 feature.
- *(2026-12-08)* **Account backend for the gates**: Supabase edge functions (Deno, `supabase/functions/deno.json`) behind `/api/*` with a private Storage bucket for the members' files; not analyzed beyond the members' path allow-list.

## Frameworks and Libraries

### Build and tooling

| Name | Version | Purpose |
|---|---|---|
| vite | 8.3.6 | Multi-page static build, dev server (port 8080), preview (4173) |
| typescript (alias of `@typescript/typescript6`) | 6.0.3 | Type-check and library build |
| typescript-7 (alias of `typescript`) | 7.0.2 | Side-by-side next compiler (migration) |
| tsx | 4.23.15 | Runs TS CLI scripts |
| typedoc / typedoc-plugin-mdn-links | 0.28.20 / 5.1.1 | API docs to `docs/api/` |
| eslint / @eslint/js / typescript-eslint / globals | 10.14.0 / 10.0.1 / 8.72.1 / 17.14.0 | Linting |
| knip | 6.44.1 | Dead code and dependency checks |
| htmlhint | 1.9.2 | HTML validation |
| sharp | 0.35.5 | Image optimisation (AVIF and WebP variants) |
| minify | 15.3.1 | Post-build minification |
| json-schema-to-typescript | 16.0.0 | Types from CIA schemas |
| start-server-and-test | 3.0.13 | E2E orchestration |

### Front end: type, translation and design *(2026-12-06)*

| Name | Version | Purpose |
|---|---|---|
| i18next | `^27.2.10` (the only caret range in `package.json`) | Interface translation in the browser; one JSON locale chunk per language |
| @fontsource-variable/source-serif-4 | 5.3.1 | Headings font (SIL OFL 1.1), latin and latin-ext variable files copied to `public/fonts/` |
| @fontsource-variable/public-sans | 5.3.0 | Text font (SIL OFL 1.1), same copy step |
| Direction A tokens | `styles/foundation/tokens.css` | CSS custom properties (`--rm-*`); no CSS framework, no preprocessor, no CSS linter |

Fonts are self-hosted (`tests/no-external-cdn.test.ts`); Arabic, Hebrew and CJK text fall back to Georgia/serif for headings and system-ui for text, because only latin subsets are copied.

### Testing

| Name | Version | Purpose |
|---|---|---|
| vitest / @vitest/coverage-v8 / @vitest/ui | 5.1.0 | Unit tests, v8 coverage, UI report |
| happy-dom | 21.0.4 | DOM environment |
| cypress (optionalDependency) | 16.2.1 at `7013442c`; *(2026-12-08)* 16.5.0 at `5e114186` | E2E |
| linkinator | 6 (installed in CI) | Link checking |
| Lighthouse CI, OWASP ZAP | workflow-managed | Performance and DAST |

### Visualisation and data (browser; peer and dev dependencies)

| Name | npm version | Vendored copy in `js/lib/` (version from the folder listing; the folder was not opened) |
|---|---|---|
| chart.js | 4.6.1 | 4.4.1 (UMD bundle) |
| chartjs-plugin-annotation | 3.1.0 | 3.0.1 |
| chartjs-adapter-date-fns | not in npm deps | 3.0.0 bundle |
| d3 | 7.9.2 | 7.9.0 |
| papaparse | 5.7.0 | none |
| mermaid | 12.3.0 | copied from npm by `scripts/copy-vendor-mermaid.ts` |

*(2026-12-08)* How the dashboards use them: the four free framework views load PapaParse and start Chart.js without waiting for it and never load D3 (`dashboard-framework/lazy-view.ts`, `shared/register-papa-global.js`, `register-chart-globals.js`); the older chart modules register Chart.js, D3 and PapaParse as globals (`shared/register-globals.ts`) and reach them through `globalThis` (one `eslint-disable` for the D3 global in `seasonal-patterns.ts`). The framework's chart adapter (`dashboard-framework/chart.ts`) adds dash patterns, point styles and value labels without a plugin package. `politician-dashboard.ts` parses CSV with its own code rather than PapaParse.

### Content pipeline (build-time)

| Name | Version |
|---|---|
| unified | 11.0.5 |
| remark-parse / remark-gfm / remark-rehype | 11.0.0 / 4.0.1 / 11.1.2 |
| rehype-raw / rehype-sanitize / rehype-stringify / rehype-autolink-headings | 7.0.0 / 6.0.0 / 10.0.1 / 7.1.0 |
| hast-util-to-string / unist-util-visit / github-slugger | 3.0.1 / 5.2.0 / 2.0.0 |
| gray-matter | 4.0.3 |
| js-yaml | 5.5.0 |
| ajv / ajv-formats | 8.20.0 / 3.0.1 |
| jszip | 3.10.2 |

### MCP and external tooling

| Name | Version | Where declared |
|---|---|---|
| worldbank-mcp | 1.0.1 | devDependency and `.github/copilot-mcp.json` |
| @jarib/pxweb-mcp | 2.0.0 | `.github/copilot-mcp.json` (npx) |
| @playwright/mcp | `latest` (unpinned) | `.github/copilot-mcp.json` |
| riksdag-regering MCP | hosted (onrender.com) | `.github/copilot-mcp.json`, `scripts/mcp-client/config/gateway-resolver.ts` |
| *(2026-12-14)* SCB MCP | hosted (`scb-mcp.onrender.com`) | `scripts/scb-client.ts` (direct use by `scb-fetch.ts`) |

### Agentic newsroom runtime *(2026-12-14)*

| Name | Version or value | Where declared |
|---|---|---|
| gh-aw (GitHub Agentic Workflows) | v0.74.3 cited by `00-base-contract.md`; lock files from v0.90.1 with MCP Gateway v0.4.27 (`02-mcp-access.md:88`) | `.github/workflows/news-*.lock.yml` |
| Agent engine | `copilot` | each `news-*.md` frontmatter |
| Analysis model | `claude-opus-5.5` | 13 `news-*.md` |
| Translation model | `claude-sonnet-4.6` | `news-translate.md` |
| Budgets | `timeout-minutes: 60`, `max-turns: ${{ vars.NEWS_MAX_TURNS \|\| 300 }}`, `max-ai-credits: 1500` | `news-realtime-monitor.md` (same pattern in the others, not re-read) |
| Runner Node | 26 (`runtimes.node.version`) | `news-*.md` |
| Anthropic SDK | none | no `@anthropic-ai/*` package in `package.json`. *(2026-12-15)* Now 1.20.0, see below |

### Newsroom pipeline and site hosting *(2026-12-15, updated 2026-12-16)*

| Name | Version or value | Where declared |
|---|---|---|
| `@anthropic-ai/sdk` | 1.20.0 | `package.json` `dependencies`; imported only by `scripts/newsroom/claude/client.ts` |
| Claude models | `claude-opus-5-5` (writer), `claude-sonnet-5-5` (specialists, translator) | `scripts/newsroom/claude/limits.ts`; the closed list is `MODEL_IDS` in `shared/types.ts` |
| Prices per million tokens, in and out | Sonnet $2 and $10, Opus $4 and $20 | `scripts/newsroom/claude/prices.json` |
| tsx / Node | 4.23.15 / 26 or later | `package.json`; runs the newsroom and the `prebuild` scripts |
| Runner | `ubuntu-26.04`, 60 minutes per job | `.github/workflows/newsroom.yml` |
| Netlify | static hosting; publish folder `dist`, nothing built there | `netlify.toml`, `deploy-netlify.yml` |
| Netlify CLI | pinned in `tools/netlify-cli/` (version not read), installed without install scripts | `deploy-netlify.yml` |

Limits per kind of call are in `api-documentation.md` section 10.1.

### npm overrides

`glob` 13.0.6 and `brace-expansion` 5.0.7 are forced as supply-chain fixes. `.npmrc` sets `audit-level=high` (the comment mentions an accepted moderate ajv ReDoS inside eslint).

## Stated vs Actual Versions (doc drift)

| Item | `README.md` says | Actual (`package.json` / workflows) |
|---|---|---|
| Vite | 8.1.3 | 8.3.6 |
| Chart.js | 4.5.1 | 4.6.1 (vendored 4.4.1) |
| D3 | 7.9.0 | 7.9.2 (vendored 7.9.0) |
| Vitest | 4.1.10 | 5.1.0 |
| Cypress | 15.18.1 | 16.2.1 (*(2026-12-08)* 16.5.0) |
| TypeScript | 6.0.2 plus 7.0.1-rc | 6.0.3 plus 7.0.2 |
| AI model | Claude Opus 4.8 (Sonnet 4.6 for translation) | `claude-opus-5.5` (Sonnet 4.6 for translation) since 2026-10-02 |
| SRI | "SRI via `vite-plugin-sri-gen`" | Plugin removed (`vite.config.js`) |
| Fonts *(2026-12-06)* | `styles.css` header and `index.html` comment: "system-ui stack only" | Source Serif 4 and Public Sans self-hosted since U2 (`tokens.css`); body text still system-ui because the legacy `body` rule wins |
| Unit tests | "2,890 tests, 70% line coverage" | about 3,810 static test cases; threshold 80% lines; last report 87.94% lines |
| CIA data manifest *(2026-12-08)* | `cia-data/data-manifest.json`: 69 files, 510 KB, updated 2026-02-18 | 143 CSVs, about 31 MB, extraction 2026-08-30; several listed fields no longer exist |
