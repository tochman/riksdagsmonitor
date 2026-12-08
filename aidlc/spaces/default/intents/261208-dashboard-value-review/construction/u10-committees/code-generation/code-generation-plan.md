# Code Generation Plan: U10 Committees (u10-committees)

## Summary

- Builds: the Committees dashboard as drawn on its refined board. It gets a summary, 4 key figures, a comparison bar four years back, and a drill-down to each committee's 5 newest decided reports. The 2 kept "More charts" become framework views; the other 5 old charts and the old module are removed.
- Touches: a new builder module and a main view (`src/browser/dashboard-views/existing/committees.ts`, extended), 2 new chart views, `dashboards/committees.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/committees-dashboard.ts` and `scripts/committees-dashboard*`
- Tests: about 35 new Vitest tests in 5 files, plus the Committees Cypress spec rewritten; the maintainer approves the dashboard on the local preview

## Scope

**Story:** US9.1 (AC9.1.1–AC9.1.4). Requirements FR4.1, FR4.2, FR4.3 and FR5.1, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Committees board, `inception/refined-mockups/canvas/project/Committees.dc.html` on https://claude.ai/artifact/CLUSVDPMGCQgAQPnD2YGLq. The approved content row is `mockups.md` row 7.

**Components:**
- DashboardViews: the main view, plus one view per kept chart.
- DashboardDataBuilder: a new `committees` module.
- LegacyChartModules: the old Committees module is deleted.
- DashboardAccessGate: unchanged, because Committees is already a subscriber dashboard.

### What the board shows

- **Name and description:** "Committees". The one-line description is "What each committee handles, and how the chamber decides on its reports." It is a new page-only text key; the hub's own sentence (`dashboardHub.shows.committees`) is unchanged, because hub changes are out of scope.
- **"In short":** three sentences built from the numbers:
  1. The busiest committee and its count, against four years earlier.
  2. How many committees fell and which rose.
  3. That the chamber backed the committee in nearly every decision, and the share settled by a vote.
- **Key figures (4), for the picked year:**
  - Documents of the busiest committee.
  - Committee reports the chamber decided.
  - Decisions settled by a vote rather than acclamation, as a percentage.
  - The largest fall in a committee's documents since four years earlier, as a percentage.
- **Data dates:**
  - "Data as of" for the figures is the newest decision date (the board has 28 May 2026).
  - The chart's data date is the end of its newest full year (the board has 2025).
  - Both come from `data-dates.json`.
