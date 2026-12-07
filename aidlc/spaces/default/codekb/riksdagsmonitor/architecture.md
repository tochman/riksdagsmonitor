# Architecture: riksdagsmonitor

> Component names below match `component-inventory.md`. Technology versions are in `technology-stack.md`. Documentation drift against `ARCHITECTURE.md` is assessed in `code-quality-assessment.md`. The Presentation Layer section and Transactions 4 and 5 come from the focused scan at commit `418d9609` (2026-12-06); the rest is from the full scan at `7013442c` and was not re-verified.

## Architecture Analysis

### System Overview

Riksdagsmonitor is a **static-site system with a build-time content factory**. The public site has no application server of its own. Since the members' area (2026-12) an optional account and billing backend exists as Supabase edge functions behind `/api/*` (`supabase/functions/`, not analyzed; see `api-documentation.md` section 5). All other dynamic behaviour happens in one of three places:

1. **GitHub Actions at build and schedule time**: agentic workflows and Node/TS CLI scripts fetch data, generate analysis artifacts, and render HTML.
2. **The visitor's browser**: TypeScript dashboards fetch CSVs and render charts.
3. **External data providers**: the `riksdag-regering` MCP server, IMF, World Bank, SCB, Statskontoret, Riksbank, polling sites, and the CIA project's CSV exports on GitHub.

The output is a tree of static files (HTML, CSS, JS bundles, CSV, XML) published to an S3 bucket behind CloudFront in us-east-1, with GitHub Pages as a disaster-recovery mirror deployed by `release.yml`.

### Architectural Style

**Static site with a batch content pipeline (Jamstack-like), plus an AI agent orchestration layer.** Evidence:

- Vite multi-page inputs (`vite.config.js` `rollupOptions.input`) and a custom static-page emitter (`scripts/vite-plugin-static-pages.js`) for about 3,500 pages
- No server code, no runtime API, no database drivers in `package.json`
- Content is produced by scheduled workflows (`.github/workflows/news-*.lock.yml`, `update-cia-csv-data.yml`) and committed to the repository through PRs, which makes git the content store
- Browser modules are lazily loaded ES modules (`src/browser/main.ts` with `lazy-loader.ts`)

### Component Relationships

```mermaid
flowchart LR
  subgraph External["External data providers"]
    RR["riksdag-regering MCP server"]
    ECON["IMF / World Bank / SCB / Riksbank / Statskontoret"]
    WEB["Polling sites / Lagradet / riksdagen.se calendar"]
    CIA["Hack23/cia CSV exports on GitHub"]
  end

  subgraph Agentic["Agentic Newsroom Workflows"]
    WF["news-*.lock.yml (Claude via gh-aw)"]
    PROMPTS[".github/prompts modules"]
  end

  subgraph Scripts["Build-time scripts (Node 26 + tsx)"]
    MCPC["MCP Riksdag Client"]
    PDD["Parliamentary Data Downloader"]
    ECC["Economic and Agency Data Clients"]
    GATE["Analysis Gate"]
    AGG["Article Aggregator and Renderer"]
    IDX["Site Index Generators"]
    VAL["Content Validators"]
    SYNC["CIA Data Sync"]
    VPL["Vite Build Plugins"]
  end

  subgraph Repo["Git repository as content store"]
    AKB["Analysis Knowledge Base"]
    NEWS["news/ HTML articles"]
    CIADATA["cia-data/ CSV"]
    PAGES["Static Site Pages"]
  end

  subgraph Browser["Visitor browser"]
    HOME["Homepage Dashboards"]
    CIAD["CIA Intelligence Dashboard Entry"]
    SHARED["Browser Shared Library"]
    CIALIB["CIA Data Library"]
  end

  CDN["S3 + CloudFront / GitHub Pages DR"]

  WF --> PROMPTS
  WF --> PDD
  PDD --> MCPC
  MCPC --> RR
  WF --> ECC
  ECC --> ECON
  ECC --> WEB
  WF --> AKB
  WF --> GATE
  GATE --> AKB
  AKB --> AGG
  AGG --> NEWS
  NEWS --> IDX
  VAL --> NEWS
  SYNC --> CIA
  SYNC --> CIADATA
  IDX --> PAGES
  PAGES --> VPL
  NEWS --> VPL
  VPL --> CDN
  CIADATA --> CDN
  CDN --> HOME
  CDN --> CIAD
  HOME --> SHARED
  CIAD --> CIALIB
  CIALIB --> SHARED
  SHARED -->|"same-origin CSV, GitHub raw fallback"| CDN
  SHARED -.->|fallback| CIA
```

