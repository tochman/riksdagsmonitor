# Developer Code Scan: riksdagsmonitor (intent specialist-agents)

- Date: 2026-12-14
- Commit: 418f9b2590a073208d5c5a6e8efcb69eedf5f273 (snapshot head)
- Breadth: focused scan of the paused newsroom (collect, MCP client, aggregation, quality gate, rendering, translation, gh-aw prompts and workflows)
- Depth: Standard. Code was read only; no tests, builds or programs of the project were run.
- Performed by: developer agent alone (collaborators off)

## Developer Code Scan Results

### Scan Coverage

- **Analyzed deeply**:
  - scripts/download-parliamentary-data/
  - scripts/download-parliamentary-data.ts
  - scripts/mcp-client/
  - scripts/mcp-client.ts
  - scripts/mcp-query-cli.ts
  - scripts/aggregate-analysis.ts
  - scripts/analysis-reader.ts
  - scripts/validate-article.ts
  - scripts/render-articles.ts
  - scripts/render-lib/aggregator/order.ts
  - scripts/render-lib/aggregator/aggregate.ts
  - scripts/render-lib/aggregator/frontmatter.ts
  - scripts/render-lib/aggregator/per-document.ts
  - scripts/render-lib/article.ts
  - scripts/generate-news-indexes.ts
  - scripts/generate-news-indexes/index.ts
  - scripts/check-analysis-language.ts
  - scripts/validate-news-translations.ts
  - scripts/scb-fetch.ts
  - scripts/riksbank-fetch.ts
  - scripts/imf-fetch.ts
  - scripts/fetch-voting-records.ts
  - scripts/fetch-calendar.ts
  - .github/workflows/news-realtime-monitor.md
  - .github/workflows/news-translate.md
  - .github/workflows/news-election-cycle.md
  - .github/workflows/news-pat-pr-fallback.yml
  - .github/actions/news-prewarm/
  - .github/prompts/README.md
  - .github/prompts/00-base-contract.md
  - .github/prompts/02-mcp-access.md
  - .github/prompts/03-data-download.md
  - .github/prompts/04-analysis-pipeline.md
  - .github/prompts/06-article-generation.md
  - .github/copilot-mcp.json
  - analysis/article-types.json
