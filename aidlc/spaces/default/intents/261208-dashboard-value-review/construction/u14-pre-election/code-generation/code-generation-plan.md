# Code Generation Plan: U14 Pre-election (u14-pre-election)

## Summary

- Builds: the Pre-election dashboard as drawn on its refined board. It gets a summary, 4 key figures, a column chart of each election autumn (October–December of 2002, 2006, 2010, 2014, 2018 and 2022) with a narrow column for a usual autumn, a Votes/Documents switch, and a drill-down to "that autumn against a usual one". The one kept "More charts" chart becomes a framework view; the other old charts, the hard-coded status cards and the old module are removed.
- Touches: a new builder module, the main view (`src/browser/dashboard-views/existing/pre-election.ts`, rewritten), 1 new chart view, a page entry, `dashboards/pre-election.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/pre-election.ts`
- Tests: about 28 new Vitest tests in 5 files, plus the Pre-election Cypress spec rewritten; the maintainer approves the dashboard on the local preview

## Scope

**Story:** US13.1 (AC13.1.1–AC13.1.4). Requirements FR4.1, FR4.2, FR4.3, FR2.3 and FR5.1, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Pre-election board, `inception/refined-mockups/canvas/project/PreElection.dc.html`. The approved content row is in `mockups.md`.

**Components:**
- DashboardViews: the main view, plus one view for the kept chart.
- DashboardDataBuilder: a new `pre-election` module.
- LegacyChartModules: the old Pre-election module is deleted.
- DashboardAccessGate: unchanged, because Pre-election is already a subscriber dashboard (container `pre-election-dashboard` is kept).

### What the board shows

- **Name and description:** "Pre-election". The one-line description is "How the Riksdag works in the autumn of an election year, compared with other autumns." It is a new page-only text key; the hub's sentence is unchanged.
- **"In short":** sentences built from the numbers:
  1. Since the first election autumn of the newest unbroken run below a usual autumn (2014), votes in election autumns have been far below usual, with the newest one against usual ("31 in 2022 against 93").
  2. Documents against usual in the same autumn: "Documents hold up better" when their fall is smaller than the votes' fall (−14 % against −67 % in 2022); otherwise a plain sentence with both changes.
  3. "The autumn of 2026 is not in the data yet." while the newest election year has no October–December row.
  4. "Pick an election to see how its autumn compared."
- **Key figures (4), for the newest election autumn in the data (2022):**
  - Votes in October–December 2022 (31).
  - Votes in a usual October–December (93).
  - 2022 against a usual autumn (−67 %).
  - Members present for votes in autumn 2022 (85 %, see the precision note under Data).
- **Data date:** the end of 2025 (31 December 2025), the newest October–December in the data, from `data-dates.json`. The chart note adds "October–December 2026 is not in the data yet.", as drawn.
- **Main chart:** one wide column per election autumn since 2002, with a narrow column for a usual autumn and its value in words ("usual 93"). The finding is computed ("Since 2014, election autumns have brought far fewer votes than usual").
- **Votes / Documents switch:** the board's "Measure" picker. With Documents picked, the columns are documents per election autumn against a usual autumn's 2,964, and the finding and summary speak of documents. See open point 1.
- **Drill-down:** picking an autumn lists "that autumn in figures": votes (with its change against usual), documents, attendance and "How unusual". The newest autumn (2022) opens first, as drawn. "Open every autumn since 2002" links to the full prepared export of every October–December since 2002.
- **More charts:** one kept chart becomes a framework view in its own section, with the board's question as title: "What happens in the last year before an election?": votes per quarter in each election year, one line per election year, with documents in its table. See open point 3.
- **Dropped charts:** the four status cards, the Q4 timeline, the election comparison, the deviation radar, the party trends, the year-on-year waterfall and the warning matrix are removed (AC13.1.4).
- **AC13.1.2 (closest votes of autumn 2025):** the refined board no longer draws it; the maintainer settled its replacement (election autumns against a usual autumn) in the board review. Nothing is built for it.
- **More dashboards:** Election cycle, Seasonal patterns and Parties, as on the board, using the site's hub names.
- **Locked view:** the "what you get" list on this page is rewritten for Pre-election. For example: "Each election autumn since 2002 against a usual autumn" and "That autumn in figures: votes, documents, attendance and how unusual it was".

### Data

- **Autumn figures:** `cia-data/pre-election/view_riksdagen_q4_election_year_comparison_sample.csv` (8 KB, one October–December row per year, 2002–2025). Columns used: `year`, `is_election_year`, `total_ballots`, `documents_produced`, `attendance_rate`, `baseline_ballots`, `baseline_docs`, `ballot_percent_change`, `doc_percent_change` and `activity_classification`. Every board value matches this file:
  - Votes 89, 63, 96, 25, 49, 31; documents 3,268, 2,509, 3,343, 3,131, 3,068, 2,538; attendance 89, 84, 91, 87, 93, 85 % once rounded.
  - "Usual autumn" is `baseline_ballots` (93.2), the mean of the 18 October–December quarters of non-election years 2003–2025. Usual documents is `baseline_docs` (2,964).
  - "How unusual" is `activity_classification` (NORMAL, ELEVATED, NOTABLE).