Text fallback:

- Agentic Newsroom Workflows run Claude in GitHub Actions. They use the MCP Riksdag Client (through the Parliamentary Data Downloader) to reach the `riksdag-regering` MCP server, and the Economic and Agency Data Clients to reach IMF, World Bank, SCB, Riksbank, Statskontoret, polling sites, Lagradet, and the riksdagen.se calendar.
- The agent writes artifacts into the Analysis Knowledge Base (`analysis/daily/...`). The Analysis Gate validates them.
- The Article Aggregator and Renderer turns artifacts into `news/` HTML in 14 languages. Content Validators check the output. Site Index Generators build news indexes, RSS, sitemaps, and political-intelligence pages.
- CIA Data Sync pulls CSVs from `Hack23/cia` into `cia-data/`.
- Vite Build Plugins bundle Static Site Pages and emit news pages to `dist/`. The result is deployed to S3 and CloudFront, with GitHub Pages as DR.
- In the browser, Homepage Dashboards and the CIA Intelligence Dashboard Entry use the CIA Data Library and Browser Shared Library. These fetch `cia-data/` CSVs same-origin, falling back to GitHub raw URLs.

### Data Flow

1. **Parliamentary data in.** `scripts/download-parliamentary-data.ts` (implementation in `scripts/download-parliamentary-data/` and `scripts/parliamentary-data/`) calls MCP tools such as `search_dokument`, `get_dokument_innehall`, and `search_voteringar`. A JSON-RPC 2.0 session runs with retry, timeout, and an error envelope. Results are persisted under `analysis/daily/<date>/<subfolder>/documents/` plus a `data-download-manifest.md`. Failed calls are queued in `data/mcp-retry-queue.json`.
2. **Economic context in.** `scripts/check-imf-connectivity.ts` writes `data/imf-context.json` or `data/imf-unavailable.flag` before each run (pre-warm action `.github/actions/news-prewarm`). Other clients (World Bank, SCB, Riksbank, Statskontoret, polling) write context JSON for the agent to cite.
3. **Analysis.** The Claude agent follows `.github/prompts/00` to `07` and `analysis/methodologies` and `analysis/templates`, writing 9 or 14 or more artifacts per run.
4. **Gate.** `scripts/agentic/analysis-gate.ts` runs 10 check groups (artifact existence, per-document coverage, no-stubs, evidence citations, Mermaid validity, Pass-2 evidence, Family C and D structure, PIR status, Statskontoret evidence). A failure blocks article generation.
5. **Publish.** `aggregate-analysis.ts` writes `article.md`. `render-articles.ts` uses unified/remark/rehype with a custom sanitise schema to write `news/<date>-<slug>-<lang>.html`. Index, RSS, sitemap, and chrome normalisers run in `prebuild`. A single PR per article type is opened through safe outputs. `news-pat-pr-fallback.yml` is the host-side PAT fallback.
6. **Dashboards data.** `update-cia-csv-data.yml` refreshes `cia-data/**` daily from `Hack23/cia` and opens a PR. At deploy, `bake-stats-html.ts` bakes CIA stats into `index*.html`. In the browser, `src/browser/shared/data-loader.ts` fetches CSVs with 3 retries, exponential backoff, and a `localStorage` cache (default TTL 7 days) with quota eviction.
7. **Deploy.** `deploy-s3.yml` (manual `workflow_dispatch` since 2026-05-17) runs the full prebuild, the Vite build, `minify-dist.ts`, then `scripts/deploy-s3.sh` (sync with cache headers) using OIDC role `GithubWorkFlowRole`. `release.yml` (manual) builds an SBOM and SLSA attestations, deploys GitHub Pages, and publishes to npm with provenance.