- **Skimmed only** (headers, exports or headings; inside the snapshot unless marked *outside*):
  - scripts/render-lib/ (other 61 files: cleaning/, seo/, markdown/, chrome/, article-brief-lead.ts headers)
  - scripts/generate-news-indexes/ (helpers, template)
  - scripts/analysis-reader/ (parsers; only the import graph was checked)
  - scripts/analysis-references.ts (header and importers only)
  - scripts/imf-fetch/, scripts/fetch-calendar/ (file list, persistence paths)
  - .github/prompts/05-analysis-gate.md, 07-commit-and-pr.md (check list and headings), .github/prompts/ext/, .github/prompts/seo-metadata-contract.md (not opened)
  - .github/actions/news-resolve-inputs/ (not opened beyond the base contract's description of it)
  - analysis/methodologies/ (file list, line counts, `artifact-catalog.md` headings; about 14.5k lines not read)
  - *outside*: scripts/parliamentary-data/ (fetch-task tool names, persistence paths, `DownloadedData` type)
  - *outside*: scripts/validators/article/ (rule list, thresholds, placeholder patterns)
  - *outside*: scripts/scb-client.ts (endpoint constant)
  - *outside*: the other 10 `.github/workflows/news-*.md` and `news-propositions.lock.yml` (trigger lines only)
  - *outside*: analysis/daily/2026-04-24/propositions/ (file listing only, as a sample of the bundle shape), .gitignore, package.json scripts, tests/ (file names mapped to scripts)
- **Left out**: node_modules/, dist/, coverage/, docs/api/, docs/coverage/, docs/test-results/ (build or generated output, not opened); .thadeus/; AI-DLC's own install (.claude/, aidlc/).

### Packages Found

- `riksdagsmonitor` (root, single npm package) — static site plus build-time TypeScript CLIs — TypeScript on Node 26 through `tsx` — the newsroom scripts are not a separate package.
- No `@anthropic-ai/sdk` or other model client is a dependency (`package.json`); the only MCP-related package is `worldbank-mcp` 1.0.1 (dev).

### Build System

- **Type**: npm with `tsx` for CLIs; Vite for the site.
- **Config Files**: `package.json` (`download-data`, `download-data:today`, `download-data:weekly`, `aggregate-analysis`, `render-articles`, `generate-news`, `validate-article`, `validate-news`, `validate-exec-brief-translations`, `check:analysis-language`, `check:headline-quality`, `generate-news-indexes`), `tsconfig.scripts.json`.
- **Build Dependencies**: `download-parliamentary-data.ts` → `download-parliamentary-data/` → `parliamentary-data/` → `mcp-client/`; `aggregate-analysis.ts` → `render-lib/` (aggregator); `render-articles.ts` → `render-lib/` (aggregator, article, chrome, markdown); `validate-article.ts` → `validators/article/` → `render-lib/article-types.ts`; `imf-fetch.ts`, `scb-fetch.ts`, `riksbank-fetch.ts` → `parliamentary-data/data-persistence.ts`.

### APIs Discovered

- MCP over HTTP (JSON-RPC 2.0, `tools/call`) — `scripts/mcp-client/` — riksdag-regering server; 15 tool names called from code: `search_dokument`, `get_dokument_innehall`, `get_propositioner`, `get_motioner`, `get_betankanden`, `get_interpellationer`, `get_fragor`, `search_regering`, `search_ledamoter`, `search_voteringar`, `get_voting_group`, `search_anforanden`, `get_calendar_events`, `get_g0v_document_content`, plus `get_sync_status` in prompts and `mcp-query-cli.ts` examples. The class comment says the server exposes 32 tools.
- Endpoint resolution (`mcp-client/config/gateway-resolver.ts`): `MCP_SERVER_URL` env, else the gh-aw AWF gateway (`http://host.docker.internal:8080/mcp/riksdag-regering`) when a gateway key or config is detected, else the direct `https://riksdag-regering-ai.onrender.com/mcp`. Outside gh-aw the direct URL is used with no token, so no session handshake runs (`session.ts` skips `initialize` without a token) and plain `tools/call` is sent; the pre-warm action proves the server answers stateless `tools/list` with plain JSON.
- SCB MCP (`scripts/scb-client.ts`, default `https://scb-mcp.onrender.com/mcp`, override `SCB_MCP_SERVER_URL`) — a second Render-hosted MCP server.
- HTTPS: IMF Datamapper and SDMX 3.0 (`imf-fetch.ts`, SDMX needs `IMF_SDMX_SUBSCRIPTION_KEY`), riksbank.se pages (`riksbank-fetch.ts`, 3 kinds), riksdagen.se calendar scrape fallback (`fetch-calendar/scraper/`).
- CLI contracts (internal): see Handoff Summary for the data bundle and the aggregation and render contracts.

### Frameworks & Libraries

- unified / remark / rehype with `rehype-sanitize` — article Markdown to HTML (`render-lib/markdown/`, skimmed).
- gray-matter — front matter in `article.md` (`render-lib/article.ts`).
- Node `fetch`, `AbortController` — MCP transport and fetch CLIs.
- gh-aw (GitHub Agentic Workflows): the base contract cites v0.74.3, while `02-mcp-access.md:88` says the lock files now come from gh-aw v0.90.1 with MCP Gateway v0.4.27, Copilot engine, models `claude-opus-5.5` (13 workflows) and `claude-sonnet-4.6` (`news-translate`).

### Test Coverage

- **Test Directories**: `tests/mcp-client/` (15 test files across config, methods, transport, error classification) plus `tests/mcp-client-*.test.ts` (4); `tests/auto-full-text-top-n.test.ts` (downloader args); `tests/parliamentary-data/` (14); `tests/render-lib*.test.ts`, `tests/article-pipeline.test.ts`, `tests/render-lib-leaf-modules.test.ts` (aggregator); `tests/validate-article.test.ts`, `tests/validators/article/rules.test.ts`, `tests/validators-article-rules.test.ts`; `tests/validators/news-translations/` (7); `tests/check-analysis-language.test.ts`; `tests/generate-news-indexes/` (9); `tests/scb-fetch.test.ts`, `tests/riksbank-fetch.test.ts`, `tests/imf-fetch-cli.test.ts`, `tests/imf-fetch/` (6), `tests/fetch-voting-records.test.ts`, `tests/fetch-calendar/` (9), `tests/calendar-fetch.test.ts`; `tests/agentic/` (gate, 24); `tests/news-prewarm-context-scripts.test.ts`, `tests/news-resolve-inputs*.test.ts`, `tests/news-translate-*.test.ts`, `tests/news-workflow-pass2-budget-contract.test.ts`, `tests/news-workflows-imf-secret.test.ts`, `tests/gh-aw-pat-pr-fallback.test.ts`, `tests/network-diagnostics.test.ts`, `tests/agentic-workflow-*.test.ts`; `tests/article-types.test.ts`, `tests/render-lib-article-types.test.ts`.
- **Test Frameworks**: Vitest 5 (happy-dom, forks pool); no Cypress for the pipeline.
- **Coverage Config**: present (`vitest.config.js`, 80/80/70/70); test names only were mapped, the exclusion list was not re-read in this run.
- Not covered by any test found: `aggregate-analysis.ts` and `render-articles.ts` as CLIs (their libraries are tested), `mcp-query-cli.ts`, `analysis-reader.ts` parsers, `analysis-references.ts`, `download-parliamentary-data/pre-article-analysis/` as an orchestrator (only `args.ts` is tested by name). `tests/workflows/` holds contract tests only for the email and members workflows, none for news workflows.

### Code Quality Indicators

- **Linting**: ESLint flat config (`eslint.config.js`), not re-read.
- **CI/CD**: 14 `news-*.md` gh-aw sources with 14 compiled `news-*.lock.yml`; `news-pat-pr-fallback.yml` (host-side recovery on `workflow_run`); `.github/actions/news-prewarm` (419 lines) and `news-resolve-inputs` (284 lines) composite actions.
- **Documentation**: every module carries an `@module` header; the prompt library (`.github/prompts/`, 10 top-level files with 2,385 lines plus 3 in `ext/`) and `analysis/methodologies/` (about 14.5k lines) are the operative specification for the analysis.

### Technical Debt Signals

- Header drift in `scripts/aggregate-analysis.ts:9` and `scripts/render-articles.ts:11`: both say `news/$YYYY/$MM/$DD/$SUB/article.md`; the code writes and reads `analysis/daily/<date>/<sub>/article.md` (`aggregate-analysis.ts:61-63`, `render-articles.ts:122-127`).
- Prompt drift: `.github/prompts/06-article-generation.md` lists a canonical order that differs from `AGGREGATION_ORDER` (for example media framing 5th in the prompt, 21st in code), says at line 81 that the aggregator aborts when a required artifact is missing while line 44 of the same file says missing artifacts are skipped silently (code skips every missing file except `executive-brief.md`) and says renders are "always all 14" languages while `render-articles.ts` defaults to `en,sv` and the registry's `coreLanguages` are `en, sv`.
- Stale counts: prompts require 23 artifacts while the 2026-12-04 store recorded "9 or 14" for the gate (`artifact-existence.ts`, outside this scan).
- Subfolder naming split: `committeeReports` (prompt 03 and downloader `--doc-type`) against `committee-reports` (`article-types.json`); `realtime-monitor` (registry, resolve-inputs) against `realtime-pulse` and `realtime-HHMM` (workflow text and folders on disk).
- Dead or near-dead code: `scripts/analysis-references.ts` (419 lines) has no importer, only comment mentions; `scripts/analysis-reader.ts` is imported only for three types by `scripts/types/article.ts:7` and its header forbids using the parsers for article prose.
- `scripts/download-parliamentary-data/pre-article-analysis/index.ts:196` writes `analysis/data/` raw MCP responses (`persistDownloadedData`) on every run, beside the per-run bundle.
- Removing a `schedule:` from a `news-*.md` source does nothing until the `news-*.lock.yml` is recompiled: the lock carries the cron (`news-propositions.lock.yml:70-72`). 13 of 14 sources and locks still declare a schedule (only `news-election-cycle` is commented out), so the newsroom pause is not recorded in the files (presumably the workflows are disabled in GitHub; not verifiable from the code).

## Handoff Summary

- **Intent-relevant finding**:
  1. **Collect needs no new MCP client.** `scripts/mcp-client/` already reaches `https://riksdag-regering-ai.onrender.com/mcp` directly outside gh-aw (`config/gateway-resolver.ts:33,141-145`), anonymously and without a session (`transport/session.ts:44-45`), with 30 s timeout (`MCP_CLIENT_TIMEOUT_MS`), 3 attempts with 2 s × 2^n backoff on network, abort and rate-limit errors (`transport/retry.ts`), and `mcp-query-cli.ts` calls any tool by name. The feasibility note that "the collect step needs a client for it" is not borne out by the code. The pre-warm (`.github/actions/news-prewarm/action.yml:117-140`, six `tools/list` posts 20 s apart) is the cold-start answer to reuse. SCB is a second Render server (`scripts/scb-client.ts:67`).
  2. **Data bundle shape** (`download-parliamentary-data/pre-article-analysis/index.ts`, `output-writer.ts`): `npx tsx scripts/download-parliamentary-data.ts --date <d> [--doc-type propositions|motions|committeeReports|votes|speeches|questions|interpellations] [--limit 20] [--auto-full-text-top-n N|--full-text-for-all]` writes `analysis/daily/<date>/<doc-type>/` (or `analysis/daily/<date>/` with no `--doc-type`) holding `data-download-manifest.md` (sections: Document Counts by Type, Data Quality Notes, MCP Query Diagnostics, MCP Coverage State, Full-Text Fetch Outcomes, Deferred Retrieval Queue), `documents/<dok_id>.json` (raw MCP record per document) and full-text sidecars; it also writes `analysis/data/mcp-responses/<server>/<tool>/<id>.json` and updates `data/mcp-retry-queue.json`. With zero documents on the date it falls back up to `MAX_LOOKBACK_BUSINESS_DAYS` business days. Other collectors write elsewhere: IMF `analysis/data/imf/<indicator>/<country>.json` (`--persist`), SCB `analysis/data/scb/`, Riksbank `analysis/data/riksbank/`, calendar `data/calendar/<from>_<to>.json`, votes `data/voteringar/<date>/<bet>.json` plus `analysis/daily/<date>/<docType>/voting-records/`; pre-warm writes `data/imf-context.json` and `data/runtime/{polling-context,calendar-status,lagradet-status,rss-watch}.json`. The bundle is not one directory today.
  3. **What publishes** (`render-lib/aggregator/aggregate.ts`): only `executive-brief.md` is required (`aggregate.ts:173-175`, which throws). Every other root `*.md` in the folder is emitted: first those in `AGGREGATION_ORDER` (`order.ts:51-114`, phases A to H, `documents/*.md` expanded after `significance-scoring.md`, alias groups emit one member), then every other `*.md` alphabetically (`aggregate.ts:281-290`), excluding `README.md` and `article*.md`. So "only files in the aggregation order publish" is not current behaviour; the gate would have to enforce it, or the aggregator change. The localized carriers `executive-brief_<lang>.md` are also spliced into `article.md` and stripped again at render (`render-lib/article-brief-lead.ts` header).
  4. **Quality gate today** is three separate mechanisms: (a) the agent-run bash gate in `.github/prompts/05-analysis-gate.md` (13 checks, including no stubs by `grep` for `AI_MUST_REPLACE`, `[REQUIRED]`, `TODO:`, `Lorem ipsum`, executive brief `## BLUF` + `## Decisions` and a publishable H1), mirrored in `scripts/agentic/` (outside the snapshot); (b) `validate-article.ts` on the aggregated `article.md` (placeholders `[REQUIRED:…]`, `AI_MUST_REPLACE`, `TBD:`, `<insert…>`, `FILL IN`; landmarks Reader Intelligence Guide, What Happened, BLUF, Article Sources; BLUF 80 to 1,200 chars with at least 1 evidence anchor; per-document `dok_id` hits; registry `extraArtifacts`; banned phrases from `political-style-guide.json`; citation density; stale provenance; Mermaid fences), exit 1 on any violation; (c) `check-analysis-language.ts` (fails a file when Swedish-marker density > 5 % and ≥ 5 markers; exempts `executive-brief_<lang>.md`, `pass1/`, the manifest; allows blockquotes and `Source title:`/`Källa:` lines).
  5. **Rendering and languages** (`render-articles.ts`): reads `analysis/daily/<date>/<sub>/article.md`, writes `news/<date>-<sub with / as ->-<lang>.html`, default languages `en,sv` (`--lang all` for 14). For a non-English page the body stays English; only the lead and SEO come from `executive-brief_<lang>.md` when present (`render-articles.ts:186-209`, `article.ts:537-590`). A whole-article Swedish translation (P4) has no carrier today: `article.<lang>.md` is a forbidden artifact (`validate-file-ownership.ts`, named in the header), so the renderer, the file-ownership validator and the Swedish page shape must change together.
  6. **How the old prompts split the work**: there are no roles. One Opus agent per run reads the base contract, does download, Pass 1 and Pass 2 over 23 always-on artifacts in four families (A core synthesis 9, B structural 2, C strategic 5, D electoral and domain 7) plus one `documents/<dok_id>-analysis.md` per document (`.github/prompts/04-analysis-pipeline.md`), runs the gate, aggregate and render, and opens one PR through safe outputs (`max: 1`). Families are the natural seams for the five specialists. Translation was a separate Sonnet workflow (`news-translate.md`) that writes only `executive-brief_<lang>.md`, picked by a worklist step with a `<!-- source-sha: … -->` drift marker.
- **Risks / follow-up**:
  - Removing the old schedules (P6) needs the `.lock.yml` files recompiled with gh-aw, or the crons edited in the locks; editing the `.md` sources alone changes nothing.
  - No contract tests exist for news workflows under `tests/workflows/` (only email and members), and no Anthropic SDK dependency exists yet.
  - The gate code (`scripts/agentic/`), the article validator rules (`scripts/validators/article/`) and the downloader core (`scripts/parliamentary-data/`) were only skimmed because they lie outside the snapshot; design that changes gate semantics needs a widened snapshot.
  - The aggregator, validators and renderer read and write the git working tree under `analysis/daily/` and `news/`; a run's PR will also pick up `analysis/data/` and `data/` side files unless the collect step stages selectively.
  - `analysis/methodologies/` (about 14.5k lines) and the 23-artifact template set are far larger than a $4 run can feed to five specialists; the design must choose what each specialist reads.
  - `scripts/analysis-reader.ts:14-21` records a standing rule from the old quality plan: "Analysis in md files should not ever be parsed. AI must read it all as context." An orchestrator that hands specialists' output to the Opus writer by excerpt or summary would go against it; whether the rule still holds is a question for the maintainer.
