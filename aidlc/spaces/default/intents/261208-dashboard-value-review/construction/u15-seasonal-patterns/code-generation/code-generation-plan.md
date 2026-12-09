# Code Generation Plan: U15 Seasonal patterns (u15-seasonal-patterns)

## Summary

- Builds: the Seasonal patterns dashboard as drawn on its refined board. It gets a summary, 4 key figures, a column chart of the four quarters of 2025 with a narrow column for the average since 2002, and a drill-down to "the quarter in figures". The board's one "More charts" chart (busiest weeks) cannot be built from the data, so the old charts, the filters and the old module are removed and no "More charts" section is left (open point 1).
- Touches: a new builder module, the main view (`src/browser/dashboard-views/existing/seasonal-patterns.ts`, rewritten), a page entry, `dashboards/seasonal-patterns.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/seasonal-patterns.ts`
- Tests: about 24 new Vitest tests in 4 files, plus the Seasonal patterns Cypress spec rewritten; the maintainer approves the dashboard on the local preview

## Scope

**Story:** US14.1 (AC14.1.1–AC14.1.4). Requirements FR4.1, FR4.2, FR4.3, FR2.3 and FR5.1, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Seasonal patterns board, `inception/refined-mockups/canvas/project/SeasonalPatterns.dc.html`. The approved content row is row 12 in `mockups.md`.

**Components:**
- DashboardViews: the main view.
- DashboardDataBuilder: a new `seasonal-patterns` module.
- LegacyChartModules: the old Seasonal patterns module is deleted.
- DashboardAccessGate: unchanged, because Seasonal patterns is already a subscriber dashboard (container `seasonal-patterns-dashboard` is kept).

### What the board shows

- **Name and description:** "Seasonal patterns". The one-line description is "When in the year the Riksdag votes, and when it writes." It is a new page-only text key; the hub's sentence is unchanged.
- **"In short":** sentences built from the numbers:
  1. The quarter with the most votes on average, and the newest full year against that average: "Most votes fall in April to June, before the summer break, and 2025 had more than usual: 254 against an average of 208." (or "fewer than usual" when below).
  2. The quarter with the most documents in the newest full year: "Autumn is for writing: October to December brings most of the year's documents." See open point 2.
  3. "Pick a quarter for its figures."
- **Key figures (4), for the newest full year in the data (2025):**
  - Votes in the busiest quarter of that year, April–June 2025 (254).
  - Votes in an average April–June since 2002 (208).
  - Documents in October–December 2025, the motion period (3,451).
  - Votes in July–September 2025, the summer break (2).

  The quarters are chosen from the numbers (busiest votes quarter on average, busiest documents quarter, quietest votes quarter), so the figures follow the data when a new year arrives. The words "the motion period" and "the summer break" are fixed labels for October–December and July–September.
- **Data date:** June 2026, the newest quarter in the data, from `data-dates.json`. The chart note says "the end of 2025, the newest full year (2026 holds January–June)", as drawn. The newest full year is the newest year with an October–December row.
- **Main chart:** one wide column per quarter (January–March to October–December) for the newest full year, with a narrow column for the average since 2002 and its value in words ("avg 208"). The finding is computed: "Votes peak before the summer break; 2025 had more than usual".
- **No picker:** the board draws no period or measure picker. The view has one period, so the framework shows none.
- **Drill-down:** picking a quarter lists "the quarter in figures": votes with the average, and documents with the average ("254 (average 208)"). April–June, the busiest quarter, opens first, as drawn. "Open every quarter since 2002" links to the full prepared export of every quarter since 2002.
- **More charts:** none. See open point 1.
- **Dropped charts:** the year, quarter and election filters, the quarterly heat map, the Z-score anomaly chart, the average-by-quarter chart, the pattern classification chart and the quarter-over-quarter chart are removed (AC14.1.3).
- **More dashboards:** Election cycle, Anomaly detection and Pre-election, as on the board, using the site's hub names.
- **Locked view:** the "what you get" list on this page is rewritten for Seasonal patterns. For example: "Each quarter of the newest year against the average since 2002" and "The quarter in figures: votes and documents against the average".

### Data

