# Code Quality Assessment: riksdagsmonitor

Evidence is from commit `7013442c` (2026-12-04), plus the Presentation Layer Findings and the TD-13 to TD-20 debt items from the focused scan at commit `418d9609` (2026-12-06, intent `design-overhaul`), the Dashboard Findings and the TD-21 to TD-30 debt items from the focused scan at commit `5e114186` (2026-12-08, intent `dashboard-value-review`), and the Newsroom Findings and the TD-31 to TD-38 debt items from the focused scan at commit `418f9b25` (2026-12-14, intent `specialist-agents`). The Article Review Findings and the TD-43 to TD-47 debt items are from the focused scan at commit `bf9cce72` (2026-12-16, intent `article-review`). No tests or builds were run, so the figures come from configuration and committed reports. Speculation is marked **(hypothesis)**.

## Summary Scorecard

| Dimension | Rating | Basis |
|---|---|---|
| Type safety | Good | `strict` in all tsconfigs, `no-explicit-any` set to error, 5 `any` occurrences in `src` plus `scripts` |
| Test presence | Good | 249 Vitest files (about 3,810 cases), 22 Cypress specs; tests mirror `scripts/` subfolders. *(2026-12-08)* 36 Cypress specs at `5e114186` |
| Coverage gate | Fair | Threshold 80/80/70/70 enforced, but 159 exclusions narrow the denominator; the last report shows 87.94% lines. *(2026-12-08)* `src/browser/dashboards/**` is excluded, including the tested gate files |
| Linting and static analysis | Good | ESLint in CI (blocking), CodeQL, Knip, SonarCloud config, HTMLHint, Scorecard |
| CI/CD and supply chain | Good | Harden-runner everywhere, SHA-pinned actions, Dependabot, dependency review, SBOM and SLSA, OIDC deploy |
| Error handling | Good (scripts), fair (browser) | Retry, backoff, retry queue, typed error envelopes. Some best-effort `catch {}` blocks (documented). Browser uses error boundaries and fallback UI. *(2026-12-08)* The framework has explicit loading, no-data and failure states; three older modules fall back to invented data instead |
| Naming clarity | Good | Descriptive module and file names; consistent `@module` headers |
| Function and file size | Fair to poor | 5 browser dashboards over 1,000 lines; `styles.css` at 14,262 lines; several 500 to 900-line script modules |
| CSS architecture *(2026-12-06)* | Poor | Two design systems in one cascade; the newer one is imported first and loses ties (see Presentation Layer Findings) |
| Duplication | Poor | Duplicated `js/` and `public/js/`, legacy IIFE dashboards duplicating TS dashboards, two CIA data trees, at least eight card systems. *(2026-12-06)* The 14 HTML copies per page family were removed on 2026-12-04. *(2026-12-08)* Party colours, translation tables and CSV fetching repeated per dashboard module; several CIA exports copied into two or three folders |
| Data integrity in dashboards *(2026-12-08)* | Poor | Random values shown as data in Risk indicators; mock fallbacks in Coalitions and Unusual activity; "Last updated" set to today's date (see Dashboard Findings) |
| Dead code | Fair | Knip in CI, but at least 9 orphan or legacy scripts remain (see `component-inventory.md`, Legacy and Orphan Scripts). *(2026-12-14)* Also `scripts/analysis-references.ts` (no importer) and the parsers of `scripts/analysis-reader.ts` (only three types are imported) |
| Repository hygiene | Poor | 27,591 tracked files, most generated; about 84 MB of `political-intelligence*.html`, a 13.5 MB `sitemap.xml`, committed coverage and TypeDoc output |
| Documentation volume | Very high | 35 root Markdown files (about 44k lines) plus agents, skills, prompts, and methodologies |
| Documentation accuracy | Fair to poor | Version drift, dangling references, overdue reviews (details below) |

## Testing

- **Unit**: Vitest 5 with happy-dom, the `forks` pool, and `maxWorkers: 1` (chosen for heap stability, per the config comment). `mockReset`, `restoreMocks`, and `clearMocks` are on. The setup file is `tests/setup.ts`.
- **Contract tests** are a strong point: `tests/pir-status-contract/`, `cia-dashboard-entry-contract`, `vite-config-page-sets.test.ts`, `article-types.test.ts` (registry parity), `theme-init-ssot.test.ts`, and the gate-check tests. *(2026-12-08)* Also `cia-csv-contracts.test.ts` (29 column contracts), `dashboard-access-policy.test.ts` (hub table against `DASHBOARD_ACCESS`), `dashboard-gate-page.test.ts` (gate markup on every subscriber page).
- **E2E**: Cypress against `vite preview` (port 4173). Specs cover homepage, accessibility, every dashboard per chart, CSV contracts, news, sitemap, and multi-language sanity. `retries: 0` (fail fast).
- **Coverage**: v8, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70. The committed report (`docs/coverage/`, v1.0.102) shows statements 86.88%, branches 77.4%, functions 91.3%, and lines 87.94%. **Caveat**: 159 exclude entries remove browser-only and CLI glue from the denominator, with the rationale that Cypress or the workflows exercise them. Large browser dashboards are therefore mostly outside the unit coverage figure. *(2026-12-16)* `scripts/newsroom/` is counted; `scripts/render-lib/**` is not.
- **Gaps**: no tests for the 4 Python scripts or for the shell deploy scripts (`deploy-s3.sh` has 357 lines). No IaC means no infrastructure tests are possible.

### Tests that cover the newsroom *(2026-12-14)*

| Area | Tests (file names only; not run) |
|---|---|
| MCP client | `tests/mcp-client/` (15), `tests/mcp-client-*.test.ts` (4) |
| Downloader | `tests/auto-full-text-top-n.test.ts` (args), `tests/parliamentary-data/` |
| Fetch CLIs | `tests/scb-fetch.test.ts`, `riksbank-fetch.test.ts`, `imf-fetch-cli.test.ts`, `tests/imf-fetch/` (6), `fetch-voting-records.test.ts`, `tests/fetch-calendar/` (9), `calendar-fetch.test.ts` |
| Aggregator and renderer | `tests/render-lib*.test.ts`, `article-pipeline.test.ts`, `render-lib-leaf-modules.test.ts`, `render-lib-architecture.test.ts` |
| Validators | `tests/validate-article.test.ts`, `tests/validators/article/rules.test.ts`, `validators-article-rules.test.ts`, `tests/validators/news-translations/` (7), `check-analysis-language.test.ts` |
| Gate | `tests/agentic/` (24) |
| Indexes | `tests/generate-news-indexes/` (9) |
| Workflows and actions | `news-prewarm-context-scripts.test.ts`, `news-resolve-inputs*.test.ts`, `news-translate-*.test.ts`, `news-workflow-pass2-budget-contract.test.ts`, `news-workflows-imf-secret.test.ts`, `gh-aw-pat-pr-fallback.test.ts`, `network-diagnostics.test.ts`, `agentic-workflow-*.test.ts` |
| Registry | `article-types.test.ts`, `render-lib-article-types.test.ts` |

