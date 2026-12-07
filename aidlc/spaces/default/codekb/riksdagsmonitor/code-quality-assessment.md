# Code Quality Assessment: riksdagsmonitor

Evidence is from commit `7013442c` (2026-12-04), plus the Presentation Layer Findings and the TD-13 to TD-20 debt items from the focused scan at commit `418d9609` (2026-12-06, intent `design-overhaul`). No tests or builds were run, so the figures come from configuration and committed reports. Speculation is marked **(hypothesis)**.

## Summary Scorecard

| Dimension | Rating | Basis |
|---|---|---|
| Type safety | Good | `strict` in all tsconfigs, `no-explicit-any` set to error, 5 `any` occurrences in `src` plus `scripts` |
| Test presence | Good | 249 Vitest files (about 3,810 cases), 22 Cypress specs; tests mirror `scripts/` subfolders |
| Coverage gate | Fair | Threshold 80/80/70/70 enforced, but 159 exclusions narrow the denominator; the last report shows 87.94% lines |
| Linting and static analysis | Good | ESLint in CI (blocking), CodeQL, Knip, SonarCloud config, HTMLHint, Scorecard |
| CI/CD and supply chain | Good | Harden-runner everywhere, SHA-pinned actions, Dependabot, dependency review, SBOM and SLSA, OIDC deploy |
| Error handling | Good (scripts), fair (browser) | Retry, backoff, retry queue, typed error envelopes. Some best-effort `catch {}` blocks (documented). Browser uses error boundaries and fallback UI. |
| Naming clarity | Good | Descriptive module and file names; consistent `@module` headers |
| Function and file size | Fair to poor | 5 browser dashboards over 1,000 lines; `styles.css` at 14,262 lines; several 500 to 900-line script modules |
| CSS architecture *(2026-12-06)* | Poor | Two design systems in one cascade; the newer one is imported first and loses ties (see Presentation Layer Findings) |
| Duplication | Poor | Duplicated `js/` and `public/js/`, legacy IIFE dashboards duplicating TS dashboards, two CIA data trees, at least eight card systems. *(2026-12-06)* The 14 HTML copies per page family were removed on 2026-12-04 |
| Dead code | Fair | Knip in CI, but at least 9 orphan or legacy scripts remain (see `component-inventory.md`, Legacy and Orphan Scripts) |
| Repository hygiene | Poor | 27,591 tracked files, most generated; about 84 MB of `political-intelligence*.html`, a 13.5 MB `sitemap.xml`, committed coverage and TypeDoc output |
| Documentation volume | Very high | 35 root Markdown files (about 44k lines) plus agents, skills, prompts, and methodologies |
| Documentation accuracy | Fair to poor | Version drift, dangling references, overdue reviews (details below) |

## Testing

- **Unit**: Vitest 5 with happy-dom, the `forks` pool, and `maxWorkers: 1` (chosen for heap stability, per the config comment). `mockReset`, `restoreMocks`, and `clearMocks` are on. The setup file is `tests/setup.ts`.
- **Contract tests** are a strong point: `tests/pir-status-contract/`, `cia-dashboard-entry-contract`, `vite-config-page-sets.test.ts`, `article-types.test.ts` (registry parity), `theme-init-ssot.test.ts`, and the gate-check tests.
- **E2E**: Cypress against `vite preview` (port 4173). Specs cover homepage, accessibility, every dashboard per chart, CSV contracts, news, sitemap, and multi-language sanity. `retries: 0` (fail fast).
- **Coverage**: v8, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70. The committed report (`docs/coverage/`, v1.0.102) shows statements 86.88%, branches 77.4%, functions 91.3%, and lines 87.94%. **Caveat**: 159 exclude entries remove browser-only and CLI glue from the denominator, with the rationale that Cypress or the workflows exercise them. Large browser dashboards are therefore mostly outside the unit coverage figure.
- **Gaps**: no tests for the 4 Python scripts or for the shell deploy scripts (`deploy-s3.sh` has 357 lines). No IaC means no infrastructure tests are possible.

## Linting, Formatting, Static Analysis

- ESLint flat config (`eslint.config.js`) runs as a blocking step in `quality-checks.yml` and as part of `prepublishOnly`. It ignores `cypress/**`, so the Cypress specs are not linted.
- No Prettier or other formatter config was found. Formatting is not enforced by tooling (org default: defer to project config; none exists).
- `tsc` type-checks for browser and scripts run in `javascript-testing.yml`. `tsconfig.scripts.json` excludes the legacy IIFE dashboards and a non-existent `scripts/validate-articles-playwright.ts`.
- Knip (`knip.yml`) runs on push and PR, but its entry globs include the legacy dashboards, which keeps them "used".
- Suppressions are few: 3 `eslint-disable`; no `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck` found.

## CI/CD Assessment

