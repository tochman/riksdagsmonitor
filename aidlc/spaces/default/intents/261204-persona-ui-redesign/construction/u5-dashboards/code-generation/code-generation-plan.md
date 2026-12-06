# Code Generation Plan: U5 u5-dashboards

## Summary

- Builds: one shared dashboard framework (finding heading, period control, key figures with change, main chart with "What this shows", table, free CSV download, missing-data and load-error states). It also builds four new views (votes with the government, closest votes, attendance, committee workload) drawing on U3, and moves the hub, the nine dashboards and the politician dashboard onto the framework.
- Touches: new `src/browser/dashboard-framework/` and `src/browser/dashboard-views/`, four new pages in `dashboards/`, the 11 existing dashboard pages and their modules in `src/browser/dashboards/` and `src/browser/cia/`, `styles/foundation/dashboard.css`, locales, `vite.config.js`, `scripts/i18n-static-pages.ts`, the sitemap, `lighthouse-ci.yml` (URL list) and `test-dashboard.yml` (paths and spec list).
- Tests: about 110 Vitest tests in `tests/dashboard-framework/` and `tests/dashboard-views/`, one new Cypress spec `cypress/e2e/dashboard-framework.cy.js`, and updates to the existing dashboard page and Cypress specs.

**Unit:** U5 `u5-dashboards` (ui). Components: DashboardFramework, Dashboards (`unit-of-work.md`, `components.md`). It depends on U2 (frame, tokens, locales) and U3 (analytics). Both are built and approved.

**Stories and what this unit delivers of them:**
- US4.1 finding first: AC4.1.1 and AC4.1.2 on the hub, the nine dashboards and the politician dashboard (and the four new views).
- US4.2 values as text: AC4.2.1 and AC4.2.2 on every chart of those pages.
- US4.3 CSV download: AC4.3.1.
- US4.4 missing data: AC4.4.1 and AC4.4.2.
- US5.1 votes with the government: AC5.1.1 here. AC5.1.2 is met by U3's fixture tests (`tests/analytics/alignment.test.ts`); this unit adds a view test against the same fixture.
- US5.2 closest votes: AC5.2.1 and AC5.2.2.
- US5.3 attendance: AC5.3.1 and AC5.3.2.
- US5.4 committee workload: AC5.4.1 and AC5.4.2.
- US1.7: AC1.7.1 (Lighthouse on mobile) for the hub, one existing dashboard and one new view; AC1.7.2 and AC1.7.3 on every dashboard page.

**Change class:** Normal (Hack23 `Change_Management.md`). It reworks every dashboard, adds four pages, and edits two workflow files, `lighthouse-ci.yml` (URL list) and `test-dashboard.yml` (path triggers and spec list). It adds no `uses:` action and leaves the SHA pins and harden-runner alone. It touches no `.github/agents/*`, `copilot-mcp*.json` or `copilot-setup-steps.yml`. It needs human review and a DCO sign-off.

## What is there today (survey)

- **Pages:** 9 hand-maintained dashboard pages in `dashboards/`, plus `politician-dashboard.html` and the hub `dashboard/index.html`. All carry U2's static `rm-frame` markup, kept in step by `normalize-static-html-chrome`; none uses `.rm-page`.
- **Loading:** `main.ts` lazy-loads one module per page (`LAZY_DASHBOARDS`, `src/browser/main.ts:47-92`). The modules run 554–1,292 lines each. The hub uses `cia-entry.ts`, with `CIADataLoader` and 26 CSVs.
- **Data and charts:** every module has its own fetch with a GitHub raw fallback and a localStorage cache. Charts are Chart.js 4.6.1 and D3 7.9.2, reached as globals. Chart text comes from per-module `TRANSLATIONS` tables, page text from i18next (`dashboards.*`, `dashboard.*`, `politicians.*`).
- **Shared code:** `shared/chart-factory.ts` (two users), `shared/error-boundary.ts`, `shared/fallback-ui.ts` and `shared/data-loader.ts` (`loadCSV`, local then GitHub fallback). There is no shared period control, key-figure card or CSV link. No dashboard imports U3's analytics.
- **Coverage:** `vitest.config.js` excludes `src/browser/dashboards/**` and several `cia/*` files. Lighthouse audits no dashboard. `test-dashboard.yml` does not trigger on `dashboards/**`.