- **Quarters of election years:** `cia-data/seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv` (`year`, `quarter`, `is_election_year`, `total_ballots`, `documents_produced`), 2002 Q4 to 2026 Q2.

  The builder module writes:
  - `pre-election-autumns.csv`: year, election year (yes/no), votes, documents, attendance, usual votes, usual documents, votes change %, documents change %, how unusual. Every year 2002–2025, so the export link holds every autumn; the chart uses the election years. Feeds the main chart, the switch, the key figures, the summary and the drill-down.
  - `pre-election-quarters.csv`: year, quarter, votes, documents, for election years only. Feeds the "last year before an election" view.

  Every prepared file is checked against the 1 MB limit and dated in `data-dates.json` (U1): the autumns file with the newest October–December (2025-12-31), the quarters file with its newest quarter (2026-06-30). Columns are checked with `requireColumns` (U1).
- **Precision:** attendance is shown with the framework's one decimal (85.2 %), as on Election cycle, where the board shows "85 %".
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently. The open points below are the ones known now.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **The Votes / Documents switch.** The framework has no measure switch; a view only has a period picker, whose visible label is the shared word "Period". The plan builds the switch as the view's two picker choices ("Votes", "Documents") and adds one optional field to the shared view type so a view can name its picker ("Measure"), with the shared renderer using it when set. This is a small change to two shared framework files (`src/browser/dashboard-framework/types.ts` and `render.ts`); every other dashboard keeps "Period". The alternatives are to leave the label as "Period" (no shared change, but wrong for this page), or to drop the switch and show votes only.
2. **"How unusual" labels.** They are the source's own classification and are not in order of size: 2018 (−47 %) is "Notable" while 2014 (−73 %) and 2022 (−67 %) are "Elevated". The plan shows them as they are, as drawn, with a one-line note that the label comes from the data's own classification.
3. **The last year before an election.** The quarterly export has no July–September row in any election year, and 2002 has only October–December. The plan draws January–March, April–June and October–December, with July–September as a gap and the note saying so; 2002 shows one point. It includes 2026 (January–June), so the 2026 run-up is visible. It draws votes; documents are in its table, as on Election cycle's "terms" view. The board says "Votes and documents per quarter".
4. **Usual autumn.** "Usual" is the mean of non-election autumns 2003–2025 (93 votes), as the data defines it, not of every autumn (84.6). The chart note says "a usual autumn: the average October–December of years without an election, 2003–2025".

### Boundaries

Only the Pre-election page, its views, its builder module, its old module and its locale keys change, plus the two shared framework lines of open point 1 if approved.

**Shared files:** `main.ts` changes only on its Pre-election line: the loader switches from the old module to the framework page entry. `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` change only if their Pre-election entries served the deleted module alone.

**Election cycle:** its dashboard (U13) and its "More dashboards" link to Pre-election are unchanged.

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
- **Business logic:** the views' findings, figures, comparison, switch and drill items.
- **Frontend behaviour:** the page and its sections.

There is no server or endpoint layer.

## Steps

