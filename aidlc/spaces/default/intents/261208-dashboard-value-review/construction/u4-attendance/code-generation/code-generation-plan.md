# Code Generation Plan: U4 Attendance (u4-attendance)

## Summary

- **Fixes first (the maintainer's request, 2026-12-09):** on the homepage seat diagram, the outermost row of seats is cut off at the top. The diagram's drawing area gets room for the whole row, and a test checks that every seat sits fully inside it.
- **Builds:** the free Attendance dashboard as drawn on its refined board. It shows one bar per party for 2025, with the exact value beside each bar, a computed finding, and the data date. It also gets two "More charts" sections with question titles: the member lookup, which now reads the member risk summary (attendance in the last year), and a new chart of each party's attendance year by year since 2002. The session picker, the three key figures and the values table's role as the only place for exact values go away. Free dashboards show no summary box, key figures, comparison or drill-down (FR3.1).
- **Touches:**
  - `scripts/generate-homepage/hemicycle.ts` and the regenerated `index.html`;
  - the attendance builder modules and summary builders;
  - the Attendance view (rewritten), 2 new views and the page entry;
  - one small option in the shared chart part, so a free bar chart can show values beside its bars;
  - `dashboards/attendance.html`;
  - the 14 locale files.
- **Tests:** about 30 new or changed Vitest tests in 7 files. The Attendance tests in the two existing Cypress specs are updated. The maintainer approves the dashboard on the local preview.

## Scope

**Story:** US3.1 (AC3.1.1–AC3.1.5). Requirements FR3.1, FR3.2, FR1.6, FR1.7, FR2.2 (as revised by refined-mockups [Q8]) and FR2.6, built on US1.3 and US1.4 (U1). The seat fix is the maintainer's request of 2026-12-09, outside the story list.

**Build reference:** the refined Attendance board, `inception/refined-mockups/canvas/project/Attendance.dc.html`, drawn by the shared `Dashboard.dc.html`. The approved content row is row 1 in `mockups.md`.

**Components:**
- DashboardViews: the main view, plus one view per "More charts" section.
- DashboardDataBuilder: the `attendance` and `attendance-members` modules are rewritten.
- The shared chart part (U1) gains one option.
- DashboardAccessGate: unchanged. Attendance stays free (container `attendance-dashboard` is kept).
- HomePage: the seat diagram's drawing area only.

### The homepage seat diagram

- **Cause:** the outer row has a radius of 358 around a centre 360 from the top, so its top seats sit at 2 with a seat radius of 7.2. Their top edges reach −5.2, outside the drawing area that starts at 0.
- **Fix:** the drawing area starts 10 higher and is 10 taller (`viewBox` from `0 0 820 430` to `0 -10 820 440`). Nothing else moves: seats, the total and its label keep their positions.
- **Regenerate:** `npx tsx scripts/generate-homepage.ts` rewrites `index.html`. The 14 languages share this one page through i18next, so no other page changes.

### What the board shows

- **Name and description:** "Attendance", and the one-line description "How often each party’s members were present when the chamber voted." The description is a new page-only text key; the hub's sentence is unchanged.
- **Finding (the chart heading):** computed from the year's numbers: "Every party was present for at least 81 % of the chamber’s votes in 2025". The lowest party's share is rounded to a whole percent. If the data ever gives no year, the empty state shows.
- **Main chart:** one bar per party for 2025, highest first, with the exact whole percent beside each bar. The values match the board:

  | Party | Share |
  |---|---|
  | S | 87 % |
  | M | 87 % |
  | SD | 86 % |
  | C | 84 % |
  | KD | 83 % |
  | V | 82 % |
  | MP | 82 % |
  | L | 81 % |

  The values table under the chart stays, as on every dashboard, at one decimal.
- **Chart note:** "Share of members’ votes cast rather than missed, per party, in 2025. From the CIA annual party votes export."
- **Data date:** "Data as of the end of 2025, the newest full year in the data (2026 is not complete yet)." Stored in `data-dates.json` as 2025-12-31 with the rule `newest-full-year`, as Committee workload does.
- **No period picker:** the board shows only 2025, so the session picker is removed.
- **No key figures:** the "highest", "lowest" and "votes counted" figures are removed (FR3.1). This is a free board.
- **More charts, section 1: "How often was one member present?"** with the line "Look up any member by name and see their attendance in the last year."
  - It is the existing lookup (text field with name suggestions, a button and a live result line), moved into its own section.
  - It now reads the member risk summary, 410 members (AC3.1.3), not the politician export.
  - The result is "{name} ({party}) was present for {share} of votes in the last year.", where share is 100 − `annual_absence_rate`. The same figure appears on the member's profile (U2).
  - A member with no recorded votes gets "No recorded votes for {name} in the last year."
  - An unknown name gets the existing "Pick a name from the list" line.
  - The section's data date is the profile figure's date (the newest `latest_violation_date`, the same rule as U2).
- **More charts, section 2: "How has each party’s attendance changed since 2002?"** with the line "One line per party, year by year; 2020–21 dip during the pandemic pairing agreement."
  - A line chart, one line per party, 2002 to 2025, with the values in its table.
  - 2026 is left out because it is not complete. See open point 2.
- **More dashboards:** "Close votes", "Government alignment" and "Parties", as on the board, using the site's hub names. Today the page lists Committee workload and has a different order.
- **Chart states:** loading, failed (with Try again) and no data come from the framework for each chart, with the heading and data date kept (FR1.6).

### Data

- **Party attendance:** `cia-data/party/distribution_annual_party_votes.csv` (header `year,party,vote_count,yes_votes,no_votes,absent`, 2002 to 2026). The present share is (`vote_count` − `absent`) / `vote_count`, which gives the board's eight values exactly. The no-party row (`-`) is left out, as on the board. The builder module writes:
  - `attendance.csv` (rewritten): year, party, votes, absent, present share. It covers every full year from 2002 to 2025, and feeds the main chart (2025) and the year-by-year chart. Dated 2025-12-31, rule `newest-full-year`.
- **Members:** `cia-data/risk/view_politician_risk_summary_sample.csv` (410 rows). Columns used: `person_id`, `first_name`, `last_name`, `party`, `annual_absence_rate` and `annual_vote_count`. The builder writes:
  - `attendance-members.csv` (rewritten): person id, first name, last name, party, votes in the last year, present share. Dated by the newest `latest_violation_date`, rule `newest-record`.
- **Exports no longer read here:** the per-vote ballot export and the behavioural trends export are no longer read by Attendance. Close votes and Government alignment still read the ballot export.
- **Checks:** every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1).
- **Figures:** if a figure the build computes differs from the board, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **The story text.** AC3.1.2 says the finding and default period describe session 2023/24. Your refined-mockups answer [Q8] changed Attendance to the yearly party data, so the page shows 2025. The plan follows [Q8] and the board.
2. **2026 in the year-by-year chart.** The export has 2026 rows, which are incomplete. The plan stops the line at 2025, as the main chart does. The alternative is to show 2026, marked "so far".
3. **The pandemic note.** The board's line under the year-by-year question names the 2020–21 pairing agreement. The data does not give the reason, so this is a fixed, dated sentence in the text, as on the board.
4. **Values beside bars on a free chart.** Today the shared chart part only puts values beside bars when there is a comparison or a drill-down. The plan adds one option, so a free bar chart can show them too (FR1.7). Close votes, Government alignment and Committee workload will use the same option later.