## Approach

### DashboardFramework (`src/browser/dashboard-framework/`)

- **One view definition per dashboard** (`DashboardView`, `components.md`). Each view supplies:
  - `id` and the `csvPath` (or paths) it loads;
  - `periods(data)`: the periods it offers, as `term`, `session` or `year` options from the data;
  - `build(data, period)`: returns `{ finding, figures, chart, table, explainer }` or `{ empty: true }`.
  - The finding is a sentence built from the numbers ("SD voted with the government in 91% of votes this session"). Its fallback is the view's descriptive title.
- **Loader** (`load.ts`): fetches each CSV through `shared/data-loader.ts` `loadCSV` (the existing local path with GitHub fallback), and parses it with the existing parsers. U3's `parse*` functions are used where they exist.
  - The loader returns `{ ok: true, data }` or `{ ok: false, reason }`. It never throws into the page. A failure logs a warning naming the file.
- **Layout** (`render.ts`) fills a `<section class="rm-dashboard">` in this fixed order (AC4.1.1):
  1. `h1` finding;
  2. period control: a labelled `<select>`; with one period it shows that period as text with the same label;
  3. key figures: each is a `<dl>` item with value and change against the previous period ("+3 points"); with no previous period, the change says "no earlier period";
  4. main chart in a `<figure>` with a "What this shows" `<aside>` beside it. The aside stacks below the chart under 600 px (AC1.7.3);
  5. a table of every chart value inside `.rm-table-scroll` (AC4.2.1, AC1.7.2);
  6. "Download the data (CSV)": an `<a download>` to the same CSV path the view loaded, with no sign-in (AC4.3.1).
- **Changing the period** re-runs `build` and re-renders the heading, figures, chart and table together (AC4.1.2). It also writes `?period=` to the URL so links keep the period.
- **States:**
  - **No data for the period (AC4.4.1):** the heading falls back to the descriptive title, a status message says "There is no data for this period", and no chart or table is drawn. The download link stays.
  - **Load failure (AC4.4.2):** no chart is drawn. A message says "The data could not be loaded. Try again." with a Try again button that re-runs the loader. The message is in an `aria-live="polite"` region.
- **Charts** (`chart.ts`) wrap Chart.js:
  - Every series gets a distinct dash pattern and point style, and line ends carry direct labels with the series name and value, so series are told apart without colour (AC4.2.2). Bar charts carry value labels.
  - `chartTable(config)` turns any Chart.js config into a table: one row per label, one column per series. The framework uses it for the main table.
  - Charts get `role="img"` and an `aria-label` with the finding.
- **Secondary charts** on existing dashboards stay below the framework section, under a "More charts" heading. Each gets a values table: `shared/chart-factory.ts` `createChart` appends a `<details>` "Show the values" table built by `chartTable`, plus the same patterns. Modules that call `new Chart` directly are switched to `createChart`. D3 charts (risk, committees, anomaly, election cycle, seasonal, coalition, ministers) get a values table from the data they draw, through a small `d3ValuesTable(rows, columns)` helper.
- **Styles:** `styles/foundation/dashboard.css`, tokens only and logical properties, imported by `styles.css`. Pages get `class="rm-page rm-page--dashboard"` on `<main>`. The tokens test is extended to forbid raw colours here too. Chart series colours come from `shared/theme.ts`; patterns carry the meaning.
- **Interface text:** framework labels live in `dashboardFramework.*` keys in all 14 locales; findings, titles and explainers in `dashboardViews.<id>.*`. English and Swedish are written for the site, the other 12 are AI drafts. The keys join `i18n/text-rules.json`. The per-module `TRANSLATIONS` tables stay for the secondary charts; moving them to i18next is out of scope.