- 25 standard workflows, 14 agentic sources, and 14 compiled lock files (53 workflow files). README and AGENTS state "50 (22 + 14 + 14)", which is stale.
- Strengths: least-privilege `permissions`, harden-runner egress allow-lists (`deploy-s3.yml` uses `egress-policy: block`), OIDC to AWS (no static keys), CodeQL, ZAP DAST, Lighthouse, Scorecard, release attestations.
- Concern: `deploy-s3.yml` is manual `workflow_dispatch` only (the push trigger was removed 2026-05-17), and `release.yml` is also manual. Production freshness depends on someone dispatching a deploy. This contrasts with the org default "deploy on merge to staging" (`aidlc/spaces/default/memory/org.md` Deployment). No staging environment is evident.
- Build cost: the deploy timeout is 90 minutes ("full prebuild plus Vite plus minify ... routinely runs >15 minutes as the article corpus grows").

## Security Observations (code level)

| Finding | Location | Severity (assessment) |
|---|---|---|
| `innerHTML` with interpolated CSV-derived values (no escaping helper exists in `src/`) | `src/browser/dashboards/risk-dashboard.ts:897` and `:918`; 39 `innerHTML` uses across `src/browser` | Low to moderate: the data is first-party or upstream CIA, but the runtime fallback fetches from GitHub raw |
| Runtime fallback to `raw.githubusercontent.com` | `src/browser/shared/data-loader.ts` `createDataSource`, `src/browser/cia/sources.ts` | Low: widens the CSP and trust boundary to GitHub |
| No SRI on first-party assets (deliberate) | `vite.config.js` | Accepted risk, documented; contradicts the README claim |
| Unpinned MCP package | `.github/copilot-mcp.json` `@playwright/mcp@latest` | Low to moderate (supply chain, dev and agent environment only) |
| Secrets handling | MCP tokens read from env or the gh-aw config file; no hard-coded secrets found in `src`, `scripts`, or `js` by pattern scan | Good |
| AI-authored content published without a human editor (doc claim) | `.github/workflows/news-*.md` | Reputational and integrity risk, mitigated by the analysis gate, sanitised rendering, and translation validators |
| HTML sanitisation of rendered Markdown | `scripts/render-lib/markdown/sanitize-schema.ts` with `rehype-sanitize` | Good |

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

### Relevance Classification (for the person's documentation review)

| Class | Documents | Rationale |
|---|---|---|
| **A. Operationally live** (drives behaviour; keep accurate) | `.github/prompts/**`, `.github/workflows/news-*.md`, `analysis/methodologies/**`, `analysis/templates/**`, `analysis/article-types.json`, `.github/aw/ECONOMIC_DATA_CONTRACT.md`, `Article-Generation.md` (partly generated, checked by `check:docs`) | Imported by agents and workflows or validated in CI |
| **B. Current reference, drifting** (valuable; needs a refresh pass) | `README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `WORKFLOWS.md`, `TESTING.md`, `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `CRA-ASSESSMENT.md`, `TRANSLATION_GUIDE.md`, `RELEASE_PROCESS.md`, `AGENTS.md`, `SKILLS.md`, `.github/*/README.md`, `cia-data/README.md`, `analysis/README.md`, `docs/API_README.md` | Accurate in structure, stale in specifics (F1 to F3) |
| **C. Governance and ISMS records** (compliance value; review overdue) | `BCPPlan.md`, `End-of-Life-Strategy.md`, `FinancialSecurityPlan.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `LABELS.md`, `SWOT.md`, `MINDMAP.md`, `FLOWCHART.md`, `STATEDIAGRAM.md` | Needed for Hack23 ISMS alignment; review cycles lapsed |
| **D. Strategic / future** | 9 `FUTURE_*.md` | Vision; no traceability to code or backlog |
| **E. Content outputs misplaced as docs** | `SwedishElection2026PoliticalAttacks.md`, `media-framing-analysis.md`, `analysis/audits/*`, `analysis/weekly/*/weekly-synthesis.md` | Product output, not project documentation |
| **F. Obsolete** | `PROJECT_DELIVERY_SUMMARY.txt`, `docs/JSDOC_README.md`, `scripts/prompts/v2/**` (hypothesis), `cia-data/IMPLEMENTATION_SUMMARY.md` and `cia-data/ANALYSIS_SUMMARY.md` (2026-02-09, **hypothesis**) | Refer to removed files or superseded tooling |
| **G. Generated** | `docs/api|coverage|test-results|cypress|dependencies`, `analysis/daily/**`, `news/**` | Regenerated; do not hand-edit |

## Overall Assessment

The hand-written code is disciplined: strict TS, strong CI and supply-chain controls, extensive contract tests, and modular refactors with stable shims. The main quality problems are structural rather than code-level: generated output stored in the source repository, page-level duplication across 14 languages, leftover legacy scripts, and a documentation portfolio whose size (about 44k root lines plus about 16k agent and methodology lines) exceeds the maintenance capacity evident since mid-2026. The result is measurable drift between the documentation and the code.
