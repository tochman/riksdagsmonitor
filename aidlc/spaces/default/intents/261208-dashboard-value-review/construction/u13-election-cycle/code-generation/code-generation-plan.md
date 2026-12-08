# Code Generation Plan: U13 Election cycle (u13-election-cycle)

## Summary

- Builds: the Election cycle dashboard as drawn on its refined board. It gets a summary, 4 key figures, a column chart of the four years of the term with a narrow column for the same year last term, and a drill-down to "the year in figures". The 2 kept "More charts" become framework views; the other 5 old charts and the old module are removed.
- Touches: a new builder module, a main view (`src/browser/dashboard-views/existing/election-cycle.ts`, extended), 2 new chart views, a page entry, `dashboards/election-cycle.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/election-cycle.ts`
- Tests: about 32 new Vitest tests in 5 files, plus the Election cycle Cypress spec rewritten; the maintainer approves the dashboard on the local preview

## Scope

**Story:** US12.1 (AC12.1.1–AC12.1.4). Requirements FR4.1, FR4.2, FR4.3 and FR5.1, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Election cycle board, `inception/refined-mockups/canvas/project/ElectionCycle.dc.html` on https://claude.ai/artifact/CLUSVDPMGCQgAQPnD2YGLq. The approved content row is `mockups.md` row 10.

**Components:**
- DashboardViews: the main view, plus one view per kept chart.
- DashboardDataBuilder: a new `election-cycle` module.
- LegacyChartModules: the old Election cycle module is deleted.
- DashboardAccessGate: unchanged, because Election cycle is already a subscriber dashboard.

### What the board shows

- **Name and description:** "Election cycle". The one-line description is "How the Riksdag's work rises and falls over the four years between elections." It is a new page-only text key; the hub's own sentence (`dashboardHub.shows.electionCycle`) is unchanged, because hub changes are out of scope.
- **"In short":** three sentences built from the numbers:
  1. Votes in each full year of the picked year's term, from the first year to the picked year, against the same years of the last term.
  2. Documents in the picked year, and the last year with more.
  3. "Pick a year to compare it with last term."
- **Key figures (4), for the picked year:**
  - Votes in the picked year, with its year of the term ("the third year of the term").
  - Documents in the picked year.
  - Members present for votes in the picked year, as a percentage.
  - Votes in the same year of the last term (see open point 1).
