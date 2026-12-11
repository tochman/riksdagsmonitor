# Code Generation Plan: U6 Government alignment (u6-government-alignment)

## Summary

- **Builds:** the free Government alignment dashboard as drawn on its refined board.
  - One bar per party for session 2013/14: the share of votes where the party voted with the government parties. The value is beside each bar.
  - A computed finding ("In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did"), the chart note and the data date (25 June 2014, 479 votes).
  - A "More charts" section, "How has each party's alignment changed term by term?".
  - The session/term picker and the three key figures are removed, because this is a free board (FR3.1).
- **Touches:**
  - the government-alignment builder module and summary builder;
  - the Government alignment view (rewritten), 1 new view and the page entry;
  - `partyName` moves from the Attendance view to the shared view helpers, so both dashboards use it;
  - `dashboards/government-alignment.html`;
  - the 14 locale files.
- **Tests:** about 30 new or changed Vitest tests in 9 files, plus Government alignment tests in the two Cypress specs. The maintainer approves the dashboard on the local preview.

## Scope

**Story:** US5.1 (AC5.1.1–AC5.1.3). Requirements FR3.1, FR3.2, FR1.6, FR1.7 and FR2.2 (as revised by refined-mockups [Q8]), built on US1.3 and US1.4 (U1).

**Build reference:** the refined Government alignment board, `inception/refined-mockups/canvas/project/GovernmentAlignment.dc.html`, drawn by the shared `Dashboard.dc.html`. The approved content row is row 3 in `mockups.md`.

**Components:**
- DashboardViews: the main view and one view for the "More charts" section.
- DashboardDataBuilder: the `government-alignment` module is rewritten.
- The shared value bars (U1, with the U4 option for values beside the bars). No framework change.
- DashboardAccessGate: unchanged. Government alignment stays free (container `government-alignment-dashboard` is kept).

### What the board shows

- **Name and description:** "Government alignment", and the one-line description "How often each party voted the same way as the government parties." The page title changes from "Votes with the government" to "Government alignment" in all 14 languages. The hub's sentence is unchanged.
- **Session:** 2013/14, the newest session with full vote-by-vote records ([Q8], answer A). The build chooses it by the same rule as Close votes: the newest session with at least 200 counted votes. 2013/14 has 479; no later session has more than 46.
- **Finding (the chart heading):** computed: "In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did". See open point 1 for the rule.
- **Main chart:** one bar per party, highest share first, equal shares in party-code order, the value beside each bar. All eight match the board:

  | Party | With the government / counted | Share | Board |
  |---|---|---|---|
  | Centre Party (C) | 479 / 479 | 100 % | 100 % |
  | Christian Democrats (KD) | 479 / 479 | 100 % | 100 % |
  | Liberals (L) | 479 / 479 | 100 % | 100 % |
  | Moderates (M) | 479 / 479 | 100 % | 100 % |
  | Sweden Democrats (SD) | 265 / 437 | 60.6 % | 61 % |
  | Social Democrats (S) | 236 / 449 | 52.6 % | 53 % |
  | Green Party (MP) | 216 / 417 | 51.8 % | 52 % |
  | Left Party (V) | 140 / 376 | 37.2 % | 37 % |

  - Labels use the full party name with its code, through `partyName`, as on Attendance.
  - The export's "no party" row ("-") is left out.
  - The values table under the chart keeps one row per party: share, votes with the government, votes counted.
- **Chart note:** "Share of votes in session 2013/14 where each party voted with the government parties (M, C, L and KD). That is the newest session with full vote-by-vote records." The session and the government parties are filled in from the data. See open point 3 for "FP/L".
- **Data date:** "Data as of 25 June 2014, the last vote of session 2013/14 (479 votes)." The date is stored in `data-dates.json` as 2014-06-25: the newest vote of the chosen session, rule `newest-record`. Today it says 2025-02-26.
- **No period picker** and **no key figures** (FR3.1).
- **More charts: "How has each party's alignment changed term by term?"** with the line "Share of votes with the government, per term since 2002."
  - One line per party across the terms, as Attendance's year-by-year chart draws it, with a values table.
  - See open point 4 for which terms are included.
- **More dashboards:** "Attendance", "Close votes" and "Parties", as on the board. Today the page lists Committee workload.
- **Chart states:** loading, failed (with Try again) and no data come from the framework for each chart (FR1.6).

### Data

- **Sources:** `view_riksdagen_committee_ballot_decision_party_summary.csv` (the per-vote ballot export) and `view_riksdagen_goverment_role_member_sample.csv` (minister roles), unchanged.
- **How alignment is counted:** unchanged, through `governmentAlignment` in `src/browser/shared/analytics/alignment.ts`:
  - the government on a vote's date is every party with a minister that day;
  - the government side is the government parties' combined yes against no;
  - a party is with the government when its own majority matches.
  - Ties are skipped. In 2013/14, 2 of 481 votes are skipped that way, giving the board's 479.