### Boundaries

Only the Attendance page, its views, its builder modules, its locale keys, the one chart option and the homepage seat diagram change.

**Shared files:**
- The shared chart part only gains the new option. Existing charts keep their behaviour; a test checks this.
- `main.ts` keeps its Attendance line, because the page entry path is unchanged.
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` change only where an Attendance entry named a file it no longer reads.

**Analytics:** `partyAttendance` and `memberAttendance` in `src/browser/shared/analytics/` stay if anything else uses them. If not, they are removed with their tests.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new and rewritten view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. Attendance still writes 2 files, so the count stays the same; the test is checked.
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

Layers that apply here:
- **Data access:** the build-time builder modules and the homepage generator.
- **Business logic:** the views' finding, bars, member result and year-by-year lines.
- **Frontend behaviour:** the page, its sections and the chart option.

There is no server or endpoint layer.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/public-pages/hemicycle.test.ts tests/dashboard-views/attendance.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts` and record the baseline. Story: US3.1 and the seat fix.

### The homepage seat diagram (the maintainer's request)

- [x] **Step 2: Red.** In `tests/public-pages/hemicycle.test.ts`, add a test that every one of the 349 seats lies fully inside the drawing area: each seat's centre plus or minus its radius stays within the `viewBox` on all four sides. Record the failing run; the top row fails.
- [x] **Step 3: Green.** In `scripts/generate-homepage/hemicycle.ts`, change `VIEW_BOX` to `0 -10 820 440`. Run the hemicycle test file, then `npx tsx scripts/generate-homepage.ts` to regenerate `index.html`. Check that the page's `<svg class="rm-hemicycle">` has the new drawing area.

