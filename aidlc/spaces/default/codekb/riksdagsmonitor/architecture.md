# Architecture: riksdagsmonitor

> Component names below match `component-inventory.md`. Technology versions are in `technology-stack.md`. Documentation drift against `ARCHITECTURE.md` is assessed in `code-quality-assessment.md`. The Presentation Layer section and Transactions 4 and 5 come from the focused scan at commit `418d9609` (2026-12-06). The Dashboards Layer section and Transactions 6 to 8 come from the focused scan at commit `5e114186` (2026-12-08, intent `dashboard-value-review`). The Newsroom Layer section, Transaction 9 and notes marked *(2026-12-14)* come from the focused scan of the paused newsroom at commit `418f9b25` (2026-12-14, intent `specialist-agents`). The Article Publishing and Deploy Layer section, Transaction 10 and notes marked *(2026-12-15)* come from the focused scan at commit `3febb0f3` (2026-12-15, intent `article-feed`). That section and Transaction 10 were updated, and Transaction 11 was added, by the focused scan at commit `bf9cce72` (2026-12-16, intent `article-review`). The rest is from the full scan at `7013442c` and was not re-verified.

## Architecture Analysis

### System Overview

Riksdagsmonitor is a **static-site system with a build-time content factory**. The public site has no application server of its own. Since the members' area (2026-12) an optional account and billing backend exists as Supabase edge functions behind `/api/*` (`supabase/functions/`, not analyzed; see `api-documentation.md` section 5). All other dynamic behaviour happens in one of three places:

1. **GitHub Actions at build and schedule time**: agentic workflows and Node/TS CLI scripts fetch data, generate analysis artifacts, and render HTML.
2. **The visitor's browser**: TypeScript dashboards fetch CSVs and render charts.
3. **External data providers**: the `riksdag-regering` MCP server, IMF, World Bank, SCB, Statskontoret, Riksbank, polling sites, and the CIA project's CSV exports on GitHub.

The output is a tree of static files (HTML, CSS, JS bundles, CSV, XML) published to an S3 bucket behind CloudFront in us-east-1, with GitHub Pages as a disaster-recovery mirror deployed by `release.yml`. *(2026-12-15)* The S3 and CloudFront path is no longer used: the only deploy is Netlify (`https://riksdagsmonitor.netlify.app`), through `deploy-netlify.yml`.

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

*(2026-12-08)* The browser dashboard side of this diagram is shown in more detail in the Dashboards Layer section below, using the component names Dashboard Pages and Hub, Subscriber Access Gates, Dashboard Framework and Views, Dashboard Chart Modules, Dashboard Summaries Builder and CIA Data Exports.

### Data Flow

1. **Parliamentary data in.** `scripts/download-parliamentary-data.ts` (implementation in `scripts/download-parliamentary-data/` and `scripts/parliamentary-data/`) calls MCP tools such as `search_dokument`, `get_dokument_innehall`, and `search_voteringar`. A JSON-RPC 2.0 session runs with retry, timeout, and an error envelope. Results are persisted under `analysis/daily/<date>/<subfolder>/documents/` plus a `data-download-manifest.md`. Failed calls are queued in `data/mcp-retry-queue.json`. *(2026-12-14)* The download is a plain CLI with no AI; it also writes every raw response to `analysis/data/mcp-responses/`. Details in Newsroom Layer.
2. **Economic context in.** `scripts/check-imf-connectivity.ts` writes `data/imf-context.json` or `data/imf-unavailable.flag` before each run (pre-warm action `.github/actions/news-prewarm`). Other clients (World Bank, SCB, Riksbank, Statskontoret, polling) write context JSON for the agent to cite.
3. **Analysis.** The Claude agent follows `.github/prompts/00` to `07` and `analysis/methodologies` and `analysis/templates`, writing 9 or 14 or more artifacts per run. *(2026-12-14)* The prompts at `418f9b25` require 23 artifacts plus one per document.
4. **Gate.** `scripts/agentic/analysis-gate.ts` runs 10 check groups (artifact existence, per-document coverage, no-stubs, evidence citations, Mermaid validity, Pass-2 evidence, Family C and D structure, PIR status, Statskontoret evidence). A failure blocks article generation. *(2026-12-14)* In the workflows the gate runs as inline bash from `05-analysis-gate.md` (13 checks); `validate-article.ts` and `check-analysis-language.ts` are its checks 12 and 13.
5. **Publish.** `aggregate-analysis.ts` writes `article.md`. `render-articles.ts` uses unified/remark/rehype with a custom sanitise schema to write `news/<date>-<slug>-<lang>.html`. Index, RSS, sitemap, and chrome normalisers run in `prebuild`. A single PR per article type is opened through safe outputs. `news-pat-pr-fallback.yml` is the host-side PAT fallback. *(2026-12-14)* The aggregator publishes every root `.md` in the folder, not only the ordered ones, and the renderer defaults to English and Swedish; see Newsroom Layer.
6. **Dashboards data.** `update-cia-csv-data.yml` refreshes `cia-data/**` daily from `Hack23/cia` and opens a PR. At deploy, `bake-stats-html.ts` bakes CIA stats into `index*.html`. In the browser, `src/browser/shared/data-loader.ts` fetches CSVs with 3 retries, exponential backoff, and a `localStorage` cache (default TTL 7 days) with quota eviction. *(2026-12-08)* `prebuild` step 13 (`scripts/build-dashboard-summaries.ts`) turns the 14 MB ballot export, the 11 MB committee decisions, the member export, the minister roles and the yearly committee documents into five small CSVs under `cia-data/summaries/`, which the four free views load; the framework loader asks each URL once (`retries: 1`) and offers Try again.
7. **Deploy.** `deploy-s3.yml` (manual `workflow_dispatch` since 2026-05-17) runs the full prebuild, the Vite build, `minify-dist.ts`, then `scripts/deploy-s3.sh` (sync with cache headers) using OIDC role `GithubWorkFlowRole`. `release.yml` (manual) builds an SBOM and SLSA attestations, deploys GitHub Pages, and publishes to npm with provenance. *(2026-12-15)* Replaced for the site by `deploy-netlify.yml`; `deploy-s3.yml` remains unused. See Article Publishing and Deploy Layer.