- **Data date:** one date, the end of the newest quarter in the data (30 June 2026), from `data-dates.json`. The chart note says the newest year holds January–June only, as drawn.
- **Main chart:** votes in the chamber per year of the term, as wide columns (this term) with a narrow comparison column for the same year last term and its value in words. Picking 2025 shows 2023–2026 against 2019–2022. A year counts in the term it starts in, as the existing view does. The finding is computed: whether votes rose each full year of the term, and whether they stayed below the last term (the board's sentence for 2025).
- **Drill-down:** picking a year lists "the year in figures": votes (with the last term's value), documents, motions, government bills and attendance. "Open every year since 2002" links to the full yearly export.
- **More charts:** the 2 kept charts become framework views, each in its own section with a question as its title:
  - "How does each party behave through the term?": winning share per party, half-year by half-year.
  - "Is this term like the ones before?": votes and documents per year of the term, one line per term, since 2002.
- **Dropped charts:** the cycle timeline, decision heatmap, risk forecast, temporal trends and party tier charts are removed (AC12.1.3).
- **More dashboards:** Pre-election, Seasonal patterns and Anomaly detection, as on the board.
- **Locked view:** the "what you get" list on this page is rewritten for Election cycle. For example: "Each year of the term against the same year last term" and "The year in figures: votes, documents, motions, bills and attendance".

### Data

- **Yearly figures:** `cia-data/election-cycle/view_election_cycle_comparative_analysis_sample.csv` (5 KB, 2002–2026). Columns used: `year`, `total_ballots`, `documents_produced`, `motions_filed`, `proposals_filed` and `attendance_rate`. Every board value for 2019–2026 matches this file.
- **Newest date:** `cia-data/seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv`: the newest year and quarter (2026 Q2) give the data date, 30 June 2026. Its two 2026 quarters add up to the 455 votes of 2026.
- **Winning share per party:** `cia-data/party/distribution_party_effectiveness_trends.csv` (`party, year, quarter, avg_win_rate`), quarterly, 2023 Q3 to 2026 Q2.

  The builder module writes:
  - `election-cycle-years.csv`: year, votes, documents, motions, government bills, attendance. Feeds the main chart, the comparison, the key figures, the drill-down and the "terms" view.
  - `election-cycle-party-halves.csv`: party, year, half, winning share. Feeds the "parties through the term" view.

  Every prepared file is checked against the 1 MB limit and dated in `data-dates.json` (U1): both with the newest-quarter date. Columns are checked with `requireColumns` (U1).
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3, AC1.6.3), never changed silently. The open points below are the ones known now.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **Fourth key figure.** The board shows "684: Votes in 2022, year 4 of the last term" next to 2025 figures. The same year last term for 2025 is 2021 (557), which the chart already shows. The plan builds "Votes in the same year of the last term" (557 for 2025), so the figure follows the picked year. The alternative is the last term's busiest year (684 in 2022).
2. **Winning share by half-year.** The export has it only per quarter, and only from 2023 Q3 (this term). A half-year value is the plain mean of its two quarters, because the export has no vote counts to weight by. The chart covers this term only, and the note says so. It also has odd values (MP and V at 0 % in 2025 Q3), which are shown as they are.
3. **Attendance last term.** Attendance was 31.6 % in 2020 and 23.5 % in 2021 (pandemic pairing). The drill-down shows attendance for the picked year only, so these appear only when a year of the last term is picked. When they do, a note names the pandemic.
4. **The first term since 2002.** The yearly export starts in 2002, which has only 89 votes. In the "terms" view the 1998–2002 term shows only its last year, as a partial line, and the note says so.
5. **2019 and 2020 votes.** A second export (`voting/distribution_annual_ballots.csv`) has 466 and 428 where the board and the yearly file have 461 and 426. The plan uses the yearly file, which matches the board.

### Boundaries

Only the Election cycle page, its views, its builder module, its old module and its locale keys change.

**Shared files:** none are edited. `main.ts` changes only on its Election cycle line: the loader switches from the old module to the framework page entry.

**Pre-election:** its dashboard (U14) keeps its own view and files.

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
- **Business logic:** the views' findings, figures, comparison and drill items.
- **Frontend behaviour:** the page and its sections.

There is no server or endpoint layer.

## Steps

### Runner

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` and record the baseline. Story: US12.1.

### Data access: the election-cycle builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/election-cycle-module.test.ts` (7 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - The years file holds votes, documents, motions, government bills and attendance per year, sorted by year.
  - The party file holds the mean winning share of each half-year's quarters per party.
  - A half-year with one quarter is kept, marked as one quarter.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the end of the newest quarter in the quarterly activity export for both files.

  Story: US12.1 (AC12.1.1).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/election-cycle.ts` with its summary builders in `src/browser/dashboard-views/summaries/election-cycle.ts`. Shared files are not edited. Story: US12.1.
- [ ] **Step 4: Refactor.** Tidy the builder module with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the real figures with the board: 390, 423, 452 and 455 votes against 461, 426, 557 and 684; 4,617 documents; 85 % attendance in 2025. Any difference is written down for the maintainer (FR2.3). Story: US12.1.

### Business logic: the views

- [ ] **Step 5: Red.** Write `tests/dashboard-views/election-cycle.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The periods are the years with data, newest first, and the default is the newest full year.
  - The chart has the 4 years of the picked year's term, labelled "Year 1 (2023)" and so on, with the newest part year marked.
  - The comparison series is the same year of the last term, as a gap when that year has no data.
  - The finding says whether votes rose each full year and whether they stayed below the last term.
  - There are 4 key figures with the right values and units.
  - A zero or missing value shows "n/a" (FR2.4).
  - The summary has 3 sentences built from the numbers.
  - The drill items for a year are votes (with last term's value), documents, motions, government bills and attendance.
  - A year of the last term with pandemic attendance gets the note.
  - A missing period gives the empty result.
  - The table lists the 4 years with both terms' values.
  - The data date comes from the dates file.

  Story: US12.1 (AC12.1.1).
- [ ] **Step 6: Red.** Write `tests/dashboard-views/election-cycle-more-charts.test.ts` (6 tests) and record the failing output:
  - **Parties through the term:** one series per party, half-years in order, with a missing half-year as a gap.
  - **Terms:** one series per term, year 1 to year 4, with the partial first term marked.
  - **Titles:** each view's title is the board's question.
  - **Empty data:** each view gives the empty result.

  Story: US12.1 (AC12.1.3).
- [ ] **Step 7: Green.** Extend `src/browser/dashboard-views/existing/election-cycle.ts` into the main view, and add `election-cycle-parties.ts` and `election-cycle-terms.ts` beside it. Add every new text key under `dashboardViews.electionCycle.*` in all 14 locale files. Story: US12.1.
- [ ] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US12.1.

### Frontend behaviour: the page

- [ ] **Step 9: Red.** Write `tests/public-pages/election-cycle-page.test.ts` (6 tests) and `tests/dashboard-views/election-cycle-page-entry.test.ts` (3 tests), and record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and 2 "More charts" sections with question titles.
  - None of the 5 dropped charts' elements or filters remain.
  - "More dashboards" lists Pre-election, Seasonal patterns and Anomaly detection.
  - The locked view's list is the Election cycle wording.
  - The old module's script and its loading line are gone.

  The page entry tests check that it mounts the main view and both chart views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason.

  Story: US12.1 (AC12.1.1–AC12.1.3).
- [ ] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/election-cycle.cy.js` for the new page:
  - The main chart and table, and the comparison column with its value.
  - Opening and closing a year's drill-down by keyboard, with the year in figures listed.
  - Both "More charts" views.
  - Axe in light and dark, and 360 px with the 4 columns and no sideways scrolling.

  It runs against the preview after a build, so its red run is recorded before Step 11 against the existing build. Story: US12.1.
- [ ] **Step 11: Green.**
  - Update `dashboards/election-cycle.html` to the board: the description, the framework section, the 2 view sections, the related list and the locked-view list.
  - Add `src/browser/dashboard-views/pages/election-cycle.ts`, and point `src/browser/main.ts`'s Election cycle entry at it.
  - Delete `src/browser/dashboards/election-cycle.ts`, after checking nothing else imports it.
  - Update the tests and specs that named it or its charts (`tests/cache-eviction.test.ts`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-gate-offer.test.ts`, `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-no-scroll.cy.js`), only where they referenced the deleted file or charts.
  - Story: US12.1 (AC12.1.3).
- [ ] **Step 12: Refactor.** Run HTMLHint on `dashboards/election-cycle.html` and `npm run check:interface-text`, then tidy. Story: US12.1.

### Build, preview and the maintainer's review

- [ ] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US12.1.
- [ ] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes), then `npx cypress run --spec cypress/e2e/dashboards-per-chart/election-cycle.cy.js` against the preview. Record the green run. Story: US12.1.
- [ ] **Step 15: Maintainer review (FR4.3, AC12.1.4).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US12.1.
- [ ] **Step 16: Story records.**
  - Mark Election cycle approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved (AC1.6.2).
  - Update the `@module` headers of the new files.

  Story: US12.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US12.1 AC12.1.1 | 2–5, 7–9, 11, 13, 14 |
| US12.1 AC12.1.2 | 9 (the locked view stays the gate's) |
| US12.1 AC12.1.3 | 6, 7, 9, 11 |
| US12.1 AC12.1.4 | 15, 16 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/election-cycle.ts`, `src/browser/dashboard-views/summaries/election-cycle.ts` |
| modify | `src/browser/dashboard-views/existing/election-cycle.ts` |
| create | `src/browser/dashboard-views/existing/election-cycle-parties.ts`, `election-cycle-terms.ts`, `src/browser/dashboard-views/pages/election-cycle.ts` |
| modify | `dashboards/election-cycle.html`, `src/browser/main.ts` (Election cycle entry only), `src/browser/i18n/locales/*.json` (14) |
| delete | `src/browser/dashboards/election-cycle.ts` |
| modify | tests and specs that referenced the deleted file or charts (only those references); `tests/public-pages/dashboard-pages-hooks.json` (Election cycle entry) |
| create | `tests/dashboard-summaries/election-cycle-module.test.ts`, `tests/dashboard-views/election-cycle.test.ts`, `tests/dashboard-views/election-cycle-more-charts.test.ts`, `tests/dashboard-views/election-cycle-page-entry.test.ts`, `tests/public-pages/election-cycle-page.test.ts` |
| modify | `cypress/e2e/dashboards-per-chart/election-cycle.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Election cycle status only) |
| generated | `cia-data/summaries/election-cycle-*.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] A year counts in the term it starts in, as the existing view does: 2023–2026 is this term and 2019–2022 the last.
- [assumption] The default year is the newest full year (2025), as drawn; 2026 can be picked and is marked January–June only.
- [assumption] "Open every year since 2002" links to the full yearly export (the framework's one link), as the Committees dashboard does.
- [assumption] The page title, meta description and keywords are rewritten for the new content in all 14 languages, because the old ones describe the removed charts ("Election Cycle Intelligence (1994-2034)").
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3). It comes to the person even though checkpoints run automatically.
- The five open points above are settled at plan approval.