### Data access: the attendance builder modules

- [x] **Step 4: Red.** Write `tests/dashboard-summaries/attendance-module.test.ts` (7 tests) against small fixtures with the exports' real headers, and record the failing output. The tests check:
  - The two modules are found by file pattern and each writes its file.
  - `attendance.csv` holds one row per party per full year, with the present share as (votes − absent) / votes, sorted by year and party.
  - The no-party row and the incomplete current year are left out.
  - `attendance-members.csv` holds every member of the risk summary, with present share 100 − absence rate and the vote count.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets 2025-12-31 (`newest-full-year`) and the newest `latest_violation_date` (`newest-record`).

  Update the Attendance cases in `tests/dashboard-summaries/summaries.test.ts` and `data-builder.test.ts` to the new outputs and sources. Story: US3.1 (AC3.1.3, AC3.1.4).
- [x] **Step 5: Green.** Rewrite `scripts/build-dashboard-summaries/modules/attendance.ts` and `attendance-members.ts`, with their summary builders in `src/browser/dashboard-views/summaries/attendance.ts` and `attendance-members.ts`. Add the two exports to `scripts/build-dashboard-summaries/sources.ts`. Story: US3.1.
- [x] **Step 6: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the 2025 values with the board's eight values. Any difference is written down for the maintainer (FR2.3). Story: US3.1.

### Business logic: the views

