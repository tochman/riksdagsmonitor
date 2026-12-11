# Code Generation Plan: U7 Committee workload (u7-committee-workload)

## Summary

- **Builds:** the free Committee workload dashboard as drawn on its refined board.
  - One bar per standing committee for 2025, the newest full year: the reports it delivered, with the value beside each bar.
  - A computed finding ("The Committee on the Constitution delivered the most reports in 2025: 37"), the chart note and the data date.
  - A "More charts" section, "How much does each committee receive, and deliver?".
  - The year picker and the two key figures are removed, because this is a free board (FR3.1).
- **Touches:**
  - the committee-workload builder module and summary builder;
  - the Committee workload view (rewritten), 1 new view and the page entry;
  - `dashboards/committee-workload.html`;
  - the 14 locale files.
- **Tests:** about 28 new or changed Vitest tests in 10 files, plus Committee workload tests in the two Cypress specs. The maintainer approves the dashboard on the local preview.

## Scope

**Story:** US6.1 (AC6.1.1–AC6.1.3). Requirements FR3.1, FR3.2, FR1.4, FR1.6, FR1.7 and FR5.1, built on US1.3 and US1.4 (U1).

**Build reference:** the refined Committee workload board, `inception/refined-mockups/canvas/project/CommitteeWorkload.dc.html`, drawn by the shared `Dashboard.dc.html`. The approved content row is row 4 in `mockups.md` ("KU delivered the most reports in 2025: 37", no comparison, no drill-down, "end of 2025", "UFöU left off the chart").

**Components:**
- DashboardViews: the main view and one view for the "More charts" section.
- DashboardDataBuilder: the `committee-workload` module changes how its file is dated.
- The shared value bars (U1, with the U4 option for values beside the bars and the U5 `details` option). No framework change.
- DashboardAccessGate: unchanged. Committee workload stays free (container `committee-workload-dashboard` is kept).

### What the board shows

- **Name and description:** "Committee workload", and the one-line description "How many reports each committee delivered to the chamber." The description is a new `lede` key; the hub's sentence is unchanged.
- **Year:** 2025, the newest full year. It is chosen by the same rule as Attendance: the newest year before the current one. 2026 is a partial year (to 28 May) and is passed over.
- **Finding (the chart heading):** computed: "The Committee on the Constitution delivered the most reports in 2025: 37". See open point 3 for the committee's name form.
- **Main chart:** one bar per standing committee, most reports first, equal values in committee-code order, the value beside each bar. All fifteen match the board:

  | Committee | Reports 2025 | Board |
  |---|---|---|
  | Constitution (KU) | 37 | 37 |
  | Justice (JuU) | 32 | 32 |
  | Health and Welfare (SoU) | 30 | 30 |
  | Finance (FiU) | 29 | 29 |
  | Environment and Agriculture (MJU) | 29 | 29 |
  | Education (UbU) | 27 | 27 |
  | Taxation (SkU) | 24 | 24 |
  | Civil Affairs (CU) | 23 | 23 |
  | Industry and Trade (NU) | 21 | 21 |
  | Social Insurance (SfU) | 18 | 18 |
  | Transport and Communications (TU) | 17 | 17 |
  | Foreign Affairs (UU) | 16 | 16 |
  | Defence (FöU) | 12 | 12 |
  | Labour Market (AU) | 10 | 10 |
  | Cultural Affairs (KrU) | 10 | 10 |

  - Labels are the committee's name with its code, through U10's `committeeLabel` (the upper-case export codes FIU, JUU and FÖU become FiU, JuU and FöU).
  - The joint Foreign Affairs and Defence committee (UFöU, 3 reports) is left out: the chart shows the 15 standing committees (open point 4).
  - The values table under the chart has one row per committee: reports delivered.
- **Chart note:** "Committee reports published in 2025, per committee, as recorded in the CIA committee decisions export." The year is filled in from the data. See open point 1 for why it says "published" and not "with a decision".
- **Data date:** "Data as of 29 December 2025, the newest report of 2025, the newest full year (2026 data runs to 28 May)." The date is the newest record in the data the chart shows (AC6.1.2, FR1.4), stored in `data-dates.json` with rule `newest-record`. Today it says 2025-12-31 by rule `newest-full-year`. See open point 2.
- **No period picker** and **no key figures** (FR3.1).
- **More charts: "How much does each committee receive, and deliver?"** with the line "Documents received against reports delivered, per committee, by year."
  - One bar per standing committee for the chosen year: documents received, with "N reports delivered" under each bar (the U5 `details` option). Most received first. A values table gives both counts.
  - A year picker inside this section, newest full year first, from 2000. See open point 5.
- **More dashboards:** "Committees", "Attendance" and "Close votes", as on the board. Today the page lists Government alignment, Close votes and Attendance.
- **Chart states:** loading, failed (with Try again) and no data come from the framework for each chart (FR1.6).

### Data

