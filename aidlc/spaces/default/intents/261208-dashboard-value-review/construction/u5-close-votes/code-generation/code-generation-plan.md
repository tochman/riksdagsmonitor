# Code Generation Plan: U5 Close votes (u5-close-votes)

## Summary

- **Builds:** the free Close votes dashboard as drawn on its refined board.
  - One bar per vote for the seven closest votes of session 2013/14, smallest margin first. Each bar has its margin and "yes 141, no 140" beside it.
  - A computed finding and the data date (25 June 2014).
  - A "More charts" section, "How many votes were close in each session?", with one bar per session.
  - The session picker and the three key figures are removed, because this is a free board (FR3.1).
- **Touches:**
  - the close-votes builder module and summary builder;
  - the Close votes view (rewritten), 1 new view and the page entry;
  - one more small option in the shared value bars (a detail text beside each value);
  - `dashboards/close-votes.html`;
  - the 14 locale files.
- **Tests:** about 28 new or changed Vitest tests in 6 files, plus updated Close votes tests in the two Cypress specs. The maintainer approves the dashboard on the local preview.

## Scope

**Story:** US4.1 (AC4.1.1–AC4.1.5). Requirements FR3.1, FR3.2, FR1.6, FR1.7, FR2.2 (as revised by refined-mockups [Q8]) and FR2.6, built on US1.3 and US1.4 (U1).

**Build reference:** the refined Close votes board, `inception/refined-mockups/canvas/project/CloseVotes.dc.html`, drawn by the shared `Dashboard.dc.html`. The approved content row is row 2 in `mockups.md`.

**Components:**
- DashboardViews: the main view and one view for the "More charts" section.
- DashboardDataBuilder: the `close-votes` module is rewritten.
- The shared value bars (U1, extended in U4) gain one option.
- DashboardAccessGate: unchanged. Close votes stays free (container `close-votes-dashboard` is kept).

### What the board shows

- **Name and description:** "Close votes", and the one-line description "The votes in the chamber decided by the smallest margins." The description is a new page-only text key; the hub's sentence is unchanged.
- **Session:** 2013/14, the newest session with full vote-by-vote records ([Q8], answer A). The build chooses it by rule, not by a fixed value: the newest session with at least 200 recorded votes. 2013/14 has 488; no later session has more than 46.
- **Finding (the chart heading):** computed: "In 2013/14, two votes were decided by a single vote".
  - It counts the votes in the session with a margin of 1, using plural forms.
  - With no such vote, it says "In {session}, the closest vote was decided by {margin} votes".
- **Main chart:** the seven closest votes, smallest margin first, with equal margins newest first. They match the board:

  | # | Vote | Margin | Beside the bar |
  |---|---|---|---|
  | 1 | FiU14, 10 Apr 2014 | 1 | yes 141, no 140 |
  | 2 | FiU15, 24 Oct 2013 | 1 | yes 153, no 154 |
  | 3 | TU17, 17 Jun 2014 | 3 | yes 159, no 156 |
  | 4 | CU10, 27 Mar 2014 | 3 | yes 144, no 141 |
  | 5 | FiU16, 11 Dec 2013 | 3 | yes 159, no 156 |
  | 6 | AU5, 26 Mar 2014 | 4 | yes 160, no 156 |
  | 7 | UU20, 10 Jun 2014 | 14 | yes 155, no 141 |

  - Each label is "{title} ({report}), {date}".
  - The values table under the chart keeps one row per vote with a link to the vote (or its article), the date, yes, no and margin.
- **Chart note:** "The closest votes of session 2013/14, the newest session with full vote-by-vote records, smallest margin first. Each bar is the margin; yes against no beside it. Equal margins are listed newest first." The FiU18 sentence follows; see open point 1.
- **Data date:** "Data as of 25 June 2014, the last vote of session 2013/14. Later sessions hold too few recorded votes to rank." The date is stored in `data-dates.json` as 2014-06-25 (the newest vote in the chosen session, rule `newest-record`). The longer wording goes in "What this shows", as on Attendance.
- **No period picker** and **no key figures** (FR3.1).
- **More charts: "How many votes were close in each session?"** with the line "Votes won by fewer than 10 votes, session by session since 2002/03."
  - One bar per session, with the value beside it: the number of votes with a margin under 10.
  - Its table gives each session's votes, close votes and their share.
  - See open point 3 for which sessions are included.
- **More dashboards:** "Attendance", "Government alignment" and "Coalitions", as on the board. Today the page lists Committee workload.
- **Chart states:** loading, failed (with Try again) and no data come from the framework for each chart (FR1.6).

### Data

- **Source:** `cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv`, the per-vote ballot export, unchanged. Votes are counted as today (ballot plus concern, sessions cut by vote date).
- **The builder module writes:**
  - `close-votes.csv` (rewritten): session, rank, vote id, ballot id, committee report, title, vote date, yes, no, margin. It holds the closest votes of the chosen session only (the top 7, after any left-out vote). Dated by that session's newest vote (2014-06-25).
  - `close-votes-sessions.csv` (new): session, votes, close votes (margin under 10), and whether the session has full records (200 or more votes). It covers every session in the export and feeds the "More charts" section. Dated by the newest vote among the sessions it shows.