- [x] **Step 7: Red.** Rewrite `tests/dashboard-views/attendance.test.ts` (9 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - There is no period picker: the view offers no periods.
  - The chart has one bar per party for the newest full year, highest first, with whole-percent values and values beside the bars.
  - The finding names the year and the lowest party's whole percent ("at least 81 %").
  - There are no key figures, no summary, no comparison and no drill-down (AC3.1.1).
  - The chart note and the data date come from the text keys and the dates file.
  - A zero vote count gives "n/a" (FR2.4).
  - Empty data gives the empty result.
  - A failed load gives the failed state.
  - The sources are the two prepared files only.

  Story: US3.1 (AC3.1.1, AC3.1.2, AC3.1.4).
- [x] **Step 8: Red.** Write `tests/dashboard-views/attendance-member.test.ts` (6 tests) and `tests/dashboard-views/attendance-years.test.ts` (4 tests), and record the failing output.
  - Member lookup:
    - suggestions list all members in the file, sorted by last name;
    - the result line for a known member with their share and party;
    - "No recorded votes" for a member with 0 votes;
    - "Pick a name from the list" for an unknown name;
    - the section's title is the board's question;
    - the data date is the file's.
  - Year by year:
    - one line per party from 2002 to the newest full year;
    - the table lists every value;
    - the title and line are the board's;
    - empty data gives the empty result.

  Story: US3.1 (AC3.1.3, AC3.1.4).
- [x] **Step 9: Red.** In the shared chart part's test file, add 3 tests:
  - A bar chart that asks for values beside its bars gets them with no comparison or drill-down.
  - A bar chart that doesn't ask keeps today's behaviour.
  - The values are read out the same way as on the subscriber dashboards.

  Record the failing output. Story: US3.1 (AC3.1.4, FR1.7).
- [x] **Step 10: Green.**
  - Add the option to the shared chart part.
  - Rewrite `src/browser/dashboard-views/attendance.ts`, and add `attendance-member.ts` and `attendance-years.ts` beside it.
  - Add every new text key under `dashboardViews.attendance.*`, `dashboardViews.attendanceMember.*` and `dashboardViews.attendanceYears.*` in all 14 locale files, and remove the keys only the old view used.
  - Remove `partyAttendance` and `memberAttendance` with their tests only if nothing else uses them.

  Story: US3.1.
- [x] **Step 11: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US3.1.

### Frontend behaviour: the page

- [x] **Step 12: Red.** Write `tests/public-pages/attendance-page.test.ts` (6 tests) and update the Attendance case in `tests/dashboard-views/pages.test.ts` (2 tests). Record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and 2 "More charts" sections with question titles.
  - It shows no summary box, key figures or Subscribe-only parts.
  - "More dashboards" lists Close votes, Government alignment and Parties.
  - The title, meta description and JSON-LD describe the new content, with `isAccessibleForFree` kept.
  - The page stays free in the access policy.

  The page entry test checks that it mounts the main view and the two section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US3.1 (AC3.1.1, AC3.1.4).
- [x] **Step 13: Red.** Update the Attendance tests in `cypress/e2e/dashboard-framework.cy.js` (the lookup) and `cypress/e2e/dashboards-direction-a.cy.js` (the free board). They check:
  - The eight bars with values beside them, and no period picker.
  - The lookup's result for a member, typed with the keyboard.
  - The year-by-year chart.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 14 against the existing build. Story: US3.1.
- [x] **Step 14: Green.**
  - Update `dashboards/attendance.html` to the board: title, meta description, keywords and JSON-LD; the description; the framework section; the two "More charts" sections; and the related list.
  - Point `src/browser/dashboard-views/pages/attendance.ts` at the three views.
  - Update the tests, fixtures and contract entries that named the old sources: `tests/fixtures/conformance/built-site/dashboards/attendance.html`, `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`. Change only where they referenced Attendance's old sources.

  Story: US3.1 (AC3.1.1, AC3.1.4).
- [x] **Step 15: Refactor.** Run HTMLHint on `dashboards/attendance.html` and `npm run check:interface-text`, then tidy. Story: US3.1.

### Build, preview and the maintainer's review

- [x] **Step 16: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US3.1.
- [x] **Step 17: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js` against the preview, and record the green run. Stop the preview when done. Story: US3.1.
- [x] **Step 18: Maintainer review (FR3.2).** Show the maintainer the dashboard and the homepage seat diagram on the local preview, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US3.1 (AC3.1.5).
- [x] **Step 19: Story records.**
  - Mark Attendance approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new and rewritten files.

  Story: US3.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US3.1 AC3.1.1 | 7, 10, 12, 14, 16, 17 |
| US3.1 AC3.1.2 | 4, 7 (2025, per [Q8]; open point 1) |
| US3.1 AC3.1.3 | 4, 5, 8, 10 |
| US3.1 AC3.1.4 | 4–15 |
| US3.1 AC3.1.5 | 18, 19 |
| Seat fix (maintainer, 2026-12-09) | 2, 3, 18 |

## Files

| Action | Path |
|---|---|
| modify | `scripts/generate-homepage/hemicycle.ts` (`VIEW_BOX` only), `tests/public-pages/hemicycle.test.ts` |
| generated | `index.html` (regenerated by `scripts/generate-homepage.ts`) |
| modify | `scripts/build-dashboard-summaries/modules/attendance.ts`, `scripts/build-dashboard-summaries/modules/attendance-members.ts`, `scripts/build-dashboard-summaries/sources.ts`, `src/browser/dashboard-views/summaries/attendance.ts`, `src/browser/dashboard-views/summaries/attendance-members.ts` |
| modify | `src/browser/dashboard-views/attendance.ts`, `src/browser/dashboard-views/pages/attendance.ts`, the shared chart part (one option), `dashboards/attendance.html`, `src/browser/i18n/locales/*.json` (14) |
| create | `src/browser/dashboard-views/attendance-member.ts`, `src/browser/dashboard-views/attendance-years.ts` |
| create | `tests/dashboard-summaries/attendance-module.test.ts`, `tests/dashboard-views/attendance-member.test.ts`, `tests/dashboard-views/attendance-years.test.ts`, `tests/public-pages/attendance-page.test.ts` |
| modify | `tests/dashboard-views/attendance.test.ts`, `tests/dashboard-views/pages.test.ts`, `tests/dashboard-summaries/summaries.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, the shared chart part's test file, `tests/public-pages/dashboard-pages-hooks.json` (Attendance entry), `tests/fixtures/conformance/built-site/dashboards/attendance.html`; `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` (Attendance entries only); `tests/analytics/attendance.test.ts` (only if the analytics functions are removed) |
| modify | `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-direction-a.cy.js` (Attendance tests only), `docs/features/epic-01-parliament-dashboards.md` (Attendance status only) |
| generated | `cia-data/summaries/attendance.csv`, `cia-data/summaries/attendance-members.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Your refined-mockups answer [Q8] (Attendance uses the yearly party data, so 2025) replaces AC3.1.2's "session 2023/24".
- [assumption] The member lookup's "last year" is the risk summary's annual figures, the same figure the member profile shows (U2), with the same data date.
- [assumption] The values table under each chart stays, as on every other dashboard; the board does not draw it, but it is the framework's text alternative to the chart.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content. The title is updated in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 18) is the dashboard's approval (FR3.2).
- The four open points above are settled at plan approval.