*(2026-12-16)* Steps 3 to 5 describe the old newsroom. The one in use is in Article Publishing and Deploy Layer.

### Key Design Decisions

| Decision | Evidence | Trade-off / implication |
|---|---|---|
| Static site with no backend | `vite.config.js`, no server deps | Low attack surface and cost, high availability. But all freshness depends on CI runs and every content change is a git commit (27,591 tracked files). |
| Git as the content and analysis store | `news/`, `analysis/daily/` committed; `.gitignore` lines for generated files commented out | Full auditability and provenance. But a very large repo, slow clones and builds (deploy timeout 90 min), and noisy history. The alternative, an object store or CMS, was rejected implicitly. |
| AI agents as authors behind a deterministic gate | `scripts/agentic/`, `.github/prompts/05-analysis-gate.md` | Scales content output. Quality relies on gate rules and model behaviour; the doc claim is no human editor. *(2026-12-16)* In the new newsroom the maintainer merges every article. |
| One page per URL, interface translated in the browser (replaced the per-language copies on 2026-12-04, commit `4e39d8d`) | `index.html`, `dashboard/index.html`, `dashboards/*.html`, `news/index.html`, `learn/index.html`, `open-data/index.html` and the billing and members pages exist once; `src/browser/i18n/` loads the locale chunk; `scripts/i18n-static-pages.ts` writes `?lang=` alternates | One file to restyle per page and no copy drift. Non-English interface pages are hidden until translated (`.rm-i18n-pending`, 3 s cap), and search engines see English markup with `?lang=` alternates. Articles, lessons and privacy remain EN/SV content files. |
| One frame builder for every page | `scripts/render-lib/chrome/header.ts` and `footer.ts`, used by every generator and by `normalize-static-html-chrome` for the hand-maintained pages | A header or footer change is one edit plus a prebuild. 560 older news pages were never migrated and keep their own header and footer. |
| Direction A styles layered under the legacy sheet | `styles.css:7-23` imports `styles/foundation/*.css` before 14,262 legacy lines | Let U2 to U5 ship page by page without breaking the old pages, but the legacy rules win ties, so Direction A shows only where its selectors outrank them (see Presentation Layer). |
| Static pages emitted outside Rollup | `scripts/vite-plugin-static-pages.js` header | Fixed OOM (PR #2117, doc claim) for about 3,500 pages. Custom plugin to maintain. |
| No SRI on first-party assets | `vite.config.js` comment | Avoids broken caches after post-build rewrites. Integrity then rests on TLS, the S3 bucket policy, and WAF. The README still claims SRI. |
| Local-first CSV with GitHub raw fallback | `src/browser/shared/data-loader.ts` `createDataSource` | Resilience. The browser may fetch third-party-hosted (GitHub) data at runtime; CSP must allow it. |
| Dual TypeScript compilers (6.x and 7.x) | `package.json` `typescript`, `typescript-7` | Migration in progress, with two toolchains to keep green. |
| Deploy by manual dispatch | `deploy-s3.yml` `on: workflow_dispatch` | Human control over production. Differs from the org default "deploy on merge". *(2026-12-16)* Replaced by the next row. |
| *(2026-12-16)* A merge is the decision to publish | `deploy-netlify.yml:13-14,41-44` | No second approval to wait for, and the site follows `main`. The pull request is the last place to stop an article. |
| *(2026-12-16)* One door to Claude with the cost reserved first | `scripts/newsroom/claude/gateway.ts`, `budget/budget-guard.ts` | A run cannot pass $4.00, and every call is on record. Reserving the worst case means that a second article is sometimes skipped although it would have fitted. |
| *(2026-12-08)* One dashboard section for every dashboard, older charts kept under "More charts" | `dashboard-framework/render.ts`, `mountWithCharts` in 10 older modules | Every dashboard gets the same order, states, table and CSV download, and the older charts keep working. Two rendering styles live on one page, and the older half carries most of the debt (see Dashboard Findings). |
| *(2026-12-08)* Prebuilt summaries instead of 14 MB and 11 MB downloads | `scripts/build-dashboard-summaries/`, `dashboard-views/summaries.ts` (shared pure builders) | Fast free dashboards with figures identical to the browser analytics. A stale upstream export shows up as a stale summary with no warning. |
| *(2026-12-08)* Product gate in the browser, data stays public | `dashboards/access-policy.ts`, `gate.ts`, `members/access.ts` | No server change per dashboard and the open-data promise is kept. Anyone can still fetch the CSVs; only the members' files are enforced on the server. |

**Security and compliance implications.** (a) Agentic workflows run with read-only tokens and safe outputs (`permissions: contents: read`, `max-ai-credits`, `max-turns`), and harden-runner egress policies restrict outbound hosts. These are positive controls. (b) The `riksdag-regering` MCP server is external (onrender.com) and is a single upstream for parliamentary data: an integrity or availability dependency. (c) There is no infrastructure-as-code in the repo for S3, CloudFront, or IAM, so the documented multi-region replica (eu-west-1) and WAF cannot be verified from code. (d) Unescaped `innerHTML` with CSV-derived strings in dashboards is a low-to-moderate XSS vector if upstream CIA data were tampered with. Details are in `code-quality-assessment.md`. (e) *(2026-12-08)* The subscriber gate trusts the browser: a visitor can read any subscriber dashboard's data from `/cia-data/`. That is by design (ADR-002 per the module headers); profile fields meant for subscribers that come from public CSVs are a UI tier, not a secret.

### Improvement Opportunities

- Move generated content (`news/`, `analysis/daily/`, `docs/api|coverage|test-results`, `political-intelligence*.html`, `sitemap.xml`) out of the source repo, or into a content branch or bucket. Option A: a separate content repo. Option B: artifact storage with build-time fetch.
- ~~Generate per-language pages from one template plus dictionaries instead of maintaining full HTML copies.~~ Done for interface pages on 2026-12-04 (i18next, one page per URL).
- Finish the move to Direction A: make the foundation the last word in the cascade (or delete the legacy rules it replaces), style `body`, headings, lists and sections from tokens, and settle one content width and one card grid (details in Presentation Layer).
- Add IaC (CDK or CloudFormation) for S3, CloudFront, WAF, and the OIDC role, so documented controls are versioned and verifiable.
- Finish the `article-types.json` registry wiring. The registry's own description says the aggregator, renderer, index generator, and validator are "planned follow-up work".
- Remove legacy and orphan scripts (see `component-inventory.md`, Legacy and Orphan Scripts).
- *(2026-12-08)* Extend the `DashboardView` contract (summary, data date, citation, drill-down, related links) so the board parts are built once; move each older module's useful charts into views and delete invented data (Risk, Coalitions, Unusual activity fallbacks).
- *(2026-12-08)* Carry each source's latest date (for example the newest `vote_date`, `year` or `public_date`) into the summaries, so the data date shown is the data's and never today's.
- *(2026-12-14)* Make the aggregator publish only what the order list names (or have the gate reject other root files), and give a whole-article translation a sanctioned carrier before a Swedish article body is rendered. *(2026-12-15)* Done for articles from 2026-12-15 on.
- *(2026-12-14)* Record the newsroom pause in the workflow files: 13 of 14 `news-*.md` sources and their `.lock.yml` still declare a schedule. *(2026-12-15)* Done.

## Newsroom Layer: Collect, Analyse, Gate, Aggregate, Render, PR *(2026-12-14)*

> From the focused scan at commit `418f9b25` (2026-12-14). Covers what intent `specialist-agents` replaces or reuses. `scripts/parliamentary-data/`, `scripts/validators/article/` and `scripts/agentic/` were skimmed only.

### Run shape today

One gh-aw workflow per article type (14 `news-*.md` sources compiled to `.lock.yml`) runs one Copilot-engine agent on `claude-opus-5.5` for up to 60 minutes. The agent does everything: it calls the download CLI and fetch CLIs through `bash`, calls MCP tools through the gh-aw MCP gateway, writes every analysis file with the `edit` tool, runs the gate, the aggregator, the validator and the renderer, commits, and asks safe outputs for one pull request. The deterministic parts are the CLIs; the analysis, the gate's execution and the ordering of steps are prompt-driven (`.github/prompts/00` to `07`, `ext/`).

### Collect

| Source | How it is reached | Output |
|---|---|---|
| Riksdag and government documents, votes, speeches | `download-parliamentary-data.ts` → `scripts/parliamentary-data/` → `scripts/mcp-client/` → `riksdag-regering` MCP (Render) | `analysis/daily/<date>/<doc-type>/data-download-manifest.md`, `documents/<dok_id>.json`, full-text sidecars; `analysis/data/mcp-responses/<server>/<tool>/<id>.json` |
| Votes per committee report | `fetch-voting-records.ts` → MCP `get_voting_group`, `search_voteringar` | `data/voteringar/<date>/<bet>.json`; `analysis/daily/<date>/<docType>/voting-records/` with `--persist` |
| Calendar | `fetch-calendar.ts` → MCP `get_calendar_events`, riksdagen.se scrape fallback | `data/calendar/<from>_<to>.json`; pre-warm writes `data/runtime/calendar-status.json` |
| IMF | `imf-fetch.ts` (Datamapper, SDMX with a subscription key) | stdout JSON; `analysis/data/imf/<indicator>/<country>.json` with `--persist` |
| SCB | `scb-fetch.ts` → `scb-mcp.onrender.com` MCP | `analysis/data/scb/` with `--persist` |
| Riksbank | `riksbank-fetch.ts` (three riksbank.se pages) | `analysis/data/riksbank/` with `--persist` |
| World Bank | gh-aw `world-bank` MCP server only (`worldbank-mcp@1.0.1`) | agent-cited values |
| Polling, Lagrådet, RSS | pre-warm action (`polling-fetch.ts`, `lagradet-fetch.ts`, `rss-watch.ts`) | `data/runtime/*.json` |

The MCP client resolves its endpoint per call: `MCP_SERVER_URL`, else the gh-aw gateway when one is detected, else the Render URL. Outside gh-aw it calls Render directly with no token and no session handshake.

### What gets published

1. The agent writes root `*.md` artifacts and `documents/<dok_id>-analysis.md` into `analysis/daily/<date>/<sub>/`, snapshots Pass 1 into `pass1/` (gitignored) and rewrites in Pass 2.
2. The bash gate (13 checks) must pass: all 23 files exist, per-document coverage, no stub markers, evidence per item, Mermaid, Pass-2 evidence, executive brief `## BLUF` and `## Decisions` with a publishable H1, Family D structure, PIR sidecar, full-text availability, supplementary artifacts, then `validate-article.ts` (check 12, after aggregation) and `check-analysis-language.ts` (check 13).
3. `aggregate-analysis.ts` writes `article.md`: executive brief first, the Reader Intelligence Guide, the ordered sections, then every other root `.md` alphabetically, then the sources appendix.
4. `render-articles.ts` writes `news/<date>-<sub>-<lang>.html` for the requested languages (default `en,sv`; the workflows pass `--lang all`). Non-English pages keep the English body with a localized lead and SEO from `executive-brief_<lang>.md` when it exists.
5. The agent commits and calls `safeoutputs___create_pull_request` once; a failed call is recovered by `news-pat-pr-fallback.yml` from a git bundle.

### Translation today

`news-translate.md` (Sonnet 4.6, three runs a day) is the only writer of `executive-brief_<lang>.md`. A shell step builds a worklist of English briefs whose 13 targets are missing or lack the `<!-- source-sha: <commit> -->` marker of the brief's last commit; the agent translates, validates with `validate-executive-brief-translations.ts`, post-processes titles and opens one PR. No step translates the article body.

*(2026-12-15)* This section describes the old newsroom. Its workflows no longer have a schedule; the Newsroom Pipeline below replaces them.

## Article Publishing and Deploy Layer *(2026-12-15, updated 2026-12-16)*

> From the focused scans at commit `3febb0f3` (intent `article-feed`) and `bf9cce72` (intent `article-review`). `scripts/newsroom/collect/` and the article feed were skimmed only.

### From documents to a pull request

`newsroom.yml` is started by hand and has three jobs. Each hands its whole run folder to the next as a workflow artifact, kept 90 days.

| Job | What it does | What it leaves behind |
|---|---|---|
| collect | Fetches documents and context for a period; no AI | `bundle.json` (with the covered `window`), `<type>/documents.json`, `context/<name>.json`, `run-log.json` |
| analyse | Specialists read the bundle, a writer makes the article, a gate checks it with one repair, then it is translated. The only job with the Claude key | `handoffs/<type>/<role>.json`, `articles/<type>/` (parts, `article.md`, `article.sv.md`, `evidence.json`), outcomes in the run log |
| publish | Rebuilds and checks the article and its pages, then opens one pull request per date. The only job that may write to the repository | `analysis/daily/<date>/<type>/`, `news/<date>-<type>-{en,sv}.html` on the branch `newsroom/<date>` |

Nothing merges by itself. The pull request text tells the maintainer to correct the part files and `article.sv.md`, not `article.md` or the pages, which are made from them.

### How the analyse job works *(2026-12-16)*

- **One article at a time** (`analyse/job.ts:73-105`). Before each, the budget guard checks that the article's worst case fits what is left of the $4.00. If it does not, the article is skipped.
- **Order within an article** (`analyse/article.ts:90-164`): specialists at the same time, writer, gate, at most one repair and the gate again, translation with at most one repair, evidence, ready. Transaction 11 shows it.
- **Who sees what.** A specialist gets the documents and digests its role needs. The writer gets the handoffs and a list of documents, never their text. The translator gets the article and the original quotations.
- **Every call goes through one gateway** (`claude/gateway.ts`), which reserves the cost, retries, and records the result. A failed call becomes an outcome of the article, not a crash.
- **The job runs once.** A second attempt of the analyse job is refused (`run-log/run-log.ts:234`), so that money already spent is never hidden.

The gate checks form, references and length, and the translation check compares the two languages. Nothing checks whether a claim is supported or a sentence is neutral.

**Where a review of an article fits (US-0209, not built).** `translate()` (`analyse/article.ts:149-164`) is passed by every accepted article and has the English text, documents, digests and handoffs in memory.

| Place | For | Against |
|---|---|---|
| In the analyse job, after or beside the translation | No new job, key or data transfer; only finished articles are reviewed | Shares the job's budget and 55 minutes; cannot be repeated alone |
| In the analyse job, before the translation | A serious finding is known early | The story lets the article go on anyway, so nothing is saved, and articles dropped later are reviewed too |
| In a job of its own | Can be repeated; its own time limit | A second job with the Claude key; changes the workflow and the tests that pin it |

The results have to travel in the run folder outside `articles/`, because `listPublished` refuses unknown files there, and reach the pull request text as checked data.

### The pull request *(2026-12-16)*

- One per date. It can hold several articles, and articles from earlier runs of the same date (`publish/push.ts:56-73`, `publish/git.ts:196-210`).
- The text has one section per run, found by hidden marks. The oldest are left out when the text would be longer than 60,000 characters.
- It is always opened ready for review. The code has no support for drafts (`publish/github.ts:112-129`).
- GitHub starts no other checks on it, because it is opened with the workflow's own token (`publish/page-check.ts:5`). The publish job therefore checks the pages itself.

### What reaches the repository, and what does not

| Information | During the run | In the repository |
|---|---|---|
| Article text, English and Swedish | yes | yes |
| Title and description | yes | English in `executive-brief.md`, Swedish in the front matter of `article.sv.md` |
| Findings with confidence, source, excerpt and link | `handoffs/` | `evidence.json`, since #16 |
| Covered period | `bundle.json`, `run-log.json` | `evidence.json` |
| Document titles and official links | `<type>/documents.json` | `evidence.json`, and where the article text has them |
| Corrections and withdrawals | none | `data/article-changes.json`, written by hand |
| Cost, outcomes and what was refused | `run-log.json` | no, only the pull request text |

Four rules decide which files can be published:

- `PUBLISHED_FILE` (`analyse/outcome.ts:150`) accepts `.md` files at the top of the folder or in `documents/`; `evidence.json` is the one exception.
- `listPublished` (`analyse/files.ts:67-79`) throws on a file that is not a known part.
- `isAllowedPath` (`publish/paths.ts:46`) stops the job for a change outside the date's article folders and pages.
- The aggregator lists JSON files found in an article folder as sources, in `article.md` and on the page, so adding one changes the article. `evidence.json` is left out of that list (`aggregator/aggregate.ts:247`).

### Newsroom articles and older ones

`isNewsroomDate` (`render-lib/newsroom-dates.ts`) splits the archive at 2026-12-15. From that date only files in the order list are published, and the Swedish page comes from `article.sv.md` alone. Before it, the Swedish page is the English body with a Swedish lead, and an `article.sv.md` is ignored.

An article's date is the date of the run, not the day it was merged. To read the articles of a past week, a job can take `analysis/daily/<date>/` on `main`, or the article feed on the site. Two articles from the new newsroom exist, both of 2026-12-15.

### From merge to live site *(2026-12-16)*

1. A push to `main` runs Quality Checks. When it passes, `deploy-netlify.yml` starts by itself; it can also be started by hand.
2. `build` waits for the test workflow on the same commit, builds the whole site with no secrets, checks the result (the article feed included), and keeps `dist/` for 3 days.
3. `deploy` starts at once. No approval is asked for: merging to `main` is the decision to publish. It stops as "Superseded" if a newer commit is on `main`.
4. It uploads a draft, probes the page and the security headers, records the live deploy as the restore target, publishes the same draft, checks the published id and probes production.
5. It compares the article feed before and after, and notifies subscribers of new, changed and withdrawn articles. A failure here does not fail the deploy.

The deploy job checks out only the Netlify CLI, `netlify.toml`, the probe scripts and the notifier (`deploy-netlify.yml:409-421`), installs no project dependencies, and can reach only a fixed list of hosts. A rollback is a restore made in Netlify, outside any workflow.

`dist/` gets only what Vite emits, `public/`, and the files `postbuild` copies or builds by name. `rss.xml` and `feed/v1/` are among them; `data/news-articles.json` is not.

## Presentation Layer: Pages, Frame, Styles and Languages

> From the focused scan at commit `418d9609` (2026-12-06). Covers what intent `design-overhaul` changes.

### How a public page is produced

| Page family | Files | Who writes the markup | Frame source | Script entry | Language model |
|---|---|---|---|---|---|
| Homepage | `index.html` | Hand-maintained `<head>`; `<main>` between `rm-home:start/end` markers by `scripts/generate-homepage/` | `normalize-static-html-chrome` (modern pass) | `src/browser/main.ts` | Interface page (head script, i18next) |
| Dashboard hub and 13 dashboard pages | `dashboard/index.html`, `dashboards/*.html` | Hand-maintained | `normalize-static-html-chrome` | `cia-entry.ts` (hub), `main.ts` (pages) | Interface page |
| Politician dashboard | `politician-dashboard.html` | Hand-maintained | `normalize-static-html-chrome` | `main.ts` | Interface page (outside the 2026-12-06 scan; analyzed 2026-12-08, see Dashboards Layer) |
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

## Dashboards Layer: Pages, Gate, Framework, Charts and Data *(2026-12-08)*

> From the focused scan at commit `5e114186` (2026-12-08). Covers what intent `dashboard-value-review` changes.

### Overview

The 14 dashboards are 14 hand-maintained HTML pages (13 under `dashboards/`, plus `politician-dashboard.html` at the root) and one hub (`dashboard/index.html`). Each dashboard page has, inside `main.rm-page--dashboard`, a back link, the page's own `h1` and one-line summary, a framework section `section.rm-dashboard[data-rm-dashboard="<view id>"]` with a static `h2[data-rm-part="heading"]`, and links to related dashboards. Subscriber pages wrap all of that in `section.rm-gate[data-rm-gate="<slug>"]` and add the older module's container (for example `#party-dashboard`) under "More charts". Free pages have no gate and no "More charts".

```mermaid
flowchart LR
  subgraph Page["Dashboard page (dashboards/slug.html or politician-dashboard.html)"]
    H1["h1 name and one-line summary"]
    GATESEC["section data-rm-gate (subscriber pages only)"]
    FW["section data-rm-dashboard: framework section"]
    MORE["older container, e.g. id party-dashboard: More charts"]
    REL["More dashboards links"]
  end
  MAIN["src/browser/main.ts startDashboards"] --> GATE["Subscriber Access Gates: dashboards/gate.ts + access-policy.ts"]
  GATE --> ACCESS["members/access.ts readAccess"]
  ACCESS --> API["GET /api/subscription-status"]
  MAIN --> LAZY["lazy-loader.ts IntersectionObserver"]
  GATE -->|"subscribed: hand over gated containers"| LAZY
  LAZY --> VIEWPAGE["dashboard-views/pages/*.ts (free views)"]
  LAZY --> MOD["Dashboard Chart Modules: dashboards/*.ts init"]
  VIEWPAGE --> FWK["Dashboard Framework and Views: mountDashboard, renderDashboard"]
  MOD -->|"mountWithCharts(view, drawCharts)"| FWK
  FWK --> LOAD["dashboard-framework/load.ts loadTables"]
  MOD --> FETCH["own fetch or shared loadCSV"]
  LOAD --> DATA["CIA Data Exports: /cia-data/*.csv and /cia-data/summaries/*.csv"]
  FETCH --> DATA
  SUMB["Dashboard Summaries Builder (prebuild step 13)"] --> DATA
  FWK --> FW
  MOD --> MORE
```

Text fallback: `main.ts` looks for a gate section. If there is one, the gate asks `members/access.ts` for the visitor's access (cached five minutes, otherwise `GET /api/subscription-status`) and only when the answer is "subscribed" hands the containers inside the gate to the lazy loader. Free pages hand their container over at once. The lazy loader imports either a free view's page entry, which mounts its view through the framework, or an older chart module, whose `init()` mounts its framework section and draws its own "More charts". The framework loads its CSVs through `load.ts` (same-origin, then the CIA repository on GitHub); the older modules fetch their own CSVs. The prebuild summaries builder writes the small CSVs the free views read.

### The dashboard section contract

A view (`DashboardView<D>` in `dashboard-framework/types.ts`) declares: `id` (texts under `dashboardViews.<camelCase id>`), `sources` (CSV files by key; the first is the download), optional `fullSource` (the full export a summary was built from), optional `prepare`, `periods` (oldest first), optional `defaultPeriod`, and `build(data, periodId, context)` returning a `ViewResult` (finding sentence, key `figures` with optional `previous`, a library-independent `chart` spec, `explainer` text, optional `table`, optional `extra` controls) or `{ empty: true }`.

`renderDashboard` (`render.ts`) fills the section in a fixed order: heading (the finding written into the page's static `h2`), the static lead if present, period control (`select` when more than one period, written to `?period=`), key figures (`dl` with value and change against the previous period), the main chart in a `figure` with "What this shows" in an `aside` (plus a full-data link), the values table in a scrolling region, the `extra` area, and the CSV download link. States: loading (`aria-busy`, status "Loading the data…"), no data for the period (descriptive title, message, download link), load failure (message and Try again button), Chart.js missing (chart removed, table keeps every value).

What the contract has no field for today, and the boards draw: a summary box ("In short"), a data date and citation line, a drill-down panel opened from a bar, related-dashboard links built from data, and member or minister name links.

### Gate and tiers

`DASHBOARD_ACCESS` (`access-policy.ts`) is the one list of slugs, tiers and container ids: 4 `free`, 10 `subscribers`. `initDashboardGate` (`gate.ts`) returns `'none'` without a gate section and `'free'` for a free slug; otherwise it shows `checking`, then `subscribed` (mount), `for-subscribers` (notice, Subscribe, Sign in back to the page with `?rm-gate=signed-in`, links to the free dashboards), `ended` (Renew) or `unavailable` (alert). Back from sign-in, it skips the cache, removes the parameter and moves focus to the `h1`. The flow is one-way: the gate decides, then mounts.

The members' pages use a different, server-enforced gate (`members/gate.ts` `openGate`): the content area stays hidden until `/api/members-file` or `/api/members-briefings` answers 200, and 401 or 403 replies become sign-in, session-ended or renew notices. A partly free profile can use both: the dashboard gate for the stats drawn from public CSVs, and the members' file for the per-vote record.

### Profiles (not built)

No member or minister profile exists. Candidate building blocks found: the members' voting history (`/api/members-file?path=voting-history/<person id>.json`, built nightly for every seated member), the person id shared by every member-level CSV, the member and role exports listed in `api-documentation.md` section 7, the static page generators (`scripts/generate-content-pages/` pattern) and the Vite page sets (`vite.config.js`, guarded by `tests/vite-config-page-sets.test.ts`). Whether profiles are one page per person (about 349 members plus ministers, built in the prebuild) or one page reading `?id=` is a design decision for later stages.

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

*(2026-12-14)* Transaction 9 shows the same run in the detail found at `418f9b25`, including the pre-warm, the gateway, the 23 artifacts, the bash gate and the PR fallback.

### Transaction 2: Visitor opens the homepage and a dashboard loads

> *(2026-12-06)* Since the redesign the homepage (`index.html`, one file, no `index_sv.html`) holds no dashboards; the same lazy flow below now runs on the `dashboards/*.html` pages and `politician-dashboard.html`, and the four framework views load Chart.js and PapaParse without D3. Transaction 4 shows the current page start-up with languages and the frame. *(2026-12-08)* Transactions 6 and 7 show the current dashboard flow with the subscriber gate and the framework section.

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

*(2026-12-16)* From the merge on, this is replaced by the Netlify deploy in Transaction 10, which starts by itself.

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

### Transaction 6: Visitor opens a subscriber dashboard (gate, load, render) *(2026-12-08)*

```mermaid
sequenceDiagram
  participant User as Visitor
  participant Page as dashboards/parties.html
  participant Main as main.ts startDashboards
  participant Gate as dashboards/gate.ts
  participant Acc as members/access.ts
  participant API as GET /api/subscription-status
  participant Lazy as lazy-loader.ts
  participant Mod as dashboards/party-dashboard.ts
  participant FW as dashboard-framework render.ts
  participant Load as dashboard-framework load.ts
  participant CSV as /cia-data CSVs

  User->>Page: open page
  Page-->>User: h1, summary and What you get (all visitors)
  Page->>Main: initAll, then initI18n
  Main->>Gate: initDashboardGate for data-rm-gate parties
  Gate-->>User: status Checking your subscription
  Gate->>Acc: readAccess
  alt cached under 5 minutes
    Acc-->>Gate: cached result
  else ask the server
    Acc->>API: GET with cookies
    API-->>Acc: signedIn, status, active
    Acc-->>Gate: subscribed, no-subscription, ended, signed-out or unavailable
  end
  alt subscribed
    Gate->>Lazy: hand over containers inside data-rm-gate-dashboard
    Lazy->>Mod: import and init when in view
    Mod->>FW: mountWithCharts(partiesView, drawCharts)
    FW->>Load: loadTables(view.sources)
    Load->>CSV: same-origin, then GitHub fallback
    alt load failed
      FW-->>User: error message and Try again
    else loaded
      FW-->>User: finding, period, key figures, chart, What this shows, table, CSV link
    end
    Mod->>CSV: fetch More charts CSVs
    Mod-->>User: More charts (Chart.js and D3)
  else for-subscribers
    Gate-->>User: For subscribers notice, Subscribe, Sign in, free dashboards
  else ended
    Gate-->>User: Subscription ended, Renew
  else unavailable
    Gate-->>User: alert, nothing mounted
  end
```

Text fallback: every visitor gets the page's name, summary and "What you get" from the HTML. `main.ts` runs the gate on the page's gate section. The gate shows "Checking your subscription", reads the access result from the five-minute session cache or from `GET /api/subscription-status`, and only for "subscribed" hands the containers to the lazy loader. When the container comes into view, the older module's `init()` mounts its framework section, which loads the view's CSVs and draws the finding, period control, key figures, chart, "What this shows", table and CSV link, or an error with Try again; the module then draws its own "More charts". Otherwise the gate shows the subscriber notice with Subscribe, Sign in and links to the free dashboards, the renew notice, or an alert, and loads no chart code or data.

### Transaction 7: Free dashboard and the prebuilt summary *(2026-12-08)*

```mermaid
flowchart TD
  subgraph Build["prebuild step 13"]
    SRC["cia-data: ballot export 14 MB, committee decisions 11 MB, politician export, minister roles, yearly committee documents"] --> SB["scripts/build-dashboard-summaries build.ts"]
    SB --> PURE["dashboard-views/summaries.ts builders over shared/analytics"]
    PURE --> OUT["cia-data/summaries: government-alignment, close-votes, attendance, attendance-members, committee-workload"]
  end
  subgraph Browser["Visitor browser, no gate"]
    MAIN["main.ts: no data-rm-gate, hand over at once"] --> LV["dashboard-framework lazy-view.ts"]
    LV --> PAPA["register PapaParse"]
    LV --> CHART["start Chart.js, not awaited"]
    LV --> PAGE["dashboard-views/pages/attendance.ts init"]
    PAGE --> MD["mountDashboard(attendanceView)"]
    MD --> RD["renderDashboard: loadTables(summary, behaviour, members)"]
    RD --> FIG["finding, figures, table shown"]
    CHART --> DRAW["chart drawn when Chart.js arrives, or left out"]
    FIG --> DRAW
  end
  OUT --> RD
```

Text fallback: in the prebuild, the summaries step reads five CIA exports, runs the same pure builders the browser analytics use, and writes five small CSVs, failing without writing anything when a source is missing or empty. In the browser a free page has no gate, so `main.ts` hands its container over at once. The lazy view registers PapaParse, starts Chart.js without waiting for it and runs the page entry, which mounts the view. The framework loads the summary CSVs and shows the finding, figures and table first, then draws the chart when Chart.js arrives or leaves it out with the table kept.

### Transaction 8: Drill-down from a dashboard to a profile (target, not built) *(2026-12-08)*

```mermaid
sequenceDiagram
  participant User as Visitor
  participant Dash as Members or Ministers dashboard
  participant Panel as drill-down panel (to build)
  participant Prof as profile page (to build)
  participant Acc as members/access.ts
  participant CSV as /cia-data member and role CSVs
  participant MF as GET /api/members-file voting-history id

  User->>Dash: press a bar or a name
  Dash->>Panel: open panel for that member or ministry
  Panel-->>User: latest items and Full profile link
  User->>Prof: open profile for person id
  Prof->>CSV: load basics (name, party, roles, years)
  Prof-->>User: breadcrumb, name, role line, committees and roles (free)
  Prof->>Acc: readAccess
  alt subscribed
    Prof->>CSV: load figures (attendance, rebellions, motions, questions)
    Prof->>MF: load the member's votes (server-checked)
    MF-->>Prof: votes this term
    Prof-->>User: In short, key figures with data date, finding, latest activity
  else not subscribed
    Prof-->>User: Stats and voting record are for subscribers, Subscribe, Sign in
  end
```

Text fallback: this is the target flow drawn on the boards, mapped to the parts that exist. Pressing a bar or a name on the Members or Ministers dashboard opens a drill-down panel (to be built) with a link to the full profile (to be built). The profile loads the basics from the public member and role CSVs and shows them to everyone. It then reads the access result: subscribers also get the figures from public CSVs and the member's per-vote record from the server-checked members' file; other visitors get one panel saying the stats and voting record are for subscribers, with Subscribe and Sign in. The figures from public CSVs are hidden only in the interface; the voting record is protected on the server.

### Transaction 9: Old newsroom run, realtime monitor with PR fallback *(2026-12-14)*

```mermaid
sequenceDiagram
  participant Sched as GitHub scheduler
  participant Lock as news-realtime-monitor.lock.yml
  participant Pre as news-prewarm action
  participant Agent as Copilot agent (claude-opus-5.5)
  participant GW as gh-aw MCP gateway
  participant MCP as riksdag-regering MCP (Render)
  participant DL as download-parliamentary-data.ts
  participant FS as analysis/daily/DATE/SUB
  participant Gate as bash gate (05-analysis-gate.md)
  participant Agg as aggregate-analysis.ts
  participant Val as validate-article.ts
  participant Rend as render-articles.ts
  participant SO as safe outputs
  participant FB as news-pat-pr-fallback.yml

  Sched->>Lock: cron 1000 and 1530 UTC weekdays
  Lock->>Pre: npm ci, tools/list warm-up (6 tries, 20 s apart)
  Pre->>MCP: JSON-RPC tools/list
  MCP-->>Pre: tool list (or cold start)
  Pre-->>Lock: data/imf-context.json, data/runtime/*.json
  Lock->>Agent: prompts 00-07 plus ext/tier-c-aggregation
  Agent->>GW: get_sync_status health gate
  GW->>MCP: tools/call
  Agent->>DL: bash call with date and limit 20
  DL->>GW: tools/call get_propositioner, get_motioner, ...
  GW->>MCP: tools/call
  MCP-->>DL: documents
  DL->>FS: data-download-manifest.md, documents/*.json
  Agent->>FS: Pass 1, 23 artifacts plus documents/*-analysis.md
  Agent->>FS: Pass 2 read-back and rewrite
  Agent->>Gate: checks 1-11 and 13
  alt a check fails
    Gate-->>Agent: failure lines
    Agent->>FS: fix artifacts
  else all pass
    Agent->>Agg: aggregate to article.md
    Agg->>FS: article.md
    Agent->>Val: check 12 on article.md
    Agent->>Rend: render all 14 languages
    Rend->>FS: news/DATE-SUB-LANG.html (14 files)
    Agent->>SO: create_pull_request (max 1)
  end
  alt safe output fails or job times out
    Lock-->>FB: workflow_run completed
    FB->>FB: fetch bundle from agent artifact, push branch, open PR
  end
```

Text fallback: the scheduler starts the compiled realtime-monitor workflow. The pre-warm action installs dependencies, wakes the Render MCP server with up to six `tools/list` calls, and writes IMF and runtime context files. The Opus agent checks MCP health through the gh-aw gateway, runs the download CLI (which calls the MCP tools through the same gateway) and writes the manifest and document JSON. It then writes the 23 artifacts and the per-document analyses in Pass 1, rewrites them in Pass 2, and runs the bash gate. On failure it fixes the artifacts; on success it aggregates `article.md`, validates it, renders 14 language pages and asks safe outputs for one pull request. If that call fails or the job runs out of time, the host-side fallback workflow recovers the commit from the agent's git bundle and opens the pull request.

### Transaction 10: Newsroom article from run to live page *(2026-12-15, updated 2026-12-16)*

```mermaid
sequenceDiagram
  participant M as Maintainer
  participant C as newsroom.yml collect
  participant A as newsroom.yml analyse
  participant P as newsroom.yml publish
  participant R as Repository main
  participant B as deploy-netlify.yml build
  participant D as deploy-netlify.yml deploy
  participant N as Netlify
  participant S as Feed subscribers

  M->>C: start by hand
  C->>A: run folder (bundle, documents, context, run log)
  A->>A: specialists, writer, gate, translation, evidence
  A->>P: run folder (handoffs, article parts, article texts, evidence)
  P->>P: rebuild article and pages, compare, check
  P->>R: pull request for the date (articles, evidence and pages only)
  M->>R: review, correct, merge
  R->>B: Quality Checks passed on main
  B->>B: prebuild, vite build, postbuild with article feed, minify
  B->>D: site-dist artifact, no approval
  alt a newer commit is on main
    D->>D: stop as Superseded
  else this is the newest commit
    D->>N: upload draft
    D->>N: probe draft and its headers
    D->>N: publish the same draft
    D->>N: verify and probe production
    D->>S: signed notice of new, changed and withdrawn articles
  end
```

Text fallback: the maintainer starts the newsroom by hand. Collect writes the run folder, analyse adds the specialists' handoffs, the finished article and its evidence, and publish rebuilds and checks the article before it opens a pull request with only the article folders and pages. The handoffs and the run log stay in the run's artifacts. After review and merge, the passed Quality Checks run starts the Netlify workflow. It builds the whole site with the article feed and goes on without waiting for an approval, but stops if a newer commit is on `main`. Otherwise it uploads a draft, probes it, publishes that same draft, checks production, and tells the feed's subscribers what changed.

### Transaction 11: One article in the analyse job *(2026-12-16)*

```mermaid
sequenceDiagram
  participant J as analyse/job.ts
  participant A as analyse/article.ts
  participant G as claude/gateway.ts
  participant U as budget/budget-guard.ts
  participant L as journal and run log
  participant C as Claude API
  participant F as Run folder

  J->>U: does the worst case of this article fit
  alt it does not fit, or the run has stopped
    J->>L: outcome skipped
  else it fits
    J->>A: produceArticle
    A->>G: all specialists at the same time
    G->>C: count the input
    G->>U: reserve the highest possible cost
    G->>L: journal line reserved
    G->>C: send, at most three attempts
    G->>L: journal line settled with tokens and cost
    G-->>A: answers or failures
    A->>F: handoffs, one file per role
    A->>G: writer, from the handoffs
    A->>A: gate
    opt the gate fails
      A->>G: writer-repair, once
      A->>A: gate again
    end
    A->>G: translation, with one repair if needed
    Note over A,G: a review of the article (US-0209) would fit here, not built
    A->>F: article.sv.md and evidence.json
    A-->>J: ready, or dropped with a reason
    J->>L: outcome of the article
  end
```

Text fallback: before each article the job asks the budget guard whether its worst case fits what is left; if not, the article is recorded as skipped. Otherwise all specialists are asked at once. Every call goes through the gateway, which counts the input, reserves the highest possible cost, writes a journal line, sends with at most three attempts, and writes the real tokens and cost. The handoffs are saved, the writer makes the article from them, and the gate checks it, with one repair. The translation follows, with one repair. A review of the article would fit at this point; it is not built. Last, the Swedish text and the evidence are saved, and the article is recorded as ready or dropped with a reason.