### Key Design Decisions

| Decision | Evidence | Trade-off / implication |
|---|---|---|
| Static site with no backend | `vite.config.js`, no server deps | Low attack surface and cost, high availability. But all freshness depends on CI runs and every content change is a git commit (27,591 tracked files). |
| Git as the content and analysis store | `news/`, `analysis/daily/` committed; `.gitignore` lines for generated files commented out | Full auditability and provenance. But a very large repo, slow clones and builds (deploy timeout 90 min), and noisy history. The alternative, an object store or CMS, was rejected implicitly. |
| AI agents as authors behind a deterministic gate | `scripts/agentic/`, `.github/prompts/05-analysis-gate.md` | Scales content output. Quality relies on gate rules and model behaviour; the doc claim is no human editor. |
| One page per URL, interface translated in the browser (replaced the per-language copies on 2026-12-04, commit `4e39d8d`) | `index.html`, `dashboard/index.html`, `dashboards/*.html`, `news/index.html`, `learn/index.html`, `open-data/index.html` and the billing and members pages exist once; `src/browser/i18n/` loads the locale chunk; `scripts/i18n-static-pages.ts` writes `?lang=` alternates | One file to restyle per page and no copy drift. Non-English interface pages are hidden until translated (`.rm-i18n-pending`, 3 s cap), and search engines see English markup with `?lang=` alternates. Articles, lessons and privacy remain EN/SV content files. |
| One frame builder for every page | `scripts/render-lib/chrome/header.ts` and `footer.ts`, used by every generator and by `normalize-static-html-chrome` for the hand-maintained pages | A header or footer change is one edit plus a prebuild. 560 older news pages were never migrated and keep their own header and footer. |
| Direction A styles layered under the legacy sheet | `styles.css:7-23` imports `styles/foundation/*.css` before 14,262 legacy lines | Let U2 to U5 ship page by page without breaking the old pages, but the legacy rules win ties, so Direction A shows only where its selectors outrank them (see Presentation Layer). |
| Static pages emitted outside Rollup | `scripts/vite-plugin-static-pages.js` header | Fixed OOM (PR #2117, doc claim) for about 3,500 pages. Custom plugin to maintain. |
| No SRI on first-party assets | `vite.config.js` comment | Avoids broken caches after post-build rewrites. Integrity then rests on TLS, the S3 bucket policy, and WAF. The README still claims SRI. |
| Local-first CSV with GitHub raw fallback | `src/browser/shared/data-loader.ts` `createDataSource` | Resilience. The browser may fetch third-party-hosted (GitHub) data at runtime; CSP must allow it. |
| Dual TypeScript compilers (6.x and 7.x) | `package.json` `typescript`, `typescript-7` | Migration in progress, with two toolchains to keep green. |
| Deploy by manual dispatch | `deploy-s3.yml` `on: workflow_dispatch` | Human control over production. Differs from the org default "deploy on merge". |

**Security and compliance implications.** (a) Agentic workflows run with read-only tokens and safe outputs (`permissions: contents: read`, `max-ai-credits`, `max-turns`), and harden-runner egress policies restrict outbound hosts. These are positive controls. (b) The `riksdag-regering` MCP server is external (onrender.com) and is a single upstream for parliamentary data: an integrity or availability dependency. (c) There is no infrastructure-as-code in the repo for S3, CloudFront, or IAM, so the documented multi-region replica (eu-west-1) and WAF cannot be verified from code. (d) Unescaped `innerHTML` with CSV-derived strings in dashboards is a low-to-moderate XSS vector if upstream CIA data were tampered with. Details are in `code-quality-assessment.md`.

### Improvement Opportunities

- Move generated content (`news/`, `analysis/daily/`, `docs/api|coverage|test-results`, `political-intelligence*.html`, `sitemap.xml`) out of the source repo, or into a content branch or bucket. Option A: a separate content repo. Option B: artifact storage with build-time fetch.
- ~~Generate per-language pages from one template plus dictionaries instead of maintaining full HTML copies.~~ Done for interface pages on 2026-12-04 (i18next, one page per URL).
- Finish the move to Direction A: make the foundation the last word in the cascade (or delete the legacy rules it replaces), style `body`, headings, lists and sections from tokens, and settle one content width and one card grid (details in Presentation Layer).
- Add IaC (CDK or CloudFormation) for S3, CloudFront, WAF, and the OIDC role, so documented controls are versioned and verifiable.
- Finish the `article-types.json` registry wiring. The registry's own description says the aggregator, renderer, index generator, and validator are "planned follow-up work".
- Remove legacy and orphan scripts (see `component-inventory.md`, Legacy and Orphan Scripts).


## Presentation Layer: Pages, Frame, Styles and Languages

> From the focused scan at commit `418d9609` (2026-12-06). Covers what intent `design-overhaul` changes.

### How a public page is produced

| Page family | Files | Who writes the markup | Frame source | Script entry | Language model |
|---|---|---|---|---|---|
| Homepage | `index.html` | Hand-maintained `<head>`; `<main>` between `rm-home:start/end` markers by `scripts/generate-homepage/` | `normalize-static-html-chrome` (modern pass) | `src/browser/main.ts` | Interface page (head script, i18next) |
| Dashboard hub and 13 dashboard pages | `dashboard/index.html`, `dashboards/*.html` | Hand-maintained | `normalize-static-html-chrome` | `cia-entry.ts` (hub), `main.ts` (pages) | Interface page |
| Politician dashboard | `politician-dashboard.html` | Hand-maintained | `normalize-static-html-chrome` | `main.ts` | Interface page (outside the 2026-12-06 scan) |
| News list | `news/index.html` | `scripts/generate-news-indexes/template/` via `buildChrome` | `render-lib/chrome` | `i18n-entry.ts` | Interface page |
| Articles | `news/<date>-<slug>-{en,sv}.html` | `scripts/render-lib/article.ts` via `buildChrome` (487 files); 560 older files never re-rendered | `render-lib/chrome`, or none (legacy) | `i18n-entry.ts` | Content page, EN or SV |
| Learn | `learn/index.html`, `learn/<n>-<slug>-{en,sv}.html` | `scripts/generate-learn/` via `renderChromedPage` | `render-lib/chrome` | `i18n-entry.ts` | Index: interface page; lessons: content pages |
| Privacy, open data | `privacy.html`, `privacy_sv.html`, `open-data/index.html` | `scripts/generate-content-pages/` | `render-lib/chrome` | `i18n-entry.ts` | Privacy: content page EN/SV; open data: interface page |
| Subscribe, account, sign-in, members (5) | `subscribe/`, `account/`, `sign-in/`, `members/**` | `scripts/generate-content-pages/` via `renderBillingPage` (frame, `main.ts` entry, head script, `noindex` for personal pages) | `render-lib/chrome` | `main.ts` (lazy module per container id) | Interface page |
| Sitemap, political intelligence | `sitemap*.html`, `political-intelligence*.html` | `scripts/sitemap-html/`, `scripts/political-intelligence/` via `buildChrome` | `render-lib/chrome` | `i18n-entry.ts` | Content pages (outside the 2026-12-06 scan) |

Every page links the single `styles.css` (the dashboard hub also links `dashboard/styles.css`), and every page body carries `class="rm-article-body"`, including the homepage and dashboards.

### Stylesheet cascade

```mermaid
flowchart TD
  SC["styles.css, the one sheet every page links"] --> IMP["@import block, lines 7-23"]
  IMP --> F1["styles/foundation/tokens.css: --rm-* tokens, @font-face Source Serif 4 and Public Sans"]
  IMP --> F2["base.css and layout.css: focus, .rm-page widths"]
  IMP --> F3["frame.css: header and footer, selectors prefixed with :root"]
  IMP --> F4["pages.css and dashboard.css: homepage, news list, Learn, billing, members, dashboard section"]
  IMP --> C1["styles/components and styles/themes: article components on legacy tokens"]
  SC --> LEG["Legacy rules, lines 25-14262: body, h1-h6, ul li, section, footer, .card, hero banner, prefers-color-scheme dark blocks, data-theme dark rules, article section counter, main widths"]
  F4 -. "loses ties to" .-> LEG
  F3 -- "outranks with :root prefix" --> LEG
```

Text fallback: `styles.css` first imports the Direction A foundation (tokens, base, layout, frame, pages, dashboard) and the article component sheets, then continues with about 14,200 lines of legacy rules. CSS imports come first in the cascade, so any legacy rule with the same specificity wins. The frame survives because its selectors start with `:root`; the page styles in `pages.css` do not, and nothing in the foundation styles `body`, `h1`-`h6`, `ul li`, `section` or the main element.

Consequences seen on Direction A pages (evidence in `code-quality-assessment.md`, Presentation Layer Findings): system-ui body text on a `#f8f9fa` ground under a white header; "01", "02" counters before every `h2` (`.rm-article-body h2::before`); `▸` markers on content lists; rounded translucent `section` panels; under an OS-level dark preference, scan lines, a hex-pattern background and uppercase neon headings even in the light theme; main widths of 1,200, 1,500 and 1,720 px depending on the page.

### Themes

- Light is the default. An inline head script (shared from `js/theme-init.js` through `scripts/shared/theme-init.ts`) sets `html[data-theme]` from the saved choice, else `light`, before first paint.
- The header switch (`src/browser/frame/theme-switch.ts`) toggles `data-theme` and saves it under `riksdagsmonitor-theme`.
- Direction A dark colours are a token override under `html[data-theme="dark"]` (`tokens.css`). The legacy sheet keys its dark look on both `html[data-theme="dark"]` and `@media (prefers-color-scheme: dark)`; the second ignores the site's own switch.
- Charts take colours from `src/browser/shared/theme.ts` (old green and neon palettes), not from the tokens.

### Interface languages

- The language head script (`src/browser/i18n/head-script.ts`, inlined by `scripts/i18n-static-pages.ts` and `renderBillingPage`) picks the language from `?lang=`, then `localStorage` `riksdagsmonitor-lang`, then the browser, and sets `lang`, `dir` (RTL for `ar`, `he`) and `data-rm-lang`.
- `initI18n` loads `en` plus the active locale chunk and replaces the text of every `[data-i18n]`, `[data-i18n-attr]` and `[data-i18n-html]` element. Pages without `data-rm-lang` (articles, lessons, privacy, sitemap) keep their own language and only get the picker.
- Frame labels have one source: the `frame` namespace in the locale files. The header and footer builders read it at build time (`scripts/render-lib/chrome/frame-text.ts`) and write the `data-i18n` keys; i18next replaces them in the browser.
- New interface texts must pass `scripts/check-interface-text.ts` in `prebuild` (key parity across 14 locales, sentence case for `frame.*`, jargon list); the release mode also requires maintainer approval records in `i18n/copy-approvals.json` and native-speaker records in `i18n/native-checks.json`, which AI agents never write.

## Interaction Diagrams

### Transaction 1: Scheduled news article (for example, Government Propositions)

```mermaid
sequenceDiagram
  participant Sched as GitHub scheduler
  participant WF as news-propositions.lock.yml
  participant Pre as news-prewarm action
  participant Agent as Claude agent (gh-aw)
  participant DL as download-parliamentary-data.ts
  participant MCP as riksdag-regering MCP
  participant Econ as IMF/SCB/World Bank clients
  participant FS as analysis/daily/DATE/propositions
  participant Gate as agentic/analysis-gate.ts
  participant Agg as aggregate-analysis.ts
  participant Rend as render-articles.ts
  participant PR as Safe-output PR

  Sched->>WF: cron (weekdays, about 0500 UTC)
  WF->>Pre: npm ci, MCP warm-up, IMF pre-flight
  Pre-->>WF: imf-context.json or unavailable flag
  WF->>Agent: run with prompts 00-07
  Agent->>DL: fetch documents for date
  DL->>MCP: JSON-RPC tools/call (search_dokument, get_propositioner, ...)
  MCP-->>DL: documents and metadata
  DL->>FS: documents/ and data-download-manifest.md
  Agent->>Econ: fetch economic context
  Agent->>FS: write 9+ artifacts (Pass 1, then Pass 2)
  Agent->>Gate: validate folder
  alt gate fails
    Gate-->>Agent: failures list
    Agent->>FS: fix artifacts
  else gate passes
    Agent->>Agg: aggregate to article.md
    Agg->>Rend: render en..zh HTML (sanitised)
    Rend->>FS: news HTML written
    Agent->>PR: one PR per article type
  end
```

Text fallback: the scheduler triggers the compiled workflow. A pre-warm action installs dependencies, wakes the MCP server, and checks IMF reachability. The Claude agent downloads documents through the MCP client, fetches economic context, and writes analysis artifacts in two passes. The analysis gate validates them; on failure the agent repairs and retries, and on success the aggregator writes `article.md` and the renderer produces sanitised HTML in 14 languages. The changes leave through a single safe-output PR.

### Transaction 2: Visitor opens the homepage and a dashboard loads

> *(2026-12-06)* Since the redesign the homepage (`index.html`, one file, no `index_sv.html`) holds no dashboards; the same lazy flow below now runs on the `dashboards/*.html` pages and `politician-dashboard.html`, and the four framework views load Chart.js and PapaParse without D3. Transaction 4 shows the current page start-up with languages and the frame.

```mermaid
sequenceDiagram
  participant User as Visitor
  participant CDN as CloudFront/S3
  participant Main as src/browser/main.ts
  participant Lazy as lazy-loader.ts
  participant Dash as dashboards/party-dashboard.ts
  participant Glob as shared/register-globals.ts
  participant DL as shared/data-loader.ts
  participant LS as localStorage
  participant GH as raw.githubusercontent.com (fallback)

  User->>CDN: GET /index_sv.html
  CDN-->>User: HTML with baked stats, main bundle
  User->>Main: execute module
  Main->>Lazy: observe dashboard containers
  User->>Lazy: scrolls party-dashboard container into view
  Lazy->>Glob: register Chart.js, D3, PapaParse
  Lazy->>Dash: dynamic import and init()
  Dash->>DL: loadCSV(cia-data/party/...)
  DL->>LS: cache lookup (TTL)
  alt cache hit
    LS-->>DL: cached CSV
  else miss
    DL->>CDN: fetch same-origin CSV (3 retries)
    alt all retries fail
      DL->>GH: fetch fallback URL
    end
    DL->>LS: store (evict oldest on quota)
  end
  DL-->>Dash: rows
  Dash-->>User: render charts (error boundary on failure)
```

Text fallback: the visitor receives static HTML with stats baked in. `main.ts` registers an IntersectionObserver. When a dashboard container scrolls into view, the chart libraries are registered globally and the dashboard module is dynamically imported. It loads its CSV through the shared data loader: localStorage cache first, then same-origin fetch with retries, then the GitHub raw fallback. It renders charts, and an error boundary shows fallback UI on failure.

### Transaction 3: Daily CIA data refresh and deploy

```mermaid
flowchart TD
  A["cron 0330 UTC - update-cia-csv-data.yml"] --> B["Resolve Hack23/cia ref to SHA"]
  B --> C["Refresh tracked cia-data CSVs from upstream"]
  C --> D["Refresh production-stats.json"]
  D --> E{"git changes?"}
  E -- no --> F["Stop"]
  E -- yes --> G["Open PR with refreshed data"]
  G --> H["Merge (human)"]
  H --> I["Manual dispatch: deploy-s3.yml"]
  I --> J["npm ci, prebuild chain, vite build, minify"]
  J --> K["deploy-s3.sh: S3 sync with cache headers, OIDC role"]
  K --> L["CloudFront serves updated site"]
```

Text fallback: each night the CIA refresh workflow pins the upstream CIA commit, refreshes the CSVs and production stats, and opens a PR if anything changed. After a merge, a person manually dispatches the S3 deploy workflow. It rebuilds the full site (prebuild chain, Vite, minify) and syncs `dist/` to S3, where CloudFront serves it.

### Transaction 4: Visitor opens an interface page in Arabic and switches the theme

```mermaid
sequenceDiagram
  participant User as Visitor
  participant CDN as CloudFront/S3
  participant Head as Inline head scripts
  participant CSS as styles.css
  participant Entry as main.ts or i18n-entry.ts
  participant Frame as src/browser/frame
  participant I18n as src/browser/i18n
  participant LS as localStorage

  User->>CDN: GET /learn/index.html?lang=ar
  CDN-->>User: English HTML with frame and data-i18n keys
  User->>Head: run language script
  Head->>LS: save riksdagsmonitor-lang = ar
  Head-->>User: html lang=ar dir=rtl, body hidden up to 3 s
  User->>Head: run theme script
  Head->>LS: read riksdagsmonitor-theme, default light
  User->>CSS: load foundation imports, then legacy rules
  User->>Entry: run module
  Entry->>Frame: initFrame (skip link, theme switch, GET /api/session)
  Entry->>I18n: initI18n
  I18n->>CDN: fetch en and ar locale chunks
  I18n-->>User: replace data-i18n texts and show the page
  User->>Frame: press Dark theme
  Frame->>LS: save riksdagsmonitor-theme = dark
  Frame-->>User: html data-theme=dark, aria-pressed=true
```

Text fallback: the server returns the one English file. Inline head scripts pick Arabic from the query, save it, set right-to-left and hide the body until texts arrive, and apply the saved or default light theme. The stylesheet loads. The page entry wires the frame (skip link, theme switch, a session check that may turn Subscribe into "Your account") and i18next, which loads the English and Arabic locale chunks, replaces every tagged text and shows the page. Pressing the theme switch sets `data-theme="dark"` and saves the choice.

### Transaction 5: Prebuild writes the frame into every page

```mermaid
flowchart TD
  LOC["src/browser/i18n/locales, frame namespace"] --> FT["render-lib/chrome/frame-text.ts"]
  SEC["src/browser/frame/current-section.ts: menu and current section"] --> HB["render-lib/chrome/header.ts buildFrameHeader"]
  FT --> HB
  FT --> FB["render-lib/chrome/footer.ts buildFrameFooter"]
  HB --> BC["render-lib/chrome.ts buildChrome and renderChromedPage"]
  FB --> BC
  BC --> ART["render-articles: news articles"]
  BC --> NIX["generate-news-indexes: news/index.html"]
  BC --> LRN["generate-learn: learn pages"]
  BC --> CNT["generate-content-pages: privacy, open data, subscribe, account, sign-in, members"]
  BC --> SMP["sitemap-html and political-intelligence"]
  HB --> NRM["normalize-static-html-chrome refreshFrame"]
  FB --> NRM
  NRM --> HAND["index.html, dashboard/index.html, dashboards pages, politician-dashboard.html"]
  HOME["generate-homepage: index.html main between markers"] --> HAND
  ART --> I18P["i18n-static-pages: head script and lang alternates on interface pages"]
  HAND --> I18P
  I18P --> CHK["check-interface-text and fix-hreflang"]
```

Text fallback: the frame texts come from the `frame` locale namespace and the menu from `current-section.ts`. The header and footer builders are used by `buildChrome` for every generated page (articles, news list, Learn, content and billing pages, sitemap, political intelligence) and by the normaliser, which replaces the header and footer of the hand-maintained homepage and dashboard pages without touching their `<main>`. The homepage generator rewrites only the homepage `<main>`. Then `i18n-static-pages` adds the language head script and alternates to interface pages, and the interface-text and hreflang checks run. The 560 legacy news pages have no frame header for the normaliser to match and are left as they are.