### Four new views (`src/browser/dashboard-views/`)

Each is a `DashboardView` on a new page in `dashboards/`, loaded through the existing lazy loader. All are free and have no sign-in (AC5.4.2, AC8.9.1).

- **Votes with the government** (`dashboards/government-alignment.html`, AC5.1.1):
  - It uses U3's `governmentAlignment(rows, roles, by)` on the ballot party CSV, and the minister roles from the ministry CSV.
  - The periods are the current session and the whole term.
  - It shows a bar per party (share as a label), figures for the highest and lowest party, and a table of party, share and votes counted.
  - A view test checks the shares against U3's alignment fixture (AC5.1.2).
- **Closest votes** (`dashboards/close-votes.html`, AC5.2.1–AC5.2.2):
  - It uses `closestVotes(rows, {from, to})` for the session, smallest margin first.
  - The table has matter, date, yes, no and margin. Each row links to the article that reports the vote when one exists (matched on vote id from article `votes:` front matter in `data/search-index.json`), otherwise to the vote on data.riksdagen.se through U3's `RIKSDAGEN_URLS`.
  - The chart shows margin bars with labels.
- **Attendance** (`dashboards/attendance.html`, AC5.3.1–AC5.3.2):
  - `partyAttendance(rows, by)` gives a percentage per party.
  - A member lookup (labelled input with a list of names from the member CSV) calls `memberAttendance`. When it returns `null`, the view says "No recorded votes for <name> in this period" instead of 0%.
- **Committee workload** (`dashboards/committee-workload.html`, AC5.4.1):
  - `committeeWorkload(documents, decisions, {year})` gives received and reported matters per committee for the chosen year (the period control lists the years in the data).
  - It shows grouped bars with labels and patterns, and a table.
- U3's data is thin: 48 ballots on or after 2018-09-24. Each view's "What this shows" panel states how many votes or matters the figures rest on (U3 review open question).

### Existing dashboards moved onto the framework

- **Each of the 11 pages gets a view definition** in `src/browser/dashboard-views/existing/<id>.ts`: `parties`, `committees`, `coalitions`, `election-cycle`, `seasonal-patterns`, `pre-election`, `anomaly-detection`, `ministers`, `risk`, `politician` and `hub`.
  - The definition picks the dashboard's main chart and its CSV, writes the finding from that data, defines the key figures and the periods the data supports, and builds the table.
  - Example: parties uses `distribution_party_performance` with "<party> had the most votes cast in <year>".
- **The page's existing module** keeps drawing its secondary charts. Its own top heading, loading spinner and error box are removed in favour of the framework section. The module's init first calls `renderDashboard(view, container)` and draws the rest only when the load succeeded.
- **Hub:** the framework section summarises the whole parliament (finding on seat shares from the party summary CSV, figures, seat chart and table). It is followed by the existing tile grid, which gains tiles for the four new views.
- **Politician dashboard:** it keeps its "demo data" notice. Its framework section uses `view_politician_risk_summary_sample`.
- **Coverage:** the new framework and view folders are not excluded from coverage. The existing modules in `src/browser/dashboards/**` stay excluded as today; counting them is the separate affirmed direction (team Q5), not this unit. The coverage settings in `vitest.config.js` are not changed.

### Lists, workflows and checks

- **Pages:** `vite.config.js` (the `dashboards` page set already copies `dashboards/*.html`; the new view entry modules join `LAZY_DASHBOARDS`), `scripts/i18n-static-pages.ts` `DASHBOARD_SLUGS`, the sitemap's `SPECIALISED_DASHBOARDS`, and the HTML sitemap.
- **`lighthouse-ci.yml`:** the URL list adds the hub, `dashboards/parties.html` and `dashboards/government-alignment.html`.
- **`test-dashboard.yml`:** the path triggers add `dashboards/**`, and the spec list adds `dashboard-framework.cy.js`. Nothing else changes.
- **Lighthouse:** runs locally with `npx --yes lighthouse@12` as in U4. Lighthouse 12 ignores `--budget-path`, so the budget is compared by hand, as U4 did.