Not covered: the `aggregate-analysis.ts` and `render-articles.ts` CLIs, `mcp-query-cli.ts`, the download orchestrator `pre-article-analysis/`, `analysis-reader.ts` parsers, `analysis-references.ts`. `tests/workflows/` (the workflow contract-test folder named in `team.md`) holds email and members workflows only.

### Tests that cover the newsroom pipeline and article output *(2026-12-15, updated 2026-12-16)*

| Area | Tests (read or listed; not run) |
|---|---|
| Newsroom Pipeline | `tests/newsroom/` (89 files with fixtures), counted in coverage |
| Workflow | `tests/workflows/newsroom.test.ts` (exact steps, environment, hosts, permissions, artifact names and retention), `newsroom-ci.test.ts` |
| Deploy | `tests/workflows/deploy-netlify.test.ts` (pins, permissions, exact secrets, hosts and checked-out files, step order), `tests/article-feed/probe-headers.test.ts` |
| Article feed | `tests/article-feed/` |
| Article text and pages | `tests/render-lib/` (`article-pages`, `article-translation`, `newsroom-date-rules`, `coverage-report-date`, and `archive-pages`, which compares older pages with stored copies) |
| RSS and page sets | `tests/generate-rss.test.ts`, `rss-leaf-modules.test.ts`, `vite-config-page-sets.test.ts` |

No test was found by file name for `extract-news-metadata.ts` or `minify-dist.ts`. Both are also excluded from coverage.

How the newsroom is tested *(2026-12-16)*:

- **Fakes instead of mocks.** `tests/newsroom/analyse/fake-claude.ts` has a fake of the gateway and one of the client, `publish/fake-github.ts` a fake of `gh`. The push tests use a real git repository in a temporary folder. No test calls Claude or GitHub.
- **Limits are tested as a contract.** `analyse/limits.contract.test.ts` builds the largest input each kind of call can get and checks that it fits its cap. `claude/prices.contract.test.ts` checks the exact worst case of an article against the $4.00.
- **Structure is tested too.** `analyse/imports.test.ts` and `publish/imports.test.ts` fix which modules may import which, and how many modules `analyse/` has.

### Tests that cover the dashboards *(2026-12-08)*