### Runner

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` and record the baseline. Story: US13.1.

### Data access: the pre-election builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/pre-election-module.test.ts` (7 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - The autumns file holds every year's votes, documents, attendance, usual values, changes and how unusual, sorted by year, with the election years marked.
  - The quarters file holds election years only, sorted by year and quarter.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the newest October–December for the autumns file and the newest quarter for the quarters file.
  - An election year with no October–December row (2026) is not invented in the autumns file.

  Story: US13.1 (AC13.1.1).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/pre-election.ts` with its summary builders in `src/browser/dashboard-views/summaries/pre-election.ts`. Shared builder files are not edited. Story: US13.1.
- [ ] **Step 4: Refactor.** Tidy the builder module with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the real figures with the board (the six autumns' votes, documents, attendance and labels; usual 93; −67 %). Any difference is written down for the maintainer (FR2.3). Story: US13.1.

### Business logic: the views

- [ ] **Step 5: Red.** Write `tests/dashboard-views/pre-election.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The picker choices are Votes and Documents, Votes by default, and the picker is named "Measure" (open point 1).
  - The chart has one column per election autumn, oldest first, labelled by year.
  - The comparison series is a usual autumn, with its value in words.
  - With Documents picked, the columns and comparison are documents.
  - The finding names the first year of the newest unbroken run below usual.
  - There are 4 key figures for the newest election autumn, with the right values and units.
  - A zero or missing value shows "n/a" (FR2.4).
  - The summary sentences are built from the numbers, including "not in the data yet" for an election year with no autumn row.
  - The drill items for an autumn are votes with its change, documents, attendance and how unusual.
  - The newest autumn's drill-down opens first.
  - A missing measure gives the empty result.
  - The data date comes from the dates file.

  Story: US13.1 (AC13.1.1).
- [ ] **Step 6: Red.** Write `tests/dashboard-views/pre-election-more-charts.test.ts` (4 tests) and record the failing output:
  - One series per election year, quarters in order, with a missing quarter as a gap.
  - The table lists votes and documents per quarter.
  - The title is the board's question.
  - Empty data gives the empty result.

  Story: US13.1 (AC13.1.4).
- [ ] **Step 7: Green.** Rewrite `src/browser/dashboard-views/existing/pre-election.ts` as the main view, and add `pre-election-quarters.ts` beside it. If open point 1 is approved, add the optional picker-name field to `src/browser/dashboard-framework/types.ts` and use it in `render.ts`, with a framework test that a view without it still shows "Period". Add every new text key under `dashboardViews.preElection.*` and `dashboardViews.preElectionQuarters.*` in all 14 locale files. Story: US13.1.
- [ ] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US13.1.

### Frontend behaviour: the page

- [ ] **Step 9: Red.** Write `tests/public-pages/pre-election-page.test.ts` (6 tests) and `tests/dashboard-views/pre-election-page-entry.test.ts` (2 tests), and record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and 1 "More charts" section with a question title.
  - None of the dropped charts' elements or the status cards remain.
  - "More dashboards" lists Election cycle, Seasonal patterns and Parties.
  - The locked view's list is the Pre-election wording.
  - The old module's script and its loading line are gone.

  The page entry tests check that it mounts the main view and the chart view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason.

  Story: US13.1 (AC13.1.1, AC13.1.3, AC13.1.4).
- [ ] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/pre-election.cy.js` for the new page:
  - The main chart and table, and the usual-autumn column with its value.
  - The Votes / Documents switch.
  - Opening and closing an autumn's drill-down by keyboard.
  - The "More charts" view.
  - Axe in light and dark, and 360 px with the 6 columns and no sideways scrolling.

  It runs against the preview after a build, so its red run is recorded before Step 11 against the existing build. Story: US13.1.
- [ ] **Step 11: Green.**
  - Update `dashboards/pre-election.html` to the board: title, meta description, keywords and JSON-LD; the description; the framework section; the view section; the related list and the locked-view list.
  - Add `src/browser/dashboard-views/pages/pre-election.ts`, and point `src/browser/main.ts`'s Pre-election entry at it.
  - Delete `src/browser/dashboards/pre-election.ts`, after checking nothing else imports it.
  - Update the tests, specs and contract entries that named it or its charts (`tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-views/existing.test.ts`, `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`, `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json`), only where they referenced the deleted file, its data or its charts.
  - Story: US13.1 (AC13.1.4).
- [ ] **Step 12: Refactor.** Run HTMLHint on `dashboards/pre-election.html` and `npm run check:interface-text`, then tidy. Story: US13.1.

### Build, preview and the maintainer's review

- [ ] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US13.1.
- [ ] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes), then `npx cypress run --spec cypress/e2e/dashboards-per-chart/pre-election.cy.js` against the preview. Record the green run. Story: US13.1.
- [ ] **Step 15: Maintainer review (FR4.3).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US13.1.
- [ ] **Step 16: Story records.**
  - Mark Pre-election approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new files.

  Story: US13.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US13.1 AC13.1.1 | 2–5, 7–9, 11, 13, 14 |
| US13.1 AC13.1.2 | settled by the refined board (no build step) |
| US13.1 AC13.1.3 | 9 (the locked view stays the gate's) |
| US13.1 AC13.1.4 | 6, 7, 9, 11, 15, 16 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/pre-election.ts`, `src/browser/dashboard-views/summaries/pre-election.ts` |
| modify | `src/browser/dashboard-views/existing/pre-election.ts` |
| create | `src/browser/dashboard-views/existing/pre-election-quarters.ts`, `src/browser/dashboard-views/pages/pre-election.ts` |
| modify | `dashboards/pre-election.html`, `src/browser/main.ts` (Pre-election entry only), `src/browser/i18n/locales/*.json` (14) |
| modify (if open point 1 is approved) | `src/browser/dashboard-framework/types.ts`, `src/browser/dashboard-framework/render.ts`, with a framework test |
| delete | `src/browser/dashboards/pre-election.ts` |
| modify | tests, specs and contract entries that referenced the deleted file, its data or charts (only those references); `tests/public-pages/dashboard-pages-hooks.json` (Pre-election entry) |
| create | `tests/dashboard-summaries/pre-election-module.test.ts`, `tests/dashboard-views/pre-election.test.ts`, `tests/dashboard-views/pre-election-more-charts.test.ts`, `tests/dashboard-views/pre-election-page-entry.test.ts`, `tests/public-pages/pre-election-page.test.ts` |
| modify | `cypress/e2e/dashboards-per-chart/pre-election.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Pre-election status only) |
| generated | `cia-data/summaries/pre-election-*.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] The board's years (election autumns since 2002) settle the story's "since 2005", because AC13.1.1 builds the content as settled in the board review.
- [assumption] The key figures follow the newest election autumn (2022), not the picked one, as drawn; the drill-down gives the picked autumn's figures.
- [assumption] "Open every autumn since 2002" links to the full prepared autumns export (the framework's one link), as on Committees and Election cycle.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content, because the old ones describe the removed charts ("Pre-Election Monitoring Dashboard (Q4 2023-2025)"); the title in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3).
- The four open points above are settled at plan approval.