## Steps

Each step names the stories it serves.

- [ ] **Step 1** Project structure (all stories): create `src/browser/dashboard-framework/` (`index.ts`, `types.ts`) and `src/browser/dashboard-views/` (`index.ts`), with `@module` headers and the `DashboardView`, `ViewResult` and `LoadResult` types only. Add the empty `styles/foundation/dashboard.css` and its import in `styles.css`.
- [ ] **Step 2** Verify the test runner and record the unit-scoped command from `unit-test-instructions.md`. Run it once and record that it finds no tests yet.
- [ ] **Step 3** Data access — Red (US4.3, US4.4): `tests/dashboard-framework/load.test.ts`. Cover: CSV loaded and parsed, empty file, failed fetch (returns `ok:false` with the file named, logs a warning), multiple CSVs, and the download path being the loaded path. Record the failing output.
- [ ] **Step 4** Data access — Green: `load.ts` on top of `shared/data-loader.ts` `loadCSV`.
- [ ] **Step 5** Data access — Refactor while green.
- [ ] **Step 6** Business logic — Red (US4.1, US4.2, US4.4, US5.1–US5.4):
  - Framework: `tests/dashboard-framework/{model,chart-table,patterns,periods}.test.ts` cover the finding and its fallback, figure change against the previous period and with none, period options, `chartTable` for line and bar charts with several series, distinct dash and point patterns per series, and the empty result.
  - New views: `tests/dashboard-views/{government-alignment,close-votes,attendance,committee-workload}.test.ts` run against fixtures in `tests/fixtures/dashboard-views/`. They reuse U3's alignment fixture for AC5.1.2, and cover the member with no votes (`null`) and the article-or-Riksdagen link for a close vote.
  - Record the failing output.
- [ ] **Step 7** Business logic — Green: `model.ts`, `chart.ts` (`chartTable`, patterns), `periods.ts`, and the four views in `src/browser/dashboard-views/`.
- [ ] **Step 8** Business logic — Refactor while green.
- [ ] **Step 9** Frontend framework — Red (US4.1–US4.4, US1.7): `tests/dashboard-framework/render.test.ts` (happy-dom, Chart.js stubbed). Cover:
  - the section order;
  - a period change updating the heading, figures, chart and table;
  - the table holding every value;
  - the download link `href` and `download`;
  - the missing-data state (fallback heading, message, no canvas);
  - the load-failure state (no canvas, message, Try again re-runs the loader);
  - `?period=` read and written;
  - the single-period control shown as text.

  Also `tests/design-foundation/tokens.test.ts` gains: `dashboard.css` sets no raw colour. Record the failing output.
- [ ] **Step 10** Frontend framework — Green: `render.ts`, `dashboard.css`, the `dashboardFramework.*` keys in all 14 locales, and `i18n/text-rules.json`.
- [ ] **Step 11** Frontend framework — Refactor while green.
- [ ] **Step 12** New view pages — Red (US5.1–US5.4, US8.9):
  - `tests/dashboard-pages.test.js` is extended: the four new pages exist, have the frame, `main.rm-page--dashboard`, the view container and no sign-in, and the hub links them.
  - New `cypress/e2e/dashboard-framework.cy.js`, for each new view: the section order, figures and table present, period change, member lookup with no votes, close vote link, CSV download `href` returns 200, failure state with the CSV intercepted to 500, empty state with the CSV intercepted to headers only, 360 px with no page scroll, and axe with no WCAG 2.1 AA violations.
  - Record the failing output (the Cypress part after a build).