| Area | Unit (Vitest) | End to end (Cypress) |
|---|---|---|
| Framework | `tests/dashboard-framework/` (11 test files plus `helpers.ts`: render, model, periods, patterns, chart globals, chart table, secondary charts, load, mount, lazy view, styles) | `dashboard-framework.cy.js` |
| Views and summaries | `tests/dashboard-views/` (6), `tests/dashboard-summaries/summaries.test.ts`, `build-script.test.ts` | `dashboard-page.cy.js` |
| Gate and access | `tests/public-pages/dashboard-gate.test.ts`, `dashboard-gate-wiring.test.ts`, `dashboard-gate-texts.test.ts`, `dashboard-access-policy.test.ts`, `dashboard-gate-page.test.ts`, `tests/members/gate.test.ts`, `tests/public-pages/members-access.test.ts`, `dashboard-styles.test.ts` | `members.cy.js` (members' gate) |
| Pages and hub | `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-direction-a.test.ts`, `dashboard-hub-direction-a.test.ts` | `dashboards-direction-a.cy.js`, `all-dashboards.cy.js`, `dashboards-no-scroll.cy.js` |
| Older modules | `tests/party-dashboard.test.js`, `risk-dashboard.test.js`, `coalition-dashboard.test.js`, `committees-dashboard.test.js` | `dashboards-per-chart/` (11 specs plus `csv-contracts.cy.js`) |

Not covered by any test found: whether a shown figure is real (no test fails on `Math.random()` output), data dates, and the six older modules without a unit test (ministry, politician, election cycle, pre-election, seasonal, anomaly).

## Linting, Formatting, Static Analysis

- ESLint flat config (`eslint.config.js`) runs as a blocking step in `quality-checks.yml` and as part of `prepublishOnly`. It ignores `cypress/**`, so the Cypress specs are not linted.
- No Prettier or other formatter config was found. Formatting is not enforced by tooling (org default: defer to project config; none exists).
- `tsc` type-checks for browser and scripts run in `javascript-testing.yml`. `tsconfig.scripts.json` excludes the legacy IIFE dashboards and a non-existent `scripts/validate-articles-playwright.ts`.
- Knip (`knip.yml`) runs on push and PR, but its entry globs include the legacy dashboards, which keeps them "used".
- Suppressions are few: 3 `eslint-disable`; no `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck` found.

## CI/CD Assessment

- 25 standard workflows, 14 agentic sources, and 14 compiled lock files (53 workflow files). README and AGENTS state "50 (22 + 14 + 14)", which is stale.
- Strengths: least-privilege `permissions`, harden-runner egress allow-lists (`deploy-s3.yml` uses `egress-policy: block`), OIDC to AWS (no static keys), CodeQL, ZAP DAST, Lighthouse, Scorecard, release attestations.
- Concern: `deploy-s3.yml` is manual `workflow_dispatch` only (the push trigger was removed 2026-05-17), and `release.yml` is also manual. Production freshness depends on someone dispatching a deploy. This contrasts with the org default "deploy on merge to staging" (`aidlc/spaces/default/memory/org.md` Deployment). No staging environment is evident. *(2026-12-16)* No longer the case: `deploy-netlify.yml` publishes every merge to `main` by itself.
- Build cost: the deploy timeout is 90 minutes ("full prebuild plus Vite plus minify ... routinely runs >15 minutes as the article corpus grows").

## Security Observations (code level)

| Finding | Location | Severity (assessment) |
|---|---|---|
| `innerHTML` with interpolated CSV-derived values (no escaping helper exists in `src/`) | `src/browser/dashboards/risk-dashboard.ts:897` and `:918`; 39 `innerHTML` uses across `src/browser`. *(2026-12-08)* 32 uses across 11 dashboard modules at `5e114186`; `risk-dashboard.ts:916` writes real member names next to random scores | Low to moderate: the data is first-party or upstream CIA, but the runtime fallback fetches from GitHub raw |
| Runtime fallback to `raw.githubusercontent.com` | `src/browser/shared/data-loader.ts` `createDataSource`, `src/browser/cia/sources.ts` | Low: widens the CSP and trust boundary to GitHub |
| No SRI on first-party assets (deliberate) | `vite.config.js` | Accepted risk, documented; contradicts the README claim |
| Unpinned MCP package | `.github/copilot-mcp.json` `@playwright/mcp@latest` | Low to moderate (supply chain, dev and agent environment only) |
| Secrets handling | MCP tokens read from env or the gh-aw config file; no hard-coded secrets found in `src`, `scripts`, or `js` by pattern scan | Good |
| AI-authored content published without a human editor (doc claim) | `.github/workflows/news-*.md` | Reputational and integrity risk, mitigated by the analysis gate, sanitised rendering, and translation validators. *(2026-12-16)* The new newsroom publishes only what the maintainer merges |
| HTML sanitisation of rendered Markdown | `scripts/render-lib/markdown/sanitize-schema.ts` with `rehype-sanitize` | Good |
| *(2026-12-08)* Subscriber dashboards gated only in the browser | `src/browser/dashboards/gate.ts`; the CSVs are public under `/cia-data/` | Accepted by design (product gate, open data); members' files are enforced on the server (`/api/members-file` allow-list) |
| *(2026-12-08)* Invented scores attached to named people | `src/browser/dashboards/risk-dashboard.ts:906-916` random "ethics" top 10 with real names | Moderate (integrity and reputational, possibly defamatory for a political site); not a code-execution risk |
| *(2026-12-16)* Newsroom keys and outside text | The Claude key is in one step of one job and the GitHub token in one step of another; the push step loads no code that handles article text. Collected text is wrapped in a marked data block (`analyse/data-block.ts`), and secrets are removed before anything is logged (`run-log/redact.ts`) | Good. Findings written by a reviewer would be a new kind of model text in the pull request; `markdownCell` (`analyse/summary.ts:18-23`) already makes such text harmless |

## Technical Debt Register

| ID | Debt | Evidence | Suggested direction |
|---|---|---|---|
| TD-01 | Generated content committed to the source repo | `news/` (6,142), `analysis/daily/` (13,724), `docs/api|coverage|test-results` (about 5.5k), `political-intelligence*.html` (about 84 MB), `sitemap.xml` (13.5 MB); ignore lines commented out in `.gitignore` | Separate content storage, or build-time generation only |
| TD-02 | Per-language full HTML copies | `index_*.html`, `dashboards/*_<lang>.html`, `dashboard/index_*.html`, `politician-dashboard_*.html`; chrome fix-up scripts in prebuild | **Resolved for interface pages on 2026-12-04** (one page per URL, i18next). Content pages stay EN/SV; the chrome fix-up scripts remain in prebuild for older HTML |
| TD-03 | Legacy and orphan scripts | 2 IIFE dashboards in `scripts/`, `scripts/back-to-top.ts`, 3 orphan `.py`, `translate-propositions.cjs`, `add-language-switchers.sh`, `data/cia*`, `scripts/prompts/v2/` | Confirm with the owner and delete |
| TD-04 | Vendored chart libraries lag npm | Vendored Chart.js 4.4.1 in `js/lib/` vs npm 4.6.1 | Copy from `node_modules` at build time, as is already done for Mermaid |
| TD-05 | Monolithic files | `styles.css` 14,262 lines; dashboards over 1,000 lines | Split by component; for the stylesheet see TD-13 |
| TD-06 | Registry not wired | `analysis/article-types.json` description: wiring into the aggregator, renderer, index generator, and validator is "planned follow-up work"; tables are "manually mirrored" | Complete the wiring |
| TD-07 | Inconsistent generated folder names | `committeeReports/` and `committee-reports/` under `analysis/daily/` | Normalise in the downloader and aggregator |
| TD-08 | Dual TypeScript toolchains | `typescript` (6.0.3 alias) and `typescript-7` | Finish the migration |
| TD-09 | Cache TTL mismatch | `DEFAULT_CACHE_TTL` 7 days vs README "1-hour cache"; committees dashboard 24 hours | Decide and document one policy |
| TD-10 | npm script inconsistency | `generate-news-indexes` runs `node scripts/generate-news-indexes.ts`, while prebuild uses `tsx scripts/generate-news-indexes/index.ts` | Align |
| TD-11 | Placeholder npm scripts | `docs:diagrams`, `test:e2ereportmerge`, `test:e2ereporthtmlall` only echo "placeholder" | Implement or remove |
| TD-12 | No IaC | AWS resources referenced by name only | Add CDK or CloudFormation |
| TD-13 *(2026-12-06)* | Direction A imported before the legacy sheet | `styles.css:7-23` imports `styles/foundation/` first; 14,262 legacy lines follow and win ties | Retire the replaced legacy rules, or load the foundation last (for example in a cascade layer order that puts it on top) |
| TD-14 *(2026-12-06)* | `rm-article-body` on every page body | `scripts/render-lib/chrome/header.ts:122`, `index.html`, dashboard pages; article-only rules (`styles.css:11039-11080` section counter, accent colours) reach non-article pages | Give non-article pages their own body class, or scope article rules to `.news-article` |
| TD-15 *(2026-12-06)* | OS dark preference styles the light theme | 44 `@media (prefers-color-scheme: dark)` blocks in `styles.css` | Key every dark rule on `html[data-theme="dark"]` only, or delete the legacy ones |
| TD-16 *(2026-12-06)* | No single content width | 1,200 px (`--rm-page-width`), 1,500 px (`--rm-container-wide`), 1,720 px (news list), 68ch, 72ch, 92ch; `.rm-page` nested in `main.rm-article-main` | One width token and one reading measure |
| TD-17 *(2026-12-06)* | No single card grid | `.card`/`.cards`, `.dashboard-tile`, `.metric-card`, `.chart-card`, `.article-card`, `.pi-card`, `.rm-reader-guide-card`, `.rm-source-card`, `.rm-dashboard-tiles`, `.rm-members-links`, `.rm-lesson-list` | One card component on tokens |
| TD-18 *(2026-12-06)* | 560 news pages without the frame | Feb to early Apr 2026 articles with `<header role="banner">`, `language-switcher`, `site-footer`, no `data-rm-frame` | Re-render or migrate them before removing the legacy rules they use |
| TD-19 *(2026-12-06)* | Chart colours outside the tokens | `src/browser/shared/theme.ts` green and neon palettes used by `dashboard-framework/chart.ts` | Read colours from the Direction A tokens |
| TD-20 *(2026-12-06)* | Stale presentation metadata | `theme-color #0a0e27` (`render-lib/chrome/head.ts:223`, `index.html`); "system-ui only" comments in `styles.css` and `index.html`; no font preloads on the homepage and dashboard pages; `homepage.cy.js` test titled "should use system-ui font stack" | Update with the overhaul |
| TD-21 *(2026-12-08)* | Invented values shown as data | `risk-dashboard.ts:236` (per-rule scores), `:673` (90-day series), `:787` (crisis resilience, while the real CSV goes unused), `:851` (trend), `:906` (random "ethics" top 10); `coalition-dashboard.ts` mock fallbacks; `anomaly-detection.ts:281-389` synthetic fallback | Delete; show the no-data or failure state instead, and add a test that fails on non-deterministic output |
| TD-22 *(2026-12-08)* | "Last updated" is today's date | `party-dashboard.ts:1201` (`new Date()`, with an inline style) | Show the data's own latest date |
| TD-23 *(2026-12-08)* | No data date anywhere in the framework or summaries | `dashboard-framework/types.ts` has no field; `build-dashboard-summaries` writes none | Carry each source's latest date into the summaries and a `ViewResult` field |
| TD-24 *(2026-12-08)* | Stale and thin upstream exports | ballot export ends 2025-02-26; ministry effectiveness one ministry; pre-election quarterly 3 rows; behaviour 26 members | Upstream refresh, switch to fuller exports already present, or state the coverage in the finding |
| TD-25 *(2026-12-08)* | Repeated per-module code | each older module defines its own `PARTY_COLORS`, 14-language label tables and CSV fetch; `politician-dashboard.ts` has its own CSV parser | One party-colour source (tokens), i18next texts, the shared loader |
| TD-26 *(2026-12-08)* | Two rendering styles on one page | framework section plus "More charts" with old-style titles ("Effectiveness Trends (1990-2026)") and canvases pinned by per-chart Cypress specs | Move the useful charts into views, retire the rest with their specs |
| TD-27 *(2026-12-08)* | Gate code outside coverage | `vitest.config.js` excludes `src/browser/dashboards/**`, which now includes the tested `gate.ts` and `access-policy.ts` | Narrow the exclusion to the older chart modules (also part of the Q5 coverage direction) |
| TD-28 *(2026-12-08)* | Stale data manifest and page metadata | `cia-data/data-manifest.json` 2026-02-18, 69 files; dashboard `<meta name="description">` and `og:` texts with "50+ years of CIA platform data"; politician page "Work In Progress - Demo Data" banner | Regenerate or delete the manifest; rewrite the meta texts; remove the banner when the page uses real data only |
| TD-29 *(2026-12-08)* | Duplicate copies of exports | coalition alignment in `coalition/`, `distribution/`, `party/`; ministry and risk files in two folders | One path per export, declared in `csv-contracts.ts` |
| TD-30 *(2026-12-08)* | Missing CSV contracts for framework sources | the 5 summaries and several framework view sources are not in `csv-contracts.ts` | Add contracts so a renamed column fails a test |
| TD-31 *(2026-12-14)* | Aggregator publishes every root Markdown file | `render-lib/aggregator/aggregate.ts:281-290` appends every root `*.md` not in `AGGREGATION_ORDER`; only `executive-brief.md` is required | Restrict publishing to the order list, or make the gate reject unknown root files. *(2026-12-15)* **Resolved** for articles from 2026-12-15 on; older ones keep the old rule on purpose |
| TD-32 *(2026-12-14)* | Header and prompt drift in the article pipeline | `aggregate-analysis.ts:9` and `render-articles.ts:11` say `news/$YYYY/$MM/$DD/$SUB/article.md`; `06-article-generation.md` order differs from `order.ts`, says "always all 14" while the CLI default is `en,sv`, and both aborts (line 81) and skips (line 44) missing artifacts | Correct the headers; generate the prompt's order table from `order.ts` |
| TD-33 *(2026-12-14)* | Gate exists twice | inline bash in `05-analysis-gate.md` (13 checks) and `scripts/agentic/` (TypeScript mirror, skimmed); the prompt says "No dedicated validator script exists yet" | One gate implementation, called as a CLI |
| TD-34 *(2026-12-14)* | No whole-article translation carrier | `article.<lang>.md` forbidden by `validate-file-ownership.ts`; non-English pages keep the English body (`render-articles.ts:186-209`) | Decide the Swedish article file and change renderer and validator together. *(2026-12-15)* **Resolved**: `article.sv.md` is allowed and rendered for articles from 2026-12-15 on |
| TD-35 *(2026-12-14)* | Pause not recorded in code | 13 of 14 `news-*.md` and `.lock.yml` keep a `schedule:` | Remove schedules in the source and recompile the locks. *(2026-12-15)* **Resolved**: no file declares a schedule |
| TD-36 *(2026-12-14)* | Collect outputs in three trees | `analysis/daily/`, `analysis/data/mcp-responses/` and `analysis/data/{imf,scb,riksbank}/`, `data/` (`voteringar/`, `calendar/`, `runtime/`, `mcp-retry-queue.json`) | One run bundle directory, or an explicit commit list |
| TD-37 *(2026-12-14)* | Dead analysis readers | `scripts/analysis-references.ts` (419 lines, no importer); `scripts/analysis-reader.ts` (81-line shim) with `scripts/analysis-reader/` (922 lines in all; only three types are used, by `scripts/types/article.ts`) | Move the types; delete the rest after confirming |
| TD-38 *(2026-12-14)* | Stale artifact counts and folder names | Analysis Gate notes "9 or 14" while prompts require 23; `committeeReports` vs `committee-reports`, `realtime-monitor` vs `realtime-pulse` vs `realtime-HHMM` | One count and one subfolder name per type, taken from the registry |
| TD-39 *(2026-12-15)* | Empty `url` and mixed `keywords` in the article list | `extract-news-metadata.ts:126` reads `mainEntityOfPage['@id']`, `jsonld.ts:197` writes a string; 571 of 1,035 entries have no `url` and 476 have `keywords` as a string **[origin/main]** | Read both forms; write one type |
| TD-40 *(2026-12-15)* | Build time shown as change time | `render-lib/article.ts:602` (`dateModified`), `generated_at` in `article.md` | Take the date from the content or its history |
| TD-41 *(2026-12-15)* | Site address is the unused domain | `BASE_URL` `https://riksdagsmonitor.com` in `render-lib/constants.ts` and `rss/render/feed.ts`; the site is served from `riksdagsmonitor.netlify.app` | One setting for the address |
| TD-42 *(2026-12-15)* | `netlify.toml` may not reach the deploy | The deploy job's sparse checkout left it out, and `dist/` has no `_headers` or `_redirects` | *(2026-12-16)* **Resolved**: the deploy checks it out (`deploy-netlify.yml:409-421`) and probes the headers on the draft (`:489`) |
| TD-43 *(2026-12-16)* | The worst case of an article has its own list of calls | `claude/prices.ts:95-99` names the kinds beside `CALL_KIND_LIMITS`; a kind left out makes the check before each article too low | Add every new kind there, and let `prices.contract.test.ts` fail if one is missing |
| TD-44 *(2026-12-16)* | Fakes guess what they do not know | `tests/newsroom/analyse/fake-claude.ts:87-90,138-141` takes any other Opus call for the writer and any other kind for a translation | Let an unknown kind fail the test |
| TD-45 *(2026-12-16)* | The pull request text drops whole old sections | `publish/pull-request-text.ts:210-230` leaves out the oldest runs first to stay under 60,000 characters | Keep anything the maintainer must act on outside the sections that can be dropped |
| TD-46 *(2026-12-16)* | A failed analysis cannot be repeated alone | `run-log/run-log.ts:234` refuses a second attempt of the analyse job, so that cost is not hidden | Accept, or make later steps separate jobs with their own record |
| TD-47 *(2026-12-16)* | Project rules and comments behind the deploy | `team.md` describes an approval before production that `deploy-netlify.yml:13-14` no longer has; `:33,453` say that the Netlify token lasts 90 days | Update at the next rules review |

## Article Review Findings *(2026-12-16)*

From the focused scan at `bf9cce72`. Evidence lines are in `aidlc/spaces/default/intents/261216-article-review/inception/reverse-engineering/developer-scan.md`.

- **No step judges the content.** The gate checks form, references and length; the translation check compares figures and quotations. Nothing asks whether the cited document supports a claim, or whether a sentence takes sides.
- **The pattern for a new AI role is clear and tested**: a guide file, a request builder, a strict reader of the answer, a limit, a fake. Cost per role is recorded without extra code.
- **The sources have a limit.** A document is kept as a summary and an excerpt, and votes as a digest of at most 3,000 characters, so a check can end in "cannot be verified from what was collected". That is not the same as "wrong".
- **The pull request is the weak part.** It cannot be a draft, it holds several articles and several runs, and its text can lose the oldest sections (TD-45).
- **Many tests pin exact numbers** (kinds of calls, price per article, number of modules, number of calls). They will fail on purpose when reviewers are added, and should be changed knowingly.

## Article Publishing Findings *(2026-12-15)*

From the focused scan at `3febb0f3`. Evidence lines are in `aidlc/spaces/default/intents/261215-article-feed/inception/reverse-engineering/developer-scan.md`.

- **The path from run to pull request is strict and well tested.** File names, paths, the rebuilt text and the pages are all checked, and a failing article is left out without stopping the others.
- ~~**The evidence is thrown away.** Findings, sources, excerpts and the covered period are structured and checked during the run, then expire with the workflow artifacts after 90 days.~~ *(2026-12-16)* They are now published as `evidence.json` (#16).
- **Changes cannot be traced from the output.** There is no version, correction or withdrawal state, and both "modified" times change with every build. *(2026-12-16)* The article feed now has all three; the pages and RSS still do not.
- **Lists are made from HTML.** RSS and `data/news-articles.json` read the finished pages, so they carry shortened titles and lose what the source folders know.

## Newsroom Findings *(2026-12-14)*

From the focused scan at `418f9b25`. Evidence lines are in the scan handoff (`aidlc/spaces/default/intents/261214-specialist-agents/inception/reverse-engineering/developer-scan.md`).

- **Deterministic parts are solid and tested.** The MCP client, download CLI, fetch CLIs, aggregator library, renderer library and validators are typed, modular (shim-to-folder) and covered by unit tests; error handling at the network boundary has timeouts, classified retries and a retry queue.
- **Orchestration lives in prompts.** Step order, budgets, the gate's execution, retries and the PR call are instructions to one agent (about 2.4k prompt lines plus about 14.5k methodology lines), not code. Nothing tests that order, and the gate exists both as prompt bash and as a TypeScript mirror.
- **Publishing rules are split.** What reaches the article depends on three places: the gate (prompt), the aggregator (publishes every root file) and `validate-article.ts`. Stubs are caught only by the gate's `grep` and the validator's placeholder rule.
- **Translation covers the brief only.** Thirteen `executive-brief_<lang>.md` files per article, picked by a commit-SHA drift marker; the article body is never translated.
- **Recovery is good.** A failed safe-output PR is recovered from a git bundle by a host-side workflow, and the job fails visibly when no PR is created.
- **Cost controls are per run, not per month.** `max-ai-credits: 1500` and `max-turns` cap one run; nothing in the code tracks spend across runs.

## Dashboard Findings *(2026-12-08)*

Scope: the 14 dashboard pages, the hub, the gates, the framework and views, the older chart modules, the summaries builder and `cia-data/`, as listed in `reverse-engineering-timestamp.md`. The findings bear on whether each dashboard can show what the US-0106 boards draw.

| # | Finding | Evidence | Effect on the intent |
|---|---|---|---|
| D1 | Framework is solid and shared | `dashboard-framework/` (1,347 lines, 12 test files): fixed order, states, period control, values table, CSV download | Board parts can be added once (summary box, data date, drill-down) and reach all 14 dashboards |
| D2 | Contract lacks the drawn parts | No `summary`, `dataDate`, `citation`, `drillDown`, `related` in `ViewResult` | A contract extension is the first construction step; it changes the published `./dashboards/*` surface |
| D3 | Free dashboards stop at early 2025 | ballot export latest `vote_date` 2025-02-26; `summaries/attendance.csv` 2024/25 `party_votes=1` | "This session" findings are about 2024/25 with one ballot; the data date must say so, or the boards' "this session" wording changes |
| D4 | Invented data in three subscriber dashboards | TD-21 | Must go before subscribers pay for these dashboards |
| D5 | Ministers dashboard reads one ministry | `distribution_ministry_effectiveness.csv` (12 rows, Kulturdepartementet) | Switch the main view to `distribution_ministry_productivity_matrix.csv` (11 ministries by year) |
| D6 | Members lookup finds 26 people | `view_politician_behavioral_trends_sample.csv` (26 members) | The Attendance lookup and any per-member figure must use the risk summary (410 members) |
| D7 | Several drawn figures have no source | questions answered on time, interpellations answered, latest bills and motions per ministry or member, speeches, constituency, photo | Drop or replace per figure with the maintainer's approval (brief's "data support" risk) |
| D8 | Profiles have building blocks but no code | person id across member CSVs; members' voting history per person; page-generator and Vite page-set patterns | Profiles are new pages; one-page-per-person vs `?id=` is an open design choice (about 349 members plus ministers) |
| D9 | Gate already does the partly-free split | dashboard gate (browser) and members' gate (server) exist side by side | A profile can show basics to everyone, CSV figures behind the dashboard gate and the voting record behind the members' gate |
| D10 | Older modules carry the debt | 5 files over 1,000 lines, 32 `innerHTML`, own colours, texts and fetch (TD-25) | Moving charts into views is cheaper than restyling them in place |
| D11 | Text volume | `dashboards` namespace about 44 KB of English JSON; every new label needs 14 locales and passes `check-interface-text` | New board texts are a large share of the work; native-speaker records are maintainer-only |
| D12 | Orphan copies may confuse | `scripts/coalition-dashboard.ts`, `scripts/committees-dashboard.ts` (not run) | Do not edit these by mistake; candidates for deletion (TD-03) |

## Presentation Layer Findings *(2026-12-06)*

Scope: `styles.css`, `styles/foundation/`, the frame builders, the interface pages and the content and billing pages listed in `reverse-engineering-timestamp.md`. The findings explain why the pages do not yet match Direction A outside the header.

| # | Finding | Evidence | Effect on Direction A pages |
|---|---|---|---|
| P1 | Cascade order | `styles.css:7-12` imports tokens, base, layout, frame, pages, dashboard; legacy rules follow from line 25 | Equal-specificity legacy rules win; `frame.css` alone outranks them with `:root` prefixes (its header says so) |
| P2 | Body font and ground | `styles.css:405` `body { font-family: var(--font-main); background-color: var(--bg-color); line-height: 1.75; padding: var(--spacing-md) var(--page-gutter) }` with `--bg-color: #f8f9fa` (light) and `#001417` (dark, `:8157`); no foundation rule for `html`/`body` | Text outside the frame and `.rm-home` headings is system-ui, not Public Sans; the main area is grey or teal while the header is `#ffffff`/`#12161c` (not seamless) |
| P3 | Headings | `styles.css:495-540` `h1`-`h6` use `--font-accent` (system-ui), `--header-color` (green), `max-width: 40ch`, `h2` bottom border; OS dark adds Orbitron, uppercase and neon shadow | Only headings inside `.rm-home`, `.rm-step`, the frame and the dashboard section get Source Serif 4 |
| P4 | Section numbers | `styles.css:11039-11065`: `.rm-article-body { counter-reset }`, `.rm-article-body h2::before { content: counter(rm-article-section, decimal-leading-zero) }`; `--rm-article-accent` only defined on `.news-article` | "01", "02" pills before `h2`s on the homepage, Learn, privacy, billing, members and dashboard pages; `h2`/`h3` colour is an invalid `color-mix()` there |
| P5 | List markers | `styles.css:1597-1631` `ul li` padding, `max-width: 70ch`, `::before "▸"` (`"▶"` under OS dark) | Markers on the homepage seat list and search links, privacy lists and contents, members links, dashboard tiles; only frame lists reset them (`frame.css:121`) |
| P6 | Section panels | `styles.css:1633-1667` `section` padding, `rgba(255,255,255,.5)` background, radius, top border on non-first sections, hover background | Rounded panels and hover changes around homepage, dashboard, lesson and privacy sections |
| P7 | Background images and effects | `styles.css:427-456` under OS dark: fixed scan lines (`body::after`) and hex-pattern SVG (`body::before`); `:8304` the same for `data-theme="dark"`; `:1974` `main` flicker animation; hero banner image under the header (`render-lib/chrome/header.ts`) on news, dashboards, sitemap, political intelligence | Patterned, not seamless, backgrounds; banner on some page types and not others |
| P8 | Widths | `--rm-page-width: 1200px`; `body.rm-article-body .rm-article-main { max-width: var(--rm-container-wide) }` = `min(1500px, …)` (`:12273`); `.news-page .rm-article-main` `min(1720px, …)` (`:11876`); `--rm-container-reading` 92ch then 72ch | Different page widths per page type; double side padding where `.rm-page` sits in `main.rm-article-main` |
| P9 | Cards | Eight or more card classes (TD-17); legacy `.card` has 414 CSS lines and is used by no scanned page | No shared card grid |
| P10 | Frame content | `buildFrameHeader` has no tagline; `buildFrameFooter` has no language row; the `frame` namespace has 19 strings and no tagline key | Tagline and 14-language row need new frame markup and texts in 14 locales |
| P11 | Dark Subscribe | `frame.css` `.rm-frame-account` uses `--rm-color-accent`/`--rm-color-on-accent` (dark `#8fb0ff` on `#12161c`, hover `#b5caff`) | The dark-mode colour the intent asks for is a token or frame rule change |
| P12 | Fonts by script | `tokens.css` declares latin and latin-ext subsets only | Arabic, Hebrew and CJK pages render headings in Georgia/serif and text in system-ui |

### Tests that guard the presentation layer

- Unit (Vitest): `tests/design-foundation/` (`tokens`, `contrast`, `header`, `footer`, `frame-init`, `frame-locales`, `current-section`, `languages`, `theme-init`, `theme-switch`, `session-state`, `normalize-frame`, `interface-text-checks`, `interface-text-records`, `check-interface-text-cli`), `tests/public-pages/` (`homepage-render`, `home-search`, `learn-content`, `learn-render`, `open-data`, `privacy`, `article-language`), `tests/dashboard-framework/styles.test.ts`, `tests/billing/`, `tests/members/`, `tests/sign-in/sign-in.test.ts`, `tests/home/save-search.test.ts`, `tests/i18n-static-pages.test.ts`, `tests/browser-i18n.test.ts`, `tests/i18n-fallback-all-languages.test.ts`, `tests/no-external-cdn.test.ts`, `tests/theme-init-ssot.test.ts`, `tests/chrome-harmonisation.test.js`, `tests/chrome-decomposition.test.ts`, `tests/static-pages-seo.test.ts`, `tests/vite-config-page-sets.test.ts`, `tests/dashboard-pages.test.js`.
- End to end (Cypress): `frame.cy.js` (frame items, skip link, 44 px targets at 360 px, axe in light and dark, Source Serif 4 and Public Sans in the frame only, theme persistence, Arabic RTL, label wrapping in each language), `homepage.cy.js`, `public-pages.cy.js`, `subscribe.cy.js`, `members.cy.js`, `save-search.cy.js`, `dashboard-page.cy.js`, `dashboard-framework.cy.js`, `dashboards-no-scroll.cy.js`, `accessibility.cy.js`, `multi-language-sanity.cy.js`, `news-page.cy.js`, `news-articles.cy.js`.
- Tests that pin today's markup and will need deliberate updates for a tagline or language row: `header.test.ts` ("has, in order: skip link, name, News, Dashboards, Learn, language slot, theme switch, Subscribe"), `footer.test.ts` (same footer on five page types), `normalize-frame.test.ts`, `frame.cy.js`.
- Not covered by any test found: computed body font, ground colour, list markers, section counters or page width outside the frame. No CSS linter or visual regression test exists.

## Documentation Quality

The intent asks specifically about the structure and relevance of the documentation. The structure is mapped in `code-structure.md` (Documentation Map). This section assesses freshness and relevance.

### Method

1. Header metadata (Owner, Version, Last Updated, Next Review) was read from each root document.
2. The last git commit date per file was taken.
3. Every `scripts|src|js|tests|cypress|dashboard|data|cia-data|schemas/...` path cited in 28 key documents was extracted mechanically and checked against `git ls-files`. False positives such as "Chart.js/D3.js" were discarded.
4. Factual claims in `README.md` (versions, counts) were compared with `package.json`, workflows, and file counts.

### Findings

**F1. Version and fact drift in the main entry document.** `README.md` (last commit 2026-07-08) disagrees with the code on Vite, Chart.js, D3, Vitest, Cypress, the TypeScript versions, the AI model (Opus 4.8 vs `claude-opus-5.5`), SRI (the plugin was removed), the test count and coverage, the cache TTL, the workflow count (50 vs 53), and the news file count ("2,669+ files" vs 6,142). The full table is in `technology-stack.md`. `AGENTS.md` and `SKILLS.md` state 24 agents and 91 skills; the actual counts are 24 agent files and 92 `SKILL.md`. `AGENTS.md` carries "Last Updated: 2026-02-20" but was last committed 2026-05-10.

**F2. Dangling references to code that no longer exists.** Real misses, after removing false positives:

| Document | Missing / cited paths | Examples |
|---|---|---|
| `PROJECT_DELIVERY_SUMMARY.txt` (dated 2025-01-20) | 6 / 6 | `scripts/mcp-client.js`, `scripts/load-cia-stats.js`, `scripts/generate-news-enhanced.js` |
| `TESTING.md` | 7 / 23 | `src/browser/cia/visualizations.js`, `tests/imf-client.test.ts`, `tests/banned-patterns.test.ts` |
| `Article-Generation.md` | 6 / 71 | `js/article-charts.mjs`, `scripts/render-lib/aggregator.ts` |
| `ARCHITECTURE.md` | 3 / 41 | `scripts/data-transformers/policy-analysis.ts`, `scripts/render-lib/markdown.ts` |
| `STATEDIAGRAM.md` | 3 / 5 | `scripts/article-quality-enhancer.ts`, `scripts/validate-news-translations.js` |
| `BCPPlan.md` | 3 / 4 | `cia-data/export.json`, `tests/imf-client.test.ts` |
| `SWOT.md` | 2 / 13 | `scripts/load-cia-stats.js`, `scripts/update-stats-from-cia.js` |
| `FLOWCHART.md`, `MINDMAP.md` | 2 / 7, 2 / 9 | `tests/economic-context-multi-provider.test.ts` |
| `cia-data/README.md` | 2 / 3 | `js/risk-dashboard.js`, `js/election-cycle-dashboard.js` (deleted in the 2026-04-25 purge) |
| `analysis/README.md` | 2 / 10 | `scripts/analysis-framework/*.ts` |
| `TRANSLATION_GUIDE.md` | 1 / 7 | `scripts/validate-news-translations.js` |
| `docs/JSDOC_README.md` | n/a | Describes `stats-loader.js`, `cia-data-loader.js`, and other JS modules; the code is now TS and documented by TypeDoc (`docs/API_README.md`) |

Clean, with 0 missing: `README.md`, `DATA_MODEL.md`, `WORKFLOWS.md`, `CONTRIBUTING.md`, `.github/workflows/README.md`. In total, 11 of the 28 documents checked cite at least one path that no longer exists.

**F3. Overdue review cycles.** 17 documents declare a "Next Review" date before 2026-12-04. Examples: `SECURITY.md` and `CONTRIBUTING.md` (2026-05-20); `ARCHITECTURE.md`, `FLOWCHART.md`, `STATEDIAGRAM.md`, `CRA-ASSESSMENT.md` (2026-08-06); `BCPPlan.md` (2026-08-28); `SWOT.md` and five `FUTURE_*` (2026-08-30 to 2026-08-31); `THREAT_MODEL.md` and `FUTURE_THREAT_MODEL.md` (2026-09-02). Several documents state two different Next Review dates (`FLOWCHART.md`: 2026-08-06 and 2026-05-25; `STATEDIAGRAM.md`: 2026-08-06 and 2026-05-15). Last commits to root documents end in summer 2026. Most were last committed between 2026-05-30 and 2026-06-02; the later ones are `README.md` and `End-of-Life-Strategy.md` (2026-07-08), `BCPPlan.md` (2026-07-17), `Article-Generation.md`, `THREAT_MODEL.md`, and `WORKFLOWS.md` (2026-08-30), and `SwedishElection2026PoliticalAttacks.md` (2026-09-12). The code kept changing after that (gh-aw upgrades to v0.93.2, the `claude-opus-5.5` upgrade on 2026-10-02, the GitHub Pages commits on 2026-10-25).

**F4. Duplication and overlapping sources of truth.** The same facts (agent counts, workflow counts, stack, schedules) are restated in `README.md`, `AGENTS.md`, `SKILLS.md`, `WORKFLOWS.md`, `ARCHITECTURE.md`, `.github/agents/README.md`, `.github/skills/README.md`, and `.github/workflows/README.md`. The README names the directory READMEs as the single source of truth, yet the root copies are not generated from them, which is why they drift. `ARCHITECTURE.md` (2,347 lines) and `SECURITY_ARCHITECTURE.md` (3,507) overlap in deployment and control descriptions. `THREAT_MODEL.md` (3,515) and `FUTURE_THREAT_MODEL.md` (1,359) overlap in structure.

**F5. Future-state documents have no code counterpart.** Nine `FUTURE_*.md` files (about 12.4k lines, v3.0, 2026-05-31) describe a 2026 to 2037 roadmap toward "AGI-powered democratic intelligence". They are useful as strategy, but none is linked to tracked work in code; the only ADRs are `docs/adr/0001` and `0002`. Inception guardrails expect ADRs with alternatives, and only 2 exist for a system of this size.

**F6. Content mixed with engineering documentation.** `SwedishElection2026PoliticalAttacks.md` and `media-framing-analysis.md` are political-analysis products sitting at the repo root next to engineering and ISMS documents. `media-framing-analysis.md` explicitly expired at "one week after the Swedish 2026 general election" (2026-09-20). `analysis/audits/headers-footers-inventory.md` (15,898 lines) is a generated audit dump.

**F7. Committed generated documentation.** `docs/api/` (TypeDoc), `docs/coverage/`, `docs/test-results/`, `docs/cypress/`, and `docs/dependencies/` hold about 5.5k files and are regenerated per release ("docs: update documentation for vX" commits; latest v1.0.102 on 2026-11-06). They are current relative to releases. **(hypothesis)** The coverage report's `dashboard/` and `js/` sections may describe deleted modules. Not verified, because the report was left unopened beyond its summary.

**F8. Agent-facing documentation is executable policy.** `.github/prompts/` (about 2.8k lines), `analysis/methodologies/` (about 13.4k lines), and `analysis/templates/` are not passive docs: the agentic workflows import them, and the Analysis Gate enforces parts of them. They are the most operationally relevant documentation in the repo and are mostly recent (2026-05 to 2026-10). `scripts/prompts/v2/` (2026-03 to 2026-04) appears superseded **(hypothesis)**.

**F9 *(2026-12-08)*. Data documentation in `cia-data/` is stale.** `data-manifest.json` (2026-02-18) lists 69 files and fields that no longer match the 143 CSVs; `cia-data/README.md` cites deleted `js/*-dashboard.js` files (F2). The dashboards' real data contract is `src/browser/cia/csv-contracts.ts` plus the view sources, now summarised in `api-documentation.md` section 7.

### Relevance Classification (for the person's documentation review)

| Class | Documents | Rationale |
|---|---|---|
| **A. Operationally live** (drives behaviour; keep accurate) | `.github/prompts/**`, `.github/workflows/news-*.md`, `analysis/methodologies/**`, `analysis/templates/**`, `analysis/article-types.json`, `.github/aw/ECONOMIC_DATA_CONTRACT.md`, `Article-Generation.md` (partly generated, checked by `check:docs`) | Imported by agents and workflows or validated in CI |
| **B. Current reference, drifting** (valuable; needs a refresh pass) | `README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `WORKFLOWS.md`, `TESTING.md`, `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `CRA-ASSESSMENT.md`, `TRANSLATION_GUIDE.md`, `RELEASE_PROCESS.md`, `AGENTS.md`, `SKILLS.md`, `.github/*/README.md`, `cia-data/README.md`, `analysis/README.md`, `docs/API_README.md` | Accurate in structure, stale in specifics (F1 to F3) |
| **C. Governance and ISMS records** (compliance value; review overdue) | `BCPPlan.md`, `End-of-Life-Strategy.md`, `FinancialSecurityPlan.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `LABELS.md`, `SWOT.md`, `MINDMAP.md`, `FLOWCHART.md`, `STATEDIAGRAM.md` | Needed for Hack23 ISMS alignment; review cycles lapsed |
| **D. Strategic / future** | 9 `FUTURE_*.md` | Vision; no traceability to code or backlog |
| **E. Content outputs misplaced as docs** | `SwedishElection2026PoliticalAttacks.md`, `media-framing-analysis.md`, `analysis/audits/*`, `analysis/weekly/*/weekly-synthesis.md` | Product output, not project documentation |
| **F. Obsolete** | `PROJECT_DELIVERY_SUMMARY.txt`, `docs/JSDOC_README.md`, `scripts/prompts/v2/**` (hypothesis), `cia-data/IMPLEMENTATION_SUMMARY.md` and `cia-data/ANALYSIS_SUMMARY.md` (2026-02-09, **hypothesis**), *(2026-12-08)* `cia-data/data-manifest.json` | Refer to removed files or superseded tooling |
| **G. Generated** | `docs/api|coverage|test-results|cypress|dependencies`, `analysis/daily/**`, `news/**` | Regenerated; do not hand-edit |

## Overall Assessment

The hand-written code is disciplined: strict TS, strong CI and supply-chain controls, extensive contract tests, and modular refactors with stable shims. The main quality problems are structural rather than code-level: generated output stored in the source repository, page-level duplication across 14 languages, leftover legacy scripts, and a documentation portfolio whose size (about 44k root lines plus about 16k agent and methodology lines) exceeds the maintenance capacity evident since mid-2026. The result is measurable drift between the documentation and the code.

*(2026-12-08)* For the dashboards specifically: the new framework, views, gate and summaries builder are well built and well tested. The older chart modules carry the debt (size, duplication, `innerHTML`, invented data), and the data itself is the main limit: the ballot-level export stops in February 2025 and several exports are thin, so some board figures cannot be shown with today's data.

*(2026-12-16)* For the new newsroom specifically: the code is small, strict and well tested, and has a clear place for reviewers. What it lacks is a check of the content itself and a pull request that can be held back.