- **Sources:** `view_riksdagen_committee_decisions.csv` (reports delivered) and `distribution_annual_committee_documents.csv` (documents received), unchanged.
- **How reports are counted:** unchanged, through `committeeWorkload` in `src/browser/shared/analytics/workload.ts`: the distinct reports (session and report number) per committee by the year of their publication date, whatever the decision type.
- **The builder module writes** `committee-workload.csv`, unchanged in columns (year, committee, received, reported) and rows. Only its date changes: the newest publication date among the reports of the newest full year, rule `newest-record` (2025-12-29).
- **Checks:** the file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1).
- **Figures:** if a figure the build computes differs from the board, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **"With a decision" is not what the board counts.** The board's figures (KU 37 and so on) count every report published in 2025. 113 of those 338 reports have no decided point in the export. Counting only reports with a decision (as the Committees page does) gives KU 30, JuU 21, FiU 20 and 225 in all.
   - The plan keeps the board's figures and changes the note to "Committee reports published in 2025".
   - The alternative counts decided reports only, and the finding becomes "… 30".
2. **The data date.** The story asks for the newest record date (29 December 2025). The board says "the end of 2025", and the page's data file says 31 December 2025 today.
   - The plan shows 29 December 2025 and changes the rule to `newest-record`.
   - The alternative keeps "end of 2025" (31 December, rule `newest-full-year`).
3. **The committee's name in the finding.** The board writes "The Committee on the Constitution"; the Committees page's text writes "The Constitution Committee".
   - The plan adds the formal name of each standing committee ("Committee on the Constitution", "Committee on Justice" …) in all 14 languages, used only in this finding.
   - The alternative reuses the label: "Constitution (KU) delivered the most reports in 2025: 37".
4. **Which committees are shown.** The board leaves UFöU off. The plan's rule is the 15 standing committees, which leaves out the joint UFöU. TU's name: the board says "Transport and Communications", while the shared name today is "Transport".
   - The plan renames the shared name to "Transport and Communications" in all 14 languages, which also changes the label on the Committees page.
   - The alternative keeps "Transport (TU)" on both pages.
5. **The "More charts" section.** The board says "per committee, by year" but does not draw it. Received runs up to 557 and delivered only up to 37, so the two on one axis would make the delivered bars too small to read.
   - The plan draws received as bars with "N reports delivered" under each, and keeps a year picker inside this section only (FR3.1 forbids the picker on the main chart, not in "More charts").
   - The alternative shows the newest full year only, with no picker.
6. **The export may be capped.** The decisions export holds exactly 50,000 rows, the same as its sample file, so older years may be incomplete. The 2025 figures match the board. The plan says "as recorded in the export" in the note and does not change the counting.

### Boundaries

Only the Committee workload page, its views, its builder module's date rule and its locale keys change, plus the one shared committee name (open point 4).

**Shared files:**
- `committeeWorkload`, `workloadSummary` and `parseWorkloadSummary` are kept as they are, because they are published helpers.
- `committeeLabel` and `committeeOf` from U10 are reused, not copied. If they need to move to `shared.ts` to be imported by both pages, that is a refactor with the tests green.
- `main.ts` keeps its Committee workload line.
- The Committees page (U10) is unchanged apart from the TU name, if the maintainer keeps open point 4.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the rewritten and new view files and the builder module reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Data-date tests:** `tests/dashboard-summaries/data-builder.test.ts` and `tests/dashboard-framework/data-dates.test.ts` expect `newest-full-year` for this file today. Their Committee workload cases change with the rule.
- **Tests run:** only the test files this unit adds or edits, per the project rule. No full suite during the unit.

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

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/committee-workload.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-framework/data-dates.test.ts tests/dashboard-views/pages.test.ts` and record the baseline. Story: US6.1.

### Data access: the committee-workload builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/committee-workload-module.test.ts` (5 tests) against small fixtures with the two exports' real headers, and record the failing output. The tests check:
  - The module is found by file pattern and writes its file.
  - The file is dated by the newest publication date among the newest full year's reports, rule `newest-record`, and a later partial year is passed over.
  - A missing column fails the build, naming the file and the column.
  - The file is under 1 MB.
  - The rows are unchanged: year, committee, received and reported.

  Update the Committee workload cases in `tests/dashboard-summaries/data-builder.test.ts` and `tests/dashboard-framework/data-dates.test.ts` for the new rule. Story: US6.1 (AC6.1.2).
- [x] **Step 3: Green.** Change `scripts/build-dashboard-summaries/modules/committee-workload.ts` to date its file by rule `newest-record`, reading the decisions' publication dates. Story: US6.1.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the file's row count, size and date, and compare the fifteen bars, UFöU and the finding with the board. Any difference is written down for the maintainer (FR2.3). Story: US6.1.

### Business logic: the views