- [ ] **Step 13** New view pages — Green: the four `dashboards/*.html` pages (frame markup copied from an existing dashboard page and kept by `normalize-static-html-chrome`), their `LAZY_DASHBOARDS` entries, the `dashboardViews.*` keys in 14 locales, `DASHBOARD_SLUGS`, the sitemap entries and the hub tiles.
- [ ] **Step 14** Existing dashboards — Red (US4.1–US4.4, US1.7):
  - `tests/dashboard-views/existing.test.ts` gives each of the 11 view definitions a fixture CSV and checks the finding, figures, table, CSV path and empty result. That is at least 5 cases per view across its `describe`.
  - `tests/dashboard-framework/secondary-charts.test.ts` checks that `createChart` adds a values table and patterns, and that `d3ValuesTable` lists every row.
  - `tests/dashboard-pages.test.js` checks every one of the 11 pages has `main.rm-page--dashboard` and the framework container before its secondary charts.
  - The Cypress spec gains a loop over all 15 pages for the section order, CSV link, a values table for every `canvas` or `svg[role=img]`, and axe.
  - Record the failing output.
- [ ] **Step 15** Existing dashboards — Green:
  - Write the 11 view definitions.
  - Each module's init calls `renderDashboard` first and drops its own heading, spinner and error box.
  - Direct `new Chart` calls move to `createChart`, and D3 charts get `d3ValuesTable`.
  - The pages get `rm-page rm-page--dashboard` and the framework container.
  - The existing dashboard Vitest and Cypress specs (`risk-dashboard`, `coalition-dashboard`, `party-dashboard`, `committees-dashboard`, `dashboard-page.cy.js`, `dashboards.cy.js`, `all-dashboards.cy.js`, `politician-dashboard.cy.js`) are updated where they assert removed headings or spinners: rewritten to the framework equivalents, never deleted.
- [ ] **Step 16** Existing dashboards — Refactor while green: remove the duplicated loading and error code the framework replaced, and keep the per-module fetch code only where a secondary chart still needs extra CSVs.
- [ ] **Step 17** Frontend behaviour check (US1.7, all stories):
  - Run `npm run build`.
  - Run the Cypress specs from the instructions against `vite preview`.
  - Run Lighthouse 12 on mobile for the hub, `dashboards/parties.html` and `dashboards/government-alignment.html`, recording performance and accessibility (target 90) and the budget comparison.
  - Fix what fails, and record any target not met honestly without lowering it.