- **Quarter figures:** `cia-data/seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv` (25 KB, one row per year and quarter, 2002 Q4 to 2026 Q2, 87 rows). Columns used: `year`, `quarter`, `is_election_year`, `total_ballots` and `documents_produced`. Every board value matches this file:
  - 2025: votes 147, 254, 2, 49; documents 246, 196, 724, 3,451.
  - Average 2002–2025 per quarter, over the years that have a row: votes 149, 208, 5, 85; documents 374, 253, 849, 2,967.
  - 2026 (January–June) is left out of the average and of the chart, as drawn.

  The builder module writes:
  - `seasonal-quarters.csv`: year, quarter, election year (yes/no), votes, documents. Every quarter 2002–2026, so the export link holds every quarter; the view computes the averages and picks the newest full year. Feeds the chart, the key figures, the summary and the drill-down.

  The prepared file is checked against the 1 MB limit and dated in `data-dates.json` (U1) with its newest quarter (2026-06-30). Columns are checked with `requireColumns` (U1).
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently. The open points below are the ones known now.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **"Which weeks are busiest?"** The board's only "More charts" chart, and the approved content row says it cannot be built: there is no week-level export in `cia-data/`, and the board notes that week data ends in February 2025. The plan drops it and leaves no "More charts" section on the page. The alternative is to keep one of the old charts (for example the quarterly heat map) as a framework view instead.
2. **"Most of the year's motions".** The data counts documents, not motions. The plan says "most of the year's documents" in the summary (3,451 of 4,617 in 2025) and keeps the key figure label "the motion period" as drawn, since October–December is when members write their motions.
3. **The July–September average.** Only 15 of the years 2002–2025 have a July–September row (the chamber often holds no votes then). The plan averages over the years that have a row (5 votes), as the board does, and the chart note says "average of the years with a row". Treating a missing quarter as zero would give 3.
4. **"Since 2002".** The data starts at October–December 2002, so the October–December average has 24 years and the other quarters 23. The narrow column is labelled "Average 2002–2025", as drawn.

### Boundaries

Only the Seasonal patterns page, its view, its builder module, its old module and its locale keys change.

**Shared files:** `main.ts` changes only on its Seasonal patterns line: the loader switches from the old module to the framework page entry. `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` change only on their Seasonal patterns entries, and only if those served the deleted module alone. The seasonal anomaly export stays: Anomaly detection still uses it.

**Pre-election:** its builder module also reads the seasonal quarterly export. It is unchanged, and its "More dashboards" link to Seasonal patterns stays.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "ui-redesign",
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
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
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
  "input_sha256": "sha256:5d34ddb73b62299c8c52ab0a067d12a9e806204c5986e1184b3b7b18ae9b5b3b",
  "contract_sha256": "sha256:f31f6343e5c0639cfb8301f1398c71abc9ae4a094f6f1a171b970088bb0cba77"
}
```

Layers that apply here:
- **Data access:** the build-time builder module.
- **Business logic:** the view's finding, figures, averages, comparison and drill items.
- **Frontend behaviour:** the page and its sections.

There is no server or endpoint layer.

## Steps

### Runner

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` and record the baseline. Story: US14.1.

### Data access: the seasonal-patterns builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/seasonal-patterns-module.test.ts` (6 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its file.
  - The quarters file holds every year's quarters with votes, documents and the election-year mark, sorted by year and quarter.
  - A missing column fails the build, naming the file and the column.
  - The file is under 1 MB.
  - `data-dates.json` gets the newest quarter's last day.
  - A quarter with no row in the export (a July–September with no votes) is not invented.

  Story: US14.1 (AC14.1.1).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/seasonal-patterns.ts` with its summary builder in `src/browser/dashboard-views/summaries/seasonal-patterns.ts`. Shared builder files are not edited. Story: US14.1.
- [ ] **Step 4: Refactor.** Tidy the builder module with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the file's row count and size, and compare the real figures with the board (2025's votes and documents per quarter, and the averages 149, 208, 5, 85 and 374, 253, 849, 2,967). Any difference is written down for the maintainer (FR2.3). Story: US14.1.

### Business logic: the view

- [ ] **Step 5: Red.** Write `tests/dashboard-views/seasonal-patterns.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The view has one period, so no picker is shown.
  - The chart has one column per quarter, January–March first, for the newest year with an October–December row.
  - The comparison series is the average per quarter over the years before that year's end that have a row, with its value in words; the partial newest year (2026) is left out.
  - The finding names the quarter with the most votes on average and says whether the newest full year was above or below it.
  - There are 4 key figures (busiest votes quarter, its average, busiest documents quarter, quietest votes quarter), with the right values and units.
  - A zero or missing value shows "n/a" (FR2.4).
  - The summary sentences are built from the numbers, including "fewer than usual" when the newest year is below the average.
  - The drill items for a quarter are votes and documents, each with the average.
  - The busiest quarter's drill-down opens first.
  - The chart note names the newest full year and what the partial year holds.
  - Empty data gives the empty result.
  - The data date comes from the dates file.

  Story: US14.1 (AC14.1.1).
- [ ] **Step 6: Green.** Rewrite `src/browser/dashboard-views/existing/seasonal-patterns.ts` as the main view, reading the prepared quarters file. Update its entry in `tests/dashboard-views/existing.test.ts` to the new view (or move it to the new test file), only for Seasonal patterns. Add every new text key under `dashboardViews.seasonalPatterns.*` in all 14 locale files, and remove the keys only the old view used. Story: US14.1.
- [ ] **Step 7: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US14.1.