- **The builder module writes:**
  - `government-alignment.csv` (rewritten): the chosen session only. Columns: session, party, with government, counted, votes counted, whether the party was in government, and its seats on the session's last vote (for the finding). Dated 2014-06-25.
  - `government-alignment-terms.csv` (new): every term in the export, per party: with government, counted, votes counted, and whether the term has full records (200 or more votes counted). Feeds the "More charts" section. Dated by the newest vote among the terms it shows.
- **Checks:** every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1).
- **Figures:** if a figure the build computes differs from the board, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **The finding's rule.** The board's sentence compares two parties. The plan computes it as follows:
   - It compares the opposition party that sided with the government most often (SD, 61 %) with the largest opposition party by seats (S, 112 seats).
   - If they are the same party, it says "In {session}, {party} sided with the government most often of the opposition parties".
   - The alternative is a plainer finding naming only the top opposition party.
2. **Whole percent.** The board shows whole percent (61 %), and the plan rounds the bars and the finding to whole percent. The table keeps one decimal (60.6 %) so the figures can be checked. The alternative is one decimal everywhere, as the page has today.
3. **"FP/L".** The board's note says "FP/L", because the Liberals were called Folkpartiet in 2013/14. The data uses "L", and the bar is "Liberals (L)". The plan writes "M, C, L and KD". The alternative writes "FP/L" in the note only.
4. **Terms in "More charts".** The terms after 2014 have very few counted votes: 49, 39 and 9. The plan shows only the terms with full records: 2002–2006, 2006–2010 and 2010–2014. The line says so, and also says that the government changed between terms (S alone until 2006, then M, C, L and KD). The alternative is to show every term, with the thin ones marked.
5. **Two vote counts for one session.** Close votes says 2013/14 has 488 votes, and this page says 479. Close votes counts every vote dated in the session. Government alignment counts the votes tagged 2013/14 that had a clear government side, as the board does. The plan keeps both, and each page's date line says what it counts.

### Boundaries

Only the Government alignment page, its views, its builder module and its locale keys change, plus `partyName` moving to `shared.ts`.

**Shared files:**
- `governmentAlignment` and `governmentPartiesOn` are kept as they are, because they are published helpers.
- Attendance only changes where it imports `partyName`, so its tests are unaffected. Moving the helper is a refactor with the tests green.
- `main.ts` keeps its Government alignment line.
- Close votes, which also reads the ballot export, is unchanged.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new and rewritten view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. The count gains one for `government-alignment-terms.csv`.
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
- **Data access:** the build-time builder module.
- **Business logic:** the views' finding, bars, chart note and term lines.
- **Frontend behaviour:** the page and its section.

There is no server or endpoint layer.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/government-alignment.test.ts tests/dashboard-views/attendance.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts` and record the baseline. Story: US5.1.

### Data access: the government-alignment builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/government-alignment-module.test.ts` (8 tests) against small fixtures with the two exports' real headers, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - The chosen session is the newest with at least 200 counted votes, and a later thin session is passed over.
  - `government-alignment.csv` holds that session's parties with their counts, the government flag and seats, and no "no party" row.
  - A vote with a tied government side is not counted.
  - `government-alignment-terms.csv` has one row per term and party, with the full-records flag.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the chosen session's newest vote date.

  Update the Government alignment cases in `tests/dashboard-summaries/summaries.test.ts`, `data-builder.test.ts` and `build-script.test.ts` (one more prepared file). Story: US5.1 (AC5.1.1, AC5.1.2).
- [x] **Step 3: Green.** Rewrite `scripts/build-dashboard-summaries/modules/government-alignment.ts` and the summary builder `src/browser/dashboard-views/summaries/government-alignment.ts`, and add the new source in `summaries/common.ts`. Story: US5.1.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the eight bars, the 479 votes, the finding and the term figures with the board. Any difference is written down for the maintainer (FR2.3). Story: US5.1.

### Business logic: the views