- **Main chart:** documents each committee handled in the picked year (2025, 2024, 2023 and so on), as thick bars. A thin comparison bar shows the same committee four years earlier (2025 against 2021 on the board), with "was N" in words. The chart shows the top 10 of the 16 committees, and the table lists all 16. The finding is the sentence drawn on the board.
- **Drill-down:**
  - **Rows:** picking a committee lists its 5 newest reports the chamber has decided. Each row shows the report title with its id, then the decision date and how it was decided ("by acclamation" or "by vote", and whether the committee's proposal won).
  - **Links:** each title links to the Riksdag's page for that report (AC1.2.5). "Open every report from this committee" links to the Riksdag's list for the committee.
  - **No reports:** a committee with no decided reports shows the empty state.
- **More charts:** the 2 kept charts become framework views, each in its own section with a question as its title:
  - "How much does each committee deliver, year by year?": reports per committee since 2002.
  - "When are committees busiest?": reports per committee by quarter.
- **Dropped charts:** the network diagram, productivity matrix, committee comparison, decision effectiveness and the old seasonal chart are removed (AC9.1.3).
- **More dashboards:** Committee workload, Ministers and Close votes, as on the board.
- **Locked view:** the "what you get" list on this page is rewritten for Committees, as U1 left for each dashboard. For example: "The busiest committees, against four years earlier" and "The newest reports behind a committee, and how they were decided".

### Data

- **Committee documents:** `cia-data/distribution_annual_committee_documents.csv` (`year, committee, doc_count`).
- **Committee decisions:** `cia-data/view_riksdagen_committee_decisions.csv` (11 MB; never loaded in the browser). It is read at build time by the new builder module. Columns used:
  - `embedded_id_id` (document id, for example HC01SoU37), `title`, `committee_report`, `rm`, `org` and `created_date`.
  - `decision_type` (`acklamation` or a vote) and `winner` (`utskottet` = the committee's proposal won).
  - `committee_proposal_url_xml`.

  The builder module writes:
  - `committees-documents.csv`: committee, year, documents. Feeds the main chart, the comparison and the year-by-year view.
  - `committees-decisions.csv`: year, reports decided, decisions, decided by vote. Feeds the key figures.
  - `committees-quarters.csv`: committee, year, quarter, reports. Feeds the "busiest" view.
  - `committees-latest.csv`: committee, report id, title, date, how decided, committee won, link. Gives the 5 newest per committee and feeds the drill-down.

  Every prepared file is checked against the 1 MB limit and dated in `data-dates.json` (U1). Columns are checked with `requireColumns` (U1).
- **Figures:** the board's figures came from these exports during design. If a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3, AC1.6.3), never changed silently.

### Boundaries

Only the Committees page, its views, its builder module, its old module and its locale keys change.

**Shared files:** none are edited. `main.ts` changes only on its Committees line: the loader switches from the old module to the framework views.

**Committee workload:** the free dashboard (U7) keeps its own view and files.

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

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` and record the baseline. Story: US9.1.

### Data access: the committees builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/committees-module.test.ts` (8 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 4 files.
  - Documents per committee and year are summed correctly.
  - Reports decided, decisions and the share decided by vote per year are counted from `decision_type`.
  - The latest file holds the 5 newest decided reports per committee, newest first, with how each was decided and whether the committee won.
  - Each latest row's link is built from `embedded_id_id`.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the newest decision date for the decisions and latest files, and the newest full year for the documents and quarters files.

  Story: US9.1 (AC9.1.1).
- [x] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/committees.ts` with its summary builders in `src/browser/dashboard-views/summaries/committees.ts`. Shared files are not edited. Story: US9.1.
- [x] **Step 4: Refactor.** Tidy the builder module with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the 4 files' row counts and sizes, and compare the real figures with the board: SoU 557 against 617, 338 reports, 16 %, and SoU −38 %. Any difference is written down for the maintainer (FR2.3). Story: US9.1.

### Business logic: the views

- [x] **Step 5: Red.** Write `tests/dashboard-views/committees.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The periods are the years with data, newest first.
  - The finding names the busiest committee.
  - There are 4 key figures with the right values and units.
  - A zero denominator shows "n/a" (FR2.4).
  - The summary has 3 sentences built from the numbers.
  - The comparison series is the same committee four years earlier, as a gap when that year has no data.
  - The chart shows the top 10 and the table all 16.
  - The drill title and items come from the latest file, with the link only when the row has one.
  - A committee with no reports gets the empty drill state with its reason.
  - A missing period gives the empty result.
  - The data dates come from the dates file.

  Story: US9.1 (AC9.1.1).
- [x] **Step 6: Red.** Write `tests/dashboard-views/committees-more-charts.test.ts` (6 tests) and record the failing output:
  - **Year by year:** one series per committee, years since 2002, with a missing year as a gap.
  - **By quarter:** reports per committee for each quarter of the picked year.
  - **Titles:** each view's title is the board's question.
  - **Empty data:** each view gives the empty result.

  Story: US9.1 (AC9.1.3).
- [x] **Step 7: Green.** Extend `src/browser/dashboard-views/existing/committees.ts` into the main view, and add `committees-yearly.ts` and `committees-quarters.ts` beside it. Add every new text key under `dashboardViews.committees.*` in all 14 locale files. Story: US9.1.
- [x] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US9.1.

### Frontend behaviour: the page

- [x] **Step 9: Red.** Extend `tests/public-pages/dashboard-pages-direction-a.test.ts` (or a new `tests/public-pages/committees-page.test.ts`, 6 tests) and record the failing output. The tests check:
  - The page has the board's description.
  - It has the framework section and 2 "More charts" sections with question titles.
  - None of the 5 dropped charts' elements remain.
  - "More dashboards" lists Committee workload, Ministers and Close votes.
  - The locked view's list is the Committees wording.
  - The old module's script and its "Updated: Loading..." line are gone.

  The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason.

  Story: US9.1 (AC9.1.1–AC9.1.3).
- [x] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/committees.cy.js` for the new page:
  - The main chart and table, and the comparison bar with "was N".
  - Opening and closing a committee's drill-down by keyboard, with the newest reports listed.
  - Both "More charts" views.
  - Axe in light and dark, and 360 px.

  It runs against the preview after a build, so its red run is recorded at Step 14. Story: US9.1.
- [x] **Step 11: Green.**
  - Update `dashboards/committees.html` to the board: the description, the framework section, the 2 view sections, the related list and the locked-view list.
  - Point `src/browser/main.ts`'s Committees entry at the framework views.
  - Delete `src/browser/dashboards/committees-dashboard.ts`, `scripts/committees-dashboard.ts` and `scripts/committees-dashboard/`, after checking nothing else imports them.
  - Update the tests that named them (`tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-views/existing.test.ts`, `scripts/strip-in-method-comments.ts`) only where they referenced the deleted files.
  - Remove locale keys only the deleted charts used, from all 14 files, when `npm run check:interface-text` reports them as unused.
  - Story: US9.1 (AC9.1.3).
- [x] **Step 12: Refactor.** Run HTMLHint on `dashboards/committees.html` and `npm run check:interface-text`, then tidy. Story: US9.1.

### Build, preview and the maintainer's review

- [x] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US9.1.
- [x] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes), then `npx cypress run --spec cypress/e2e/dashboards-per-chart/committees.cy.js` against the preview. Record the red run (if it was not already red before Step 11) and the green run. Story: US9.1.
- [ ] **Step 15: Maintainer review (FR4.3, AC9.1.4).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US9.1.
- [ ] **Step 16: Story records.**
  - Mark Committees approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved (AC1.6.2).
  - Update the `@module` headers of the new files.

  Story: US9.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US9.1 AC9.1.1 | 2–5, 7–9, 11, 13, 14 |
| US9.1 AC9.1.2 | 9 (the locked view stays the gate's) |
| US9.1 AC9.1.3 | 6, 7, 9, 11 |
| US9.1 AC9.1.4 | 15, 16 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/committees.ts`, `src/browser/dashboard-views/summaries/committees.ts` |
| modify | `src/browser/dashboard-views/existing/committees.ts` |
| create | `src/browser/dashboard-views/existing/committees-yearly.ts`, `committees-quarters.ts` |
| modify | `dashboards/committees.html`, `src/browser/main.ts` (Committees entry only), `src/browser/i18n/locales/*.json` (14) |
| delete | `src/browser/dashboards/committees-dashboard.ts`, `scripts/committees-dashboard.ts`, `scripts/committees-dashboard/` |
| modify | tests and scripts that referenced the deleted files (only those references); `tests/public-pages/dashboard-pages-hooks.json` (Committees entry) |
| create | `tests/dashboard-summaries/committees-module.test.ts`, `tests/dashboard-views/committees.test.ts`, `tests/dashboard-views/committees-more-charts.test.ts`, `tests/public-pages/committees-page.test.ts` |
| modify | `cypress/e2e/dashboards-per-chart/committees.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Committees status only) |
| generated | `cia-data/summaries/committees-*.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] The comparison year is "four years before the picked year" (2025 against 2021 on the board). For years where that year has no data, the thin bar is a gap.
- [assumption] The drill-down link is the Riksdag's open-data page for the document id (`https://data.riksdagen.se/dokument/<id>.html`). The "every report" link goes to the Riksdag's committee page. Both are checked to resolve before they are written; if either does not, the item is plain text (AC1.2.5) and this is shown to the maintainer.
- [assumption] "Reports per committee by quarter" uses the decisions' `created_date` quarter. "Reports per committee since 2002" uses the yearly documents export, which is the series the board names.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3). It comes to the person even though checkpoints run automatically.