- [x] **Step 5: Red.** Rewrite `tests/dashboard-views/committee-workload.test.ts` (9 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - There is no period picker: the view offers only the newest full year, and a later partial year is passed over.
  - The chart has one bar per standing committee, most reports first and equal values in code order. Labels are the names with codes (FiU, JuU, FöU), the values are beside the bars, and UFöU is left out.
  - The finding names the committee with the most reports by its formal name, with the year and the count.
  - There are no key figures, no summary, no comparison and no drill-down (AC6.1.1).
  - The table gives each committee's reports delivered.
  - The chart note names the year from the data.
  - Empty data gives the empty result.
  - A failed load gives the failed state.
  - The sources are the prepared files only.

  Story: US6.1 (AC6.1.1).
- [x] **Step 6: Red.** Write `tests/dashboard-views/committee-workload-years.test.ts` (5 tests) and record the failing output:
  - The year picker offers the full years, newest first, and no partial year.
  - One bar per standing committee for the chosen year, most received first, with "N reports delivered" under each bar.
  - The table lists received and delivered per committee.
  - The title and line are the board's.
  - Empty data gives the empty result.

  Story: US6.1.
- [x] **Step 7: Green.**
  - Rewrite `src/browser/dashboard-views/committee-workload.ts`, and add `committee-workload-years.ts` beside it, reusing `committeeLabel` and `committeeOf`.
  - Add every new text key under `dashboardViews.committeeWorkload.*` and `dashboardViews.committeeWorkloadYears.*`, the formal committee names (open point 3) and the TU rename (open point 4) in all 14 locale files, and remove the keys only the old view used. Update `i18n/text-rules.json`.

  Story: US6.1.
- [x] **Step 8: Refactor.** Remove duplication with the tests green. If `committeeLabel` moves to shared helpers, the Committees view's own test file is run by name, because its import changes. ESLint and `tsc` must be clean. Story: US6.1.

### Frontend behaviour: the page

- [x] **Step 9: Red.** Write `tests/public-pages/committee-workload-page.test.ts` (6 tests) and update the Committee workload case in `tests/dashboard-views/pages.test.ts` (2 tests). Record the failing output. The page tests check:
  - The page has the board's name and description.
  - It has the framework section and 1 "More charts" section with a question title.
  - It shows no summary box, key figures or subscriber-only parts.
  - "More dashboards" lists Committees, Attendance and Close votes.
  - The title, meta description and JSON-LD describe the new content, with `isAccessibleForFree` kept.
  - The page stays free in the access policy.

  The page entry test checks that it mounts the main view and the section view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US6.1 (AC6.1.1).
- [x] **Step 10: Red.** Add Committee workload tests to `cypress/e2e/dashboard-framework.cy.js` and `cypress/e2e/dashboards-direction-a.cy.js`. They check:
  - The fifteen bars with names and values beside them, no UFöU and no period picker.
  - The finding and the date line.
  - The "More charts" bars, its year picker and its table.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 11 against the existing build. Story: US6.1.
- [x] **Step 11: Green.**
  - Update `dashboards/committee-workload.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the back link as on Government alignment; the description; the framework section; the "More charts" section; and the related list.
  - Point `src/browser/dashboard-views/pages/committee-workload.ts` at both views.
  - Update `tests/dashboard-pages.test.js` and any fixture that named the old layout, only where it references Committee workload.

  Story: US6.1 (AC6.1.1).
- [x] **Step 12: Refactor.** Run HTMLHint on `dashboards/committee-workload.html` and `npm run check:interface-text`, then tidy. Story: US6.1.

### Build, preview and the maintainer's review

- [x] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US6.1.
- [x] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Story: US6.1.
- [x] **Step 15: Maintainer review (FR3.2).** Show the maintainer the dashboard on the local preview, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US6.1 (AC6.1.3).
- [x] **Step 16: Story records.**
  - Mark Committee workload approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new and rewritten files.

  Story: US6.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US6.1 AC6.1.1 | 5, 7, 9, 11, 13, 14 |
| US6.1 AC6.1.2 | 2, 3, 4 |
| US6.1 AC6.1.3 | 15, 16 |

The exact wording of AC6.1.1–AC6.1.3 is in `inception/user-stories/stories.md`; the developer checks each against it in Step 13.

## Files

| Action | Path |
|---|---|
| modify | `scripts/build-dashboard-summaries/modules/committee-workload.ts` |
| modify | `src/browser/dashboard-views/committee-workload.ts`, `src/browser/dashboard-views/pages/committee-workload.ts`, `dashboards/committee-workload.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify (only if `committeeLabel` moves) | `src/browser/dashboard-views/shared.ts`, `src/browser/dashboard-views/existing/committees.ts` (import only) |
| create | `src/browser/dashboard-views/committee-workload-years.ts` |
| create | `tests/dashboard-summaries/committee-workload-module.test.ts`, `tests/dashboard-views/committee-workload-years.test.ts`, `tests/public-pages/committee-workload-page.test.ts` |
| modify | `tests/dashboard-views/committee-workload.test.ts`, `tests/dashboard-views/pages.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-framework/data-dates.test.ts`, `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-hooks.json` (Committee workload entry) |
| modify | `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-direction-a.cy.js` (Committee workload tests only), `docs/features/epic-01-parliament-dashboards.md` (Committee workload status only) |
| generated | `cia-data/summaries/committee-workload.csv` (unchanged rows), `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] The year is chosen by the "newest full year" rule, as on Attendance, so 2026 becomes the shown year once it is complete.
- [assumption] The values table stays under the chart, as on every other dashboard. The board does not draw it.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content, in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR3.2).
- The six open points above are settled at plan approval.
