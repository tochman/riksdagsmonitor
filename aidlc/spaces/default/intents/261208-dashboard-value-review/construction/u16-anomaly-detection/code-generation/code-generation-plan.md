# Code Generation Plan: U16 Anomaly detection (u16-anomaly-detection)

## Summary

- Builds: the Anomaly detection dashboard as drawn on its refined board. It gets a summary, 4 key figures, a bar chart of how far each unusual quarter stood from normal with a "Since 2020 / Since 2002" period picker, and a drill-down to "what drove it". The one kept "More charts" chart becomes a framework view: a timeline of every quarter's distance from normal since 2002. The alert banner, the four filters, the other old charts and the old module are removed.
- Touches: a new builder module, the main view (`src/browser/dashboard-views/existing/anomaly-detection.ts`, rewritten), 1 new chart view, a page entry, `dashboards/anomaly-detection.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/anomaly-detection.ts`
- Tests: about 28 new Vitest tests in 5 files, plus the Anomaly detection Cypress spec rewritten; the maintainer approves the dashboard on the local preview

## Scope

**Story:** US15.1 (AC15.1.1–AC15.1.4). Requirements FR4.1, FR4.2, FR4.3, FR2.1, FR2.3 and FR5.1, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Anomaly detection board, `inception/refined-mockups/canvas/project/AnomalyDetection.dc.html`. The approved content row is row 13 in `mockups.md`.

**Components:**
- DashboardViews: the main view, plus one view for the kept chart.
- DashboardDataBuilder: a new `anomaly-detection` module.
- LegacyChartModules: the old Anomaly detection module is deleted.
- DashboardAccessGate: unchanged, because Anomaly detection is already a subscriber dashboard (container `anomaly-detection-dashboard` is kept).

### What the board shows

- **Name and description:** the heading keeps the site's hub name, "Unusual activity", as Pre-election kept "Before the election" (the board says "Anomaly detection"). The one-line description is "Quarters when the Riksdag's activity moved far from its usual pattern." It is a new page-only text key; the hub's sentence is unchanged.
- **Period picker:** "Since 2020" (the default, as drawn) and "Since 2002", with the framework's shared label "Period". Every part below follows the picked period.
- **"In short":** sentences built from the numbers:
  1. "Eight quarters since 2020 stood out." (the count of unusual quarters in the period).
  2. The quarters driven by attendance and their attendance: "Five came from the pandemic, when attendance fell to 16 %." See open points 1 and 2.
  3. The newest unusual quarter against the usual for its driving measure: "The newest, January to March 2026, had 218 votes against a usual 141."
  4. "Pick a quarter to see what drove it."
- **Key figures (4), for the picked period:**
  - Unusual quarters since 2020 (8).
  - Attendance in the pandemic quarters, against a usual 85 % (16 %). See open point 3.
  - Votes in January–March 2026, against a usual 141 (218). This is the newest unusual quarter's driving measure.
  - Largest distance from normal, October–December 2020 (3.9).

  With "Since 2002" picked: 14 quarters, and the largest distance is 11.0 (January–March 2006, documents).
- **Data date:** March 2026, the newest quarter in the anomaly export, from `data-dates.json`. The chart note says "March 2026, the newest quarter in the export.", as drawn.
- **Main chart:** one bar per unusual quarter in the period, oldest first, labelled "2020 Apr–Jun". Each bar is the largest distance from normal, in standard deviations, with the value beside it. The chart note says "How far each unusual quarter stood from normal, in standard deviations (2 or more counts as unusual)." The finding is computed: "Most unusual quarters since 2020 came from the pandemic; early 2026 stood out for its many votes".
- **Drill-down, "what drove it":**
  - A line naming the driving measures: "Driven by attendance.", "Driven by votes and attendance." or "Driven by votes.". Each measure against the usual for that quarter follows.
  - Votes against the usual, with the distance ("218 against a usual 141 (2.2)").
  - Documents, with the distance ("476 (1.8)").
  - Attendance, with the distance ("85 % (0.3)").

  The newest unusual quarter opens first, as drawn. "Open every quarter since 2002" links to the full prepared timeline export.
