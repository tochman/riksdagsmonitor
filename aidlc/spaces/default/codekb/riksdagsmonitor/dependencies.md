# Dependencies: riksdagsmonitor

Library versions are in `technology-stack.md`. This file covers **relationships**: the internal component graph, external runtime and service dependencies, and dependency risks.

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

### Module-level notes

- `src/browser/` has a clean layering: `shared` has no imports from `cia` or `dashboards`, and `cia` imports `shared`. Dashboards import `shared` and some `cia` modules. No circular imports were observed in the files read. A full graph was not computed.
- `scripts/` uses a **shim-to-folder** pattern: `scripts/X.ts` re-exports `scripts/X/`. Cross-folder imports go through `scripts/types/` and `scripts/html-utils.ts`. `tsconfig.scripts.json` declares the path aliases `@scripts/*` and `@types/*`.
- Browser code and scripts share no source. The browser library is built separately (`tsconfig.lib.json`).
- Tests import scripts directly, so the shims exist partly to keep test imports stable.

## External Runtime and Service Dependencies

| Dependency | Type | Used by | Criticality | Failure handling |
|---|---|---|---|---|
| riksdag-regering MCP server (`riksdag-regering-ai.onrender.com`) | Hosted MCP (Render.com) | Parliamentary Data Downloader, agents | **Critical** for the newsroom | Pre-warm, retry, timeout, retry queue; calendar has a scrape fallback |
| AWF MCP gateway (inside gh-aw) | gh-aw infrastructure | MCP Riksdag Client | Critical in workflows | Falls back to the direct URL when no gateway key is set |
| Anthropic Claude through GitHub Copilot and gh-aw | AI service | Agentic Newsroom Workflows | Critical for content | `max-turns`, `max-ai-credits`; a failed run produces no PR |
| GitHub (Actions, Pages, raw content, API) | Platform | everything; the browser fallback reads `raw.githubusercontent.com` | Critical | GitHub Pages is DR for S3 |
| Hack23/cia repository CSV exports | Upstream data | CIA Data Sync, browser fallback | High for dashboards | Local `cia-data/` copy committed; nightly PR |
| IMF (Datamapper and SDMX) | REST | Economic and Agency Data Clients | Medium | Pre-flight gate writes `imf-unavailable.flag`; agents annotate degradation |
| World Bank, SCB (via MCP on onrender.com), Statskontoret, Riksbank | REST or MCP | Economic and Agency Data Clients | Medium | Per-client error handling |
| Sifo, Novus, Demoskop sites; lagradet.se; riksdagen.se | HTML scrape | polling, Lagradet, calendar fallback | Low to medium | Versioned cache keeps the last good data |
| AWS S3, CloudFront, IAM (account 172017021075) | Hosting | CI and Release Pipelines | Critical for production | Manual redeploy; GitHub Pages DR |
| npm registry | Packages | CI | High | `npm ci` with a lockfile; retries for htmlhint and linkinator installs |
| Supabase, Stripe, email provider *(2026-12-06)* | Account, billing and alert services behind `/api/*` | Account and Members Pages, Shared Page Frame (session check) | Medium (paid tier only) | The frame and free pages keep working when the session check fails (`session-state.ts`); members' content stays hidden |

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