### Frontend behaviour: the page

- [ ] **Step 8: Red.** Write `tests/public-pages/seasonal-patterns-page.test.ts` (5 tests) and `tests/dashboard-views/seasonal-patterns-page-entry.test.ts` (1 test), and record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and no "More charts" section.
  - None of the dropped charts' elements or the filters remain.
  - "More dashboards" lists Election cycle, Anomaly detection and Pre-election.
  - The locked view's list is the Seasonal patterns wording, and the old module's script and its loading line are gone.

  The page entry test checks that it mounts the main view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason.

  Story: US14.1 (AC14.1.1, AC14.1.2, AC14.1.3).
- [ ] **Step 9: Red.** Rewrite `cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js` for the new page:
  - The main chart and table, and the average column with its value.
  - Opening and closing a quarter's drill-down by keyboard.
  - No "More charts" section.
  - Axe in light and dark, and 360 px with the 4 columns and no sideways scrolling.

  It runs against the preview after a build, so its red run is recorded before Step 10 against the existing build. Story: US14.1.
- [ ] **Step 10: Green.**
  - Update `dashboards/seasonal-patterns.html` to the board: title, meta description, keywords and JSON-LD; the description; the framework section; the related list and the locked-view list. The "More charts" section, its filters and its chart containers are removed.
  - Add `src/browser/dashboard-views/pages/seasonal-patterns.ts`, and point `src/browser/main.ts`'s Seasonal patterns entry at it.
  - Delete `src/browser/dashboards/seasonal-patterns.ts`, after checking nothing else imports it.
  - Update the tests, specs and contract entries that named it or its charts (`tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-bundle-integrity.test.ts`, `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/dashboards-per-chart/csv-contracts.cy.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`, `cypress/e2e/dashboards-no-scroll.cy.js`, `cypress/e2e/dashboard-framework.cy.js`, `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json`), only where they referenced the deleted file, its data or its charts.
  - Story: US14.1 (AC14.1.3).
- [ ] **Step 11: Refactor.** Run HTMLHint on `dashboards/seasonal-patterns.html` and `npm run check:interface-text`, then tidy. Story: US14.1.

### Build, preview and the maintainer's review

- [ ] **Step 12: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US14.1.
- [ ] **Step 13: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes), then `npx cypress run --spec cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js` against the preview. Record the green run. Story: US14.1.
- [ ] **Step 14: Maintainer review (FR4.3).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US14.1 (AC14.1.4).
- [ ] **Step 15: Story records.**
  - Mark Seasonal patterns approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new files.

  Story: US14.1 (AC14.1.4).

## Story traceability

| Story | Plan steps |
|---|---|
| US14.1 AC14.1.1 | 2–8, 10, 12, 13 |
| US14.1 AC14.1.2 | 8 (the locked view stays the gate's) |
| US14.1 AC14.1.3 | 8–10 (no kept chart; dropped charts removed) |
| US14.1 AC14.1.4 | 14, 15 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/seasonal-patterns.ts`, `src/browser/dashboard-views/summaries/seasonal-patterns.ts` |
| modify | `src/browser/dashboard-views/existing/seasonal-patterns.ts` |
| create | `src/browser/dashboard-views/pages/seasonal-patterns.ts` |
| modify | `dashboards/seasonal-patterns.html`, `src/browser/main.ts` (Seasonal patterns entry only), `src/browser/i18n/locales/*.json` (14) |
| delete | `src/browser/dashboards/seasonal-patterns.ts` |
| modify | tests, specs and contract entries that referenced the deleted file, its data or charts (only those references); `tests/dashboard-views/existing.test.ts` (Seasonal patterns entry); `tests/public-pages/dashboard-pages-hooks.json` (Seasonal patterns entry) |
| create | `tests/dashboard-summaries/seasonal-patterns-module.test.ts`, `tests/dashboard-views/seasonal-patterns.test.ts`, `tests/dashboard-views/seasonal-patterns-page-entry.test.ts`, `tests/public-pages/seasonal-patterns-page.test.ts` |
| modify | `cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Seasonal patterns status only) |
| generated | `cia-data/summaries/seasonal-quarters.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] The story's "average activity per quarter against the newest year" is the board's 2025 against the average since 2002, because AC14.1.1 builds the content as settled in the board review.
- [assumption] The key figures and the chart follow the newest full year (2025), not 2026, which holds January–June only, as drawn.
- [assumption] "Open every quarter since 2002" links to the full prepared quarters export (the framework's one link), as on Pre-election and Election cycle.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content, because the old ones describe the removed charts ("Seasonal Activity Patterns (2002-2025)" with Z-score anomaly detection); the title in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 14) is the dashboard's approval (FR4.3).
- The four open points above are settled at plan approval.