- **More charts:** one kept chart becomes a framework view in its own section, with the board's question as its title: "Which quarters were unusual since 2002?". It shows every quarter's largest distance from normal as a timeline, with the 2-standard-deviation line marked and every quarter's three distances in its table. See open point 4.
- **Dropped:** the alert banner, the severity, type, direction and year filters, the old scatter timeline, the Z-score distribution, the type distribution, the severity heat map, the frequency by quarter and the recent-anomalies feed are removed (AC15.1.4).
- **Failed load:** when either prepared file fails to load, the view shows the framework's failed state and never synthetic quarters (AC15.1.2, FR2.1; U3 already removed the old fallback).
- **More dashboards:** Seasonal patterns, Election cycle and Attendance, as on the board, using the site's hub names.
- **Locked view:** the "what you get" list on this page is rewritten for Anomaly detection. For example: "Each unusual quarter since 2002 and how far it stood from normal" and "What drove it: votes, documents and attendance against the usual for that quarter".

### Data

- **Unusual quarters:** `cia-data/seasonal/view_riksdagen_seasonal_anomaly_detection_sample.csv` (10 KB, 25 rows: the quarters the export marks as notable, 2003 Q1 to 2026 Q1). Columns used: `year`, `quarter`, `total_ballots`, `q_baseline_ballots`, `documents_produced`, `attendance_rate`, `ballot_z_score`, `doc_z_score`, `attendance_z_score`, `max_z_score` and `anomaly_type`.
  - A quarter is unusual when `anomaly_type` is not `NO_ANOMALY` (14 quarters since 2002, 8 since 2020).
  - The driving measures follow `anomaly_type`: `BALLOT_ANOMALY` is votes, `DOCUMENT_ANOMALY` is documents, `ATTENDANCE_ANOMALY` is attendance, and `BALLOT_ATTENDANCE_ANOMALY` is votes and attendance.
  - Every board value matches this file: the 8 bars 2.7, 3.5, 3.9, 3.8, 2.7, 2.4, 3.4 and 2.2; attendance 16 % in the five 2020–2021 quarters; 218 votes against a usual 141; and every drill item.
- **Every quarter:** `cia-data/seasonal/view_riksdagen_seasonal_quarterly_activity_sample.csv` (87 rows, 2002 Q4 to 2026 Q2). It has the same three distances per quarter, and the same values where both files have the quarter. Columns used: `year`, `quarter`, `total_ballots`, `documents_produced`, `attendance_rate`, `ballot_z_score`, `doc_z_score` and `attendance_z_score`.

  The builder module writes:
  - `anomaly-quarters.csv`: year, quarter, kind, votes, usual votes, documents, attendance, votes distance, documents distance, attendance distance, largest distance. Every row of the anomaly export. Feeds the main chart, the summary, the key figures and the drill-down.
  - `anomaly-timeline.csv`: year, quarter, votes, documents, attendance, the three distances and the largest of them (by size). Every quarter of the quarterly export. Feeds the "More charts" view, the usual attendance and the "Open every quarter since 2002" link.

  Every prepared file is checked against the 1 MB limit and dated in `data-dates.json` (U1): the quarters file with its newest quarter (2026-03-31), the timeline file with its newest quarter (2026-06-30). Columns are checked with `requireColumns` (U1).
- **Precision:** distances are shown with one decimal. Attendance is a whole percent in sentences and figures, as drawn.
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently. The open points below are the ones known now.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **"55 members voted under a pairing agreement."** The data has neither the 55 nor the pairing agreement (16 % of 349 seats is about 55, but the export has no such count). The plan leaves the clause out and keeps "attendance fell to 16 %", which the data gives. The alternative is to keep the clause as a fixed sentence with a named source.
2. **"The pandemic".** The export gives no reason for a quarter. The plan calls the attendance-driven quarters between April 2020 and June 2021 "the pandemic quarters", as a fixed, dated label in the text. Any other attendance-driven quarter is called plainly "driven by attendance". The alternative is to say "driven by attendance" everywhere and never name the pandemic.
3. **"A usual 85 %".** The export's own usual attendance (78–82 % per quarter) includes the pandemic quarters themselves. The board's 85 % is the average attendance of every quarter outside the attendance-driven ones (85.4 %, from the timeline file). The plan uses that and says so in the figure's note.
4. **The timeline.** It is drawn from the quarterly export, because the anomaly export holds only its 25 notable quarters. It includes April–June 2026 (distance 0.8), which the anomaly export does not have yet, so its own data date is June 2026. It shows each quarter's largest distance by size (pandemic attendance falls as positive distances) with the 2.0 line marked. Its table gives the three signed distances.