- **Checks:** every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1).
- **Figures:** if a figure the build computes differs from the board, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **FiU18 is not a fault in the source.** The board leaves out FiU18 (21–18) as "a fault in the source: its record holds only 39 votes". The export shows 21 yes, 18 no, 268 abstaining and 42 absent, which adds up to all 349 seats. So it is a real vote where most members abstained. Two choices:
   - **A (recommended).** Keep the board's seven bars and leave out votes where fewer than half the seats voted yes or no. The note says plainly why: "One vote (FiU18, 21–18) is left out: 268 members abstained, so only 39 voted yes or no."
   - **B.** Include FiU18. It becomes bar 4 (margin 3), and UU20 drops off the seven.
2. **Titles.** The board shortens three source titles, and the plan shows the export's titles as they are:
   - FiU15 is "Fråga om återtagande av förslag om höjd skiktgräns för statlig inkomstskatt" (the board says "Höjd skiktgräns för statlig inkomstskatt").
   - FiU16 is "Ändring av riksdagens beslut om höjd nedre skiktgräns för statlig inkomstskatt" (the board says "Nedre skiktgräns för statlig inkomstskatt").
   - TU17 is "Luftartsfrågor", a typo in the source (the board says "Luftfartsfrågor").

   Long labels wrap. The alternative is a small, named list of corrected titles for these three votes.
3. **Sessions in "More charts".** Sessions after 2013/14 hold 1 to 46 recorded votes, so a count of close votes there means little. The plan shows only sessions with full records (2002/03 to 2013/14), and the line says so. The alternative is to show every session, with the thin ones marked.
4. **Seven bars.** The board draws seven. The plan shows the seven closest votes. The next one is TU18 with a margin of 17.

### Boundaries

Only the Close votes page, its views, its builder module, its locale keys and the one value-bar option change.

**Shared files:**
- The value bars only gain the detail option. Existing charts keep their behaviour; a test checks this.
- `closestVotes` in `src/browser/shared/analytics/close-votes.ts` is kept as it is. It is a published helper, and the left-out rule lives in the builder.
- `main.ts` keeps its Close votes line.
- Government alignment also reads the ballot export; it is unchanged.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review). The vote titles stay in Swedish in every language, as they come from the source.
- **Coverage:** the new and rewritten view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. The count gains one for `close-votes-sessions.csv`.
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
- **Business logic:** the views' finding, bars, details and session counts.
- **Frontend behaviour:** the page, its section and the value-bar option.

There is no server or endpoint layer.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/close-votes.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-framework/render-parts.test.ts` and record the baseline. Story: US4.1.

### Data access: the close-votes builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/close-votes-module.test.ts` (8 tests) against small fixtures with the export's real header, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - The chosen session is the newest with at least 200 recorded votes, and a later thin session is passed over.
  - `close-votes.csv` holds the 7 closest votes of that session, smallest margin first, with equal margins newest first.
  - A vote where fewer than half the seats voted yes or no is left out (if open point 1 is A).
  - `close-votes-sessions.csv` has one row per session with its votes, close votes under 10 and the full-records flag.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the chosen session's newest vote date.

  Update the Close votes cases in `tests/dashboard-summaries/summaries.test.ts`, `data-builder.test.ts` and `build-script.test.ts` (one more prepared file). Story: US4.1 (AC4.1.1–AC4.1.4).
- [x] **Step 3: Green.** Rewrite `scripts/build-dashboard-summaries/modules/close-votes.ts` and the summary builder `src/browser/dashboard-views/summaries/close-votes.ts`. Story: US4.1.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the seven votes, the finding and the session counts with the board. Any difference is written down for the maintainer (FR2.3). Story: US4.1.

### Business logic: the views