- [ ] **Step 17a** Performance fix (US1.7 AC1.7.1, added at the person's request on 2026-12-05 after Step 17 measured *votes with the government* at 34):
  - **Red:** `tests/dashboard-summaries/*.test.ts` checks the summary each view gets:
    - per view: only the columns and rows it needs, totals equal to the full CSV for the U3 fixture, the same shares as before (AC5.1.2), and under 200 KB on the real data;
    - a missing or unreadable source fails the prebuild with the file named.
  - **Green:** a prebuild script `scripts/build-dashboard-summaries.ts` (shim plus folder) writes `cia-data/summaries/<view>.csv` from the 14 MB ballot party CSV for *votes with the government*, *closest votes* and *attendance*. It runs before `vite build`.
    - Those views load and offer for download their summary CSV, which is "the same CSV the dashboard uses" (AC4.3.1).
    - The "What this shows" panel links the full source CSV as well.
  - **Then:** rebuild, re-run the affected Cypress specs, and re-run Lighthouse on mobile for all three views plus the hub and parties. Record the scores. The hub's 74 comes from the legacy CIA charts and is recorded, not fixed here.
- [x] **Step 17b** Performance fix from Build and Test loop-back 1 (NFR2, AC1.7.1; 2026-12-06). Build and Test measured *committee workload* at 53, *attendance* at 82 and the hub at 78 on Lighthouse mobile (`construction/build-and-test/test-results.md`).
  - **Red:**
    - `tests/dashboard-summaries/` gains tests for a `committee-workload.csv` summary from `view_riksdagen_committee_decisions.csv`: per committee and year counts only (amended: the view's periods are years), totals equal to the source for a fixture, under 200 KB on the real data, and a missing source naming the file. It also gains tests for an attendance member summary from `view_riksdagen_politician_sample.csv` with only the columns the view reads.
    - `tests/dashboard-views/` checks that both views load their summary CSV and offer it for download.
    - `tests/dashboard-pages.test.js` checks every dashboard page has its finding heading as static text in the HTML, before any data loads.
    - A hub test checks the banner image is `loading="eager"` with `fetchpriority="high"`, and that d3 and the chart bundle are not imported before the first view.
  - **Green:**
    - extend `scripts/build-dashboard-summaries/` and point the two views and their download links at the summaries, with the full source still linked in "What this shows";
    - write the static finding headings into the dashboard pages;
    - on the hub, load the banner eagerly and lazy-load d3 and the chart bundle (dynamic `import()` after first paint or when their section scrolls into view).
  - **Then:** run `npm run build` and the dashboard Cypress specs, and re-run Lighthouse mobile on the hub, *committee workload*, *attendance*, *close votes*, *votes with the government* and parties. Each must reach at least 90. Record the scores.
- [ ] **Step 18** Build and workflow configuration:
  - `lighthouse-ci.yml` (URL list only);
  - `test-dashboard.yml` (add `dashboards/**` to the paths and the new spec to the list; no `uses:` change);
  - confirm `postbuild` serves the CSVs at the paths the download links use.
- [ ] **Step 19** Documentation and traceability:
  - `@module` headers on every new module;
  - extend `ARCHITECTURE.md` (the dashboard framework and views) and `TRANSLATION_GUIDE.md` (the `dashboardFramework.*` and `dashboardViews.*` keys);
  - write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story-to-step traceability

| Story / AC | Steps |
|---|---|
| US4.1 AC4.1.1, AC4.1.2 | 6, 7, 9, 10, 12–15 |
| US4.2 AC4.2.1, AC4.2.2 | 6, 7, 9, 10, 14, 15 |
| US4.3 AC4.3.1 | 3, 4, 9, 10, 12, 18 |
| US4.4 AC4.4.1, AC4.4.2 | 3, 4, 6, 7, 9, 10, 12 |
| US5.1 AC5.1.1, AC5.1.2 | 6, 7, 12, 13 |
| US5.2 AC5.2.1, AC5.2.2 | 6, 7, 12, 13 |
| US5.3 AC5.3.1, AC5.3.2 | 6, 7, 12, 13 |
| US5.4 AC5.4.1, AC5.4.2 | 6, 7, 12, 13 |
| US1.7 AC1.7.1–AC1.7.3 | 9, 10, 12, 14, 17, 18 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "bugfix",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:38b2b4bc870b124bb4b4eb3996038ea4590e45ca861d9d9aa11e746b4d7dc32c",
  "contract_sha256": "sha256:d308174cb9dd79d018fd809aa12a3ba277e80ce92cbc3f9c73e3036047adae67"
}
```

Layers that do not apply: **Data model / database** (a static site with no database; the CSV shapes are U3's existing record types) and **API / endpoint** (no server). The scope floor's targeted regression is the load-failure test in Step 9 and Step 12: a failed CSV draws no empty chart (AC4.4.2), which is what several dashboards do today.

## Risks and open points

- **Size.** This is the XL unit: 11 modules of 554–1,292 lines each. Moving a dashboard means taking its top section into the framework and adding values tables, not rewriting its secondary charts. If a dashboard's data cannot give an honest finding sentence, its fallback title is used and the gap is recorded.
- **Thin vote data.** The new views rest on 48 ballots since 2018. Each view says how many votes its figures use.
- **Lighthouse.** Chart.js and D3 load on every dashboard. If a dashboard misses 90 on mobile, it is recorded with its numbers, not hidden.
- **AI-drafted text.** The new texts in the 12 other languages are AI drafts that still need native checks. The maintainer approves the English and Swedish texts.