### Boundaries

Only the Anomaly detection page, its views, its builder module, its old module and its locale keys change.

**Shared files:** `main.ts` changes only on its Anomaly detection line: the loader switches from the old module to the framework page entry. `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` change only on their Anomaly detection entries, and only if those served the deleted module alone. The copy of the export under `cia-data/anomaly/` is left alone.

**Seasonal patterns and Pre-election:** both builder modules also read the quarterly export; they are unchanged. Seasonal patterns' "More dashboards" link to Anomaly detection stays.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. Its expected count gains this module's two files (U15's review caught this being missed).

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
- **Business logic:** the views' findings, figures, periods, drill items and timeline.
- **Frontend behaviour:** the page and its sections.

There is no server or endpoint layer.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` and record the baseline. Story: US15.1.

### Data access: the anomaly-detection builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/anomaly-detection-module.test.ts` (7 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - The quarters file holds every row of the anomaly export with its kind, values, usual votes and the three distances and the largest, sorted by year and quarter.
  - The timeline file holds every quarter of the quarterly export with the largest distance by size, sorted by year and quarter.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets each file's newest quarter's last day.
  - A quarter missing from the export is not invented.

  Update `tests/dashboard-summaries/data-builder.test.ts` (module list) and `tests/dashboard-summaries/build-script.test.ts` (the log count gains this module's outputs). Story: US15.1 (AC15.1.1).
- [x] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/anomaly-detection.ts` with its summary builders in `src/browser/dashboard-views/summaries/anomaly-detection.ts`. Shared builder files are not edited. Story: US15.1.
- [x] **Step 4: Refactor.** Tidy the builder module with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the real figures with the board (the 8 bars, 16 %, 85 %, 218 against 141, 3.9, and the drill items). Any difference is written down for the maintainer (FR2.3). Story: US15.1.

### Business logic: the views

- [x] **Step 5: Red.** Write `tests/dashboard-views/anomaly-detection.test.ts` (13 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The periods are "Since 2020" and "Since 2002", with "Since 2020" by default.
  - The chart has one bar per unusual quarter in the period, oldest first, labelled with year and quarter, valued at the largest distance with one decimal.
  - A quarter marked `NO_ANOMALY` is left out.
  - The finding is built from the period's numbers, including a period where attendance drove none.
  - There are 4 key figures for the period, with the right values, units and named quarters.
  - The usual attendance is the average of the timeline quarters not driven by attendance.
  - The pandemic label applies only to attendance-driven quarters from April 2020 to June 2021 (open point 2).
  - A zero or missing value shows "n/a" (FR2.4).
  - The summary sentences are built from the numbers.
  - The drill items for a quarter are the driving line, votes against usual, documents and attendance, each with its distance.
  - The newest unusual quarter's drill-down opens first.
  - Empty data gives the empty result, and a failed load gives the failed state with no invented quarter (AC15.1.2).
  - The data date comes from the dates file.

  Story: US15.1 (AC15.1.1, AC15.1.2).
- [x] **Step 6: Red.** Write `tests/dashboard-views/anomaly-detection-timeline.test.ts` (4 tests) and record the failing output:
  - One point per quarter, oldest first, valued at the largest distance by size.
  - The 2.0 line is marked.
  - The table lists the three signed distances per quarter.
  - The title is the board's question, and empty data gives the empty result.

  Story: US15.1 (AC15.1.4).
- [x] **Step 7: Green.**
  - Rewrite `src/browser/dashboard-views/existing/anomaly-detection.ts` as the main view, reading both prepared files, and add `anomaly-detection-timeline.ts` beside it.
  - Update the Anomaly detection entry in `tests/dashboard-views/existing.test.ts` to the new view (or move it to the new test file).
  - Add every new text key under `dashboardViews.anomalyDetection.*` and `dashboardViews.anomalyDetectionTimeline.*` in all 14 locale files, and remove the keys only the old view used.

  Story: US15.1.
- [x] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US15.1.

### Frontend behaviour: the page

- [x] **Step 9: Red.** Write `tests/public-pages/anomaly-detection-page.test.ts` (6 tests) and `tests/dashboard-views/anomaly-detection-page-entry.test.ts` (2 tests), and record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and 1 "More charts" section with a question title.
  - None of the dropped charts' elements, the filters or the alert banner remain.
  - "More dashboards" lists Seasonal patterns, Election cycle and Attendance.
  - The locked view's list is the Anomaly detection wording.
  - The old module's script and its loading line are gone.

  The page entry tests check that it mounts the main view and the timeline view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason.

  Story: US15.1 (AC15.1.1, AC15.1.3, AC15.1.4).
- [x] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js` for the new page:
  - The main chart and table, and the period picker switching between 8 and 14 bars.
  - Opening and closing a quarter's drill-down by keyboard.
  - The timeline view.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  It runs against the preview after a build, so its red run is recorded before Step 11 against the existing build. Story: US15.1.
- [x] **Step 11: Green.**
  - Update `dashboards/anomaly-detection.html` to the board: title, meta description, keywords and JSON-LD; the description; the framework section; the view section; the related list and the locked-view list. The alert banner, filters and old chart containers are removed.
  - Add `src/browser/dashboard-views/pages/anomaly-detection.ts`, and point `src/browser/main.ts`'s Anomaly detection entry at it.
  - Delete `src/browser/dashboards/anomaly-detection.ts`, after checking nothing else imports it.
  - Update the tests, specs and contract entries that named it or its charts (`tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-bundle-integrity.test.ts`, `tests/dashboards/no-invented-values.test.ts`, `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`, `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json`), only where they referenced the deleted file, its data or its charts.
  - Story: US15.1 (AC15.1.4).
- [x] **Step 12: Refactor.** Run HTMLHint on `dashboards/anomaly-detection.html` and `npm run check:interface-text`, then tidy. Story: US15.1.

### Build, preview and the maintainer's review

- [x] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US15.1.
- [x] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes), then `npx cypress run --spec cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js` against the preview. Record the green run. Story: US15.1.
- [x] **Step 15: Maintainer review (FR4.3).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US15.1.
- [x] **Step 16: Story records.**
  - Mark Anomaly detection approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new files.

  Story: US15.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US15.1 AC15.1.1 | 2–5, 7–9, 11, 13, 14 |
| US15.1 AC15.1.2 | 5, 7 (failed state, no synthetic quarters) |
| US15.1 AC15.1.3 | 9 (the locked view stays the gate's) |
| US15.1 AC15.1.4 | 6, 7, 9, 11, 15, 16 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/anomaly-detection.ts`, `src/browser/dashboard-views/summaries/anomaly-detection.ts` |
| modify | `src/browser/dashboard-views/existing/anomaly-detection.ts` |
| create | `src/browser/dashboard-views/existing/anomaly-detection-timeline.ts`, `src/browser/dashboard-views/pages/anomaly-detection.ts` |
| modify | `dashboards/anomaly-detection.html`, `src/browser/main.ts` (Anomaly detection entry only), `src/browser/i18n/locales/*.json` (14) |
| delete | `src/browser/dashboards/anomaly-detection.ts` |
| modify | tests, specs and contract entries that referenced the deleted file, its data or charts (only those references); `tests/dashboard-views/existing.test.ts` (Anomaly detection entry); `tests/dashboard-summaries/data-builder.test.ts` and `tests/dashboard-summaries/build-script.test.ts` (this module's outputs); `tests/public-pages/dashboard-pages-hooks.json` (Anomaly detection entry) |
| create | `tests/dashboard-summaries/anomaly-detection-module.test.ts`, `tests/dashboard-views/anomaly-detection.test.ts`, `tests/dashboard-views/anomaly-detection-timeline.test.ts`, `tests/dashboard-views/anomaly-detection-page-entry.test.ts`, `tests/public-pages/anomaly-detection-page.test.ts` |
| modify | `cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Anomaly detection status only) |
| generated | `cia-data/summaries/anomaly-quarters.csv`, `cia-data/summaries/anomaly-timeline.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] "Unusual" is the export's own classification (`anomaly_type` other than `NO_ANOMALY`), which gives exactly the board's 8 quarters since 2020. 2021 July–September (largest distance 2.0, `NO_ANOMALY`) is left out, as on the board.
- [assumption] The key figures and summary follow the picked period, as the framework does on the other picker dashboards; the board draws "Since 2020".
- [assumption] "Open every quarter since 2002" links to the full prepared timeline export (the framework's one link), as on Pre-election and Seasonal patterns.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content, because the old ones describe the removed charts; the title is updated in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3).
- The four open points above are settled at plan approval.