- [x] **Step 5: Red.** Rewrite `tests/dashboard-views/government-alignment.test.ts` (9 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - There is no period picker: the view offers only the session in the file.
  - The chart has one bar per party, highest first and equal shares in code order. Labels are the full names with codes, the values are whole percent and beside the bars.
  - The finding compares the top opposition party with the largest opposition party, and uses the other wording when they are the same party (open point 1).
  - There are no key figures, no summary, no comparison and no drill-down (AC5.1.1).
  - The table gives share (one decimal), votes with the government and votes counted.
  - The chart note names the session and the government parties from the data, and the date line gives the vote count.
  - Empty data, or another session, gives the empty result.
  - A failed load gives the failed state.
  - The sources are the prepared files only.

  Story: US5.1 (AC5.1.1, AC5.1.2).
- [x] **Step 6: Red.** Write `tests/dashboard-views/government-alignment-terms.test.ts` (4 tests) and record the failing output:
  - One line per party across the full-record terms, oldest first.
  - The table lists each term's share, votes with the government and votes counted per party.
  - The title and line are the board's, with the government-change note.
  - Empty data gives the empty result.

  Story: US5.1.
- [x] **Step 7: Green.**
  - Move `partyName` to `src/browser/dashboard-views/shared.ts` and import it in the Attendance views.
  - Rewrite `src/browser/dashboard-views/government-alignment.ts`, and add `government-alignment-terms.ts` beside it.
  - Add every new text key under `dashboardViews.governmentAlignment.*` and `dashboardViews.governmentAlignmentTerms.*` in all 14 locale files, and remove the keys only the old view used. Update `i18n/text-rules.json`.

  Story: US5.1.
- [x] **Step 8: Refactor.** Remove duplication with the tests green, including Attendance's own test file (it is run because its import changed). ESLint and `tsc` must be clean. Story: US5.1.

### Frontend behaviour: the page

- [x] **Step 9: Red.** Write `tests/public-pages/government-alignment-page.test.ts` (6 tests) and update the Government alignment case in `tests/dashboard-views/pages.test.ts` (2 tests). Record the failing output. The page tests check:
  - The page has the board's name and description.
  - It has the framework section and 1 "More charts" section with a question title.
  - It shows no summary box, key figures or subscriber-only parts.
  - "More dashboards" lists Attendance, Close votes and Parties.
  - The title, meta description and JSON-LD describe the new content, with `isAccessibleForFree` kept.
  - The page stays free in the access policy.

  The page entry test checks that it mounts the main view and the section view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US5.1 (AC5.1.1).
- [x] **Step 10: Red.** Add Government alignment tests to `cypress/e2e/dashboard-framework.cy.js` and `cypress/e2e/dashboards-direction-a.cy.js`. They check:
  - The eight bars with full names and whole-percent values beside them, and no period picker.
  - The finding and the date line.
  - The term chart and its table.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 11 against the existing build. Story: US5.1.
- [x] **Step 11: Green.**
  - Update `dashboards/government-alignment.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the breadcrumb-style back link as on Close votes; the description; the framework section; the "More charts" section; and the related list.
  - Point `src/browser/dashboard-views/pages/government-alignment.ts` at both views.
  - Update `tests/dashboard-pages.test.js` and any fixture that named the old layout, only where it references Government alignment.

  Story: US5.1 (AC5.1.1).
- [x] **Step 12: Refactor.** Run HTMLHint on `dashboards/government-alignment.html` and `npm run check:interface-text`, then tidy. Story: US5.1.

### Build, preview and the maintainer's review

- [x] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US5.1.
- [x] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Story: US5.1.
- [x] **Step 15: Maintainer review (FR3.2).** Show the maintainer the dashboard on the local preview, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US5.1 (AC5.1.3).
- [x] **Step 16: Story records.**
  - Mark Government alignment approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new and rewritten files.

  Story: US5.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US5.1 AC5.1.1 | 2, 5, 7, 9, 11, 13, 14 |
| US5.1 AC5.1.2 | 2, 5 (2013/14, per [Q8]) |
| US5.1 AC5.1.3 | 15, 16 |

The exact wording of AC5.1.1–AC5.1.3 is in `inception/user-stories/stories.md`; the developer checks each against it in Step 13.

## Files

| Action | Path |
|---|---|
| modify | `scripts/build-dashboard-summaries/modules/government-alignment.ts`, `src/browser/dashboard-views/summaries/government-alignment.ts`, `src/browser/dashboard-views/summaries/common.ts`, `src/browser/dashboard-views/summaries.ts` |
| modify | `src/browser/dashboard-views/government-alignment.ts`, `src/browser/dashboard-views/pages/government-alignment.ts`, `src/browser/dashboard-views/shared.ts` (`partyName`), `src/browser/dashboard-views/attendance.ts` and `attendance-years.ts` (import only), `dashboards/government-alignment.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| create | `src/browser/dashboard-views/government-alignment-terms.ts` |
| create | `tests/dashboard-summaries/government-alignment-module.test.ts`, `tests/dashboard-views/government-alignment-terms.test.ts`, `tests/public-pages/government-alignment-page.test.ts` |
| modify | `tests/dashboard-views/government-alignment.test.ts`, `tests/dashboard-views/pages.test.ts`, `tests/dashboard-summaries/summaries.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-hooks.json` (Government alignment entry) |
| modify | `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-direction-a.cy.js` (Government alignment tests only), `docs/features/epic-01-parliament-dashboards.md` (Government alignment status only) |
| generated | `cia-data/summaries/government-alignment.csv`, `cia-data/summaries/government-alignment-terms.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Your refined-mockups answer [Q8] (vote-by-vote dashboards show 2013/14) sets the session. It is chosen by the rule "newest session with at least 200 counted votes", so a future fuller session would be picked up. This replaces AC5.1.2's session 2023/24.
- [assumption] The values table stays under the chart, as on every other dashboard. The board does not draw it.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content, in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR3.2).
- The five open points above are settled at plan approval.