- [x] **Step 5: Red.** Rewrite `tests/dashboard-views/close-votes.test.ts` (9 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - There is no period picker: the view offers no periods.
  - The chart has one bar per vote in order, labelled "{title} ({report}), {date}", with the margin beside it and "yes N, no N" as its detail.
  - The finding counts the single-vote margins with plural forms, and falls back to the closest margin when there are none.
  - There are no key figures, no summary, no comparison and no drill-down (AC4.1.1).
  - The table rows link to the vote or its article.
  - The chart note and the data date come from the text keys and the dates file.
  - Empty data gives the empty result.
  - A failed load gives the failed state.
  - The sources are the prepared files only.

  Story: US4.1 (AC4.1.1, AC4.1.2, AC4.1.4).
- [x] **Step 6: Red.** Write `tests/dashboard-views/close-votes-sessions.test.ts` (4 tests) and record the failing output:
  - One bar per full-records session, oldest first, valued at its close votes, with the value beside it.
  - The table lists votes, close votes and their share.
  - The title and line are the board's.
  - Empty data gives the empty result.

  Story: US4.1 (AC4.1.4).
- [x] **Step 7: Red.** In `tests/dashboard-framework/render-parts.test.ts`, add 3 tests:
  - A value-bar chart with a detail per bar shows it beside the value.
  - A chart without details draws as before.
  - The detail is part of the row's text, so it is read out with the value.

  Record the failing output. Story: US4.1 (FR1.7).
- [x] **Step 8: Green.**
  - Add the optional per-bar `details` to the chart spec and the value bars.
  - Rewrite `src/browser/dashboard-views/close-votes.ts`, and add `close-votes-sessions.ts` beside it.
  - Add every new text key under `dashboardViews.closeVotes.*` and `dashboardViews.closeVotesSessions.*` in all 14 locale files, and remove the keys only the old view used. Update `i18n/text-rules.json`.

  Story: US4.1.
- [x] **Step 9: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US4.1.

### Frontend behaviour: the page

- [x] **Step 10: Red.** Write `tests/public-pages/close-votes-page.test.ts` (6 tests) and update the Close votes case in `tests/dashboard-views/pages.test.ts` (2 tests). Record the failing output. The page tests check:
  - The page has the board's description.
  - It has the framework section and 1 "More charts" section with a question title.
  - It shows no summary box, key figures or subscriber-only parts.
  - "More dashboards" lists Attendance, Government alignment and Coalitions.
  - The title, meta description and JSON-LD describe the new content, with `isAccessibleForFree` kept.
  - The page stays free in the access policy.

  The page entry test checks that it mounts the main view and the section view. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US4.1 (AC4.1.1, AC4.1.4).
- [x] **Step 11: Red.** Update the Close votes tests in `cypress/e2e/dashboard-framework.cy.js` and `cypress/e2e/dashboards-direction-a.cy.js`. They check:
  - The seven bars with margins and yes/no beside them, and no period picker.
  - Every table row links to its vote or article.
  - The sessions chart.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 12 against the existing build. Story: US4.1.
- [x] **Step 12: Green.**
  - Update `dashboards/close-votes.html` to the board: title, meta description, keywords and JSON-LD; the description; the framework section; the "More charts" section; and the related list.
  - Point `src/browser/dashboard-views/pages/close-votes.ts` at both views.
  - Update `tests/dashboard-pages.test.js` and any fixture that named the old layout, only where it referenced Close votes.

  Story: US4.1 (AC4.1.1, AC4.1.4).
- [x] **Step 13: Refactor.** Run HTMLHint on `dashboards/close-votes.html` and `npm run check:interface-text`, then tidy. Story: US4.1.

### Build, preview and the maintainer's review

- [x] **Step 14: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US4.1.
- [x] **Step 15: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Story: US4.1.
- [x] **Step 16: Maintainer review (FR3.2).** Show the maintainer the dashboard on the local preview, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. The dashboard is marked done only after the maintainer approves it. Story: US4.1 (AC4.1.5).
- [x] **Step 17: Story records.**
  - Mark Close votes approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Update the `@module` headers of the new and rewritten files.

  Story: US4.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US4.1 AC4.1.1 | 5, 8, 10, 12, 14, 15 |
| US4.1 AC4.1.2 | 2, 5 (2013/14, per [Q8]) |
| US4.1 AC4.1.3 | 2, 3, 5 (the closest votes and their links) |
| US4.1 AC4.1.4 | 2–13 |
| US4.1 AC4.1.5 | 16, 17 |

The exact wording of AC4.1.1–AC4.1.5 is in `inception/user-stories/stories.md`; the developer checks each against it in Step 14.

## Files

| Action | Path |
|---|---|
| modify | `scripts/build-dashboard-summaries/modules/close-votes.ts`, `src/browser/dashboard-views/summaries/close-votes.ts` |
| modify | `src/browser/dashboard-views/close-votes.ts`, `src/browser/dashboard-views/pages/close-votes.ts`, `src/browser/dashboard-framework/chart.ts` and `types.ts` (the detail option), `dashboards/close-votes.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| create | `src/browser/dashboard-views/close-votes-sessions.ts` |
| create | `tests/dashboard-summaries/close-votes-module.test.ts`, `tests/dashboard-views/close-votes-sessions.test.ts`, `tests/public-pages/close-votes-page.test.ts` |
| modify | `tests/dashboard-views/close-votes.test.ts`, `tests/dashboard-views/pages.test.ts`, `tests/dashboard-summaries/summaries.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-framework/render-parts.test.ts`, `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-hooks.json` (Close votes entry) |
| modify | `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-direction-a.cy.js` (Close votes tests only), `docs/features/epic-01-parliament-dashboards.md` (Close votes status only) |
| generated | `cia-data/summaries/close-votes.csv`, `cia-data/summaries/close-votes-sessions.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Your refined-mockups answer [Q8] (vote-by-vote dashboards show 2013/14) sets the session, chosen by the rule "newest session with at least 200 recorded votes" so a future fuller session would be picked up.
- [assumption] The values table stays under the chart with links to each vote, as on every other dashboard; the board does not draw it.
- [assumption] The page title, meta description, keywords and JSON-LD are rewritten for the new content. The title is updated in all 14 languages.
- [assumption] The maintainer's review on the preview (Step 16) is the dashboard's approval (FR3.2).
- The four open points above are settled at plan approval.
