# Code Generation Plan: U12 Politician (u12-politician)

## Summary

- Builds: the Politician subscriber dashboard as drawn on its refined board, the figures of the 349 member profile pages that U2 laid out, and profile links for member names on Attendance and Parties.
- Touches: a new builder module, the main view `src/browser/dashboard-views/existing/politician.ts` (rewritten), 3 new "More charts" views, a page entry, `politician-dashboard.html`, `src/browser/main.ts`, the member profile figures (`profile-view.ts` and a new `member-figures.ts`), the Attendance lookup and Parties drill-down, the 14 locale files, and the removal of `src/browser/dashboards/politician-dashboard.ts` and its demo banner.
- Tests: about 55 new Vitest tests in 7 files, the Politician Cypress spec rewritten, and a member profile check. The maintainer approves the dashboard and a member profile on the local subscriber preview.

## Scope

**Stories:** US11.1 (AC11.1.1–AC11.1.5) and US11.2 (AC11.2.2–AC11.2.6; AC11.2.1, one page per member, was built by U2 and is re-checked here). Requirements FR2.3, FR2.6, FR4.1, FR4.2, FR4.3, FR5.1, FR6.3, FR6.4, FR6.5, FR6.6, FR6.7, NFR6 and NFR7, built on U1, U2 and U4.

### What the board shows

- **Name and description:** "Politician", and "What each member of the Riksdag does: documents, votes and attendance." A new page-only text key; the hub's sentence is unchanged.
- **Measure switch:** "Measure": Documents (default), Votes cast, Absence. It uses the framework's period control with a measure label, as Pre-election does. See open point 4.
- **No comparison bar,** as drawn: the member exports hold one "last year" figure with no earlier one.
- **"In short":** sentences built from the numbers:
  1. "A few members write most of the Riksdag's documents. In the last year, 68 of 349 members wrote half of them, and the typical member wrote 22."
  2. "Six of the ten most active writers are Green Party members." (The board says five; the data says six: open point 2.)
  3. "Pick a member to see their year in figures and open their profile."
- **Key figures (4):** 22, "Documents the typical member wrote last year" (the median); 68, "Members who wrote half of all documents"; 10, "Members who wrote 100 or more"; 349, "Members serving now". All four match the board.
- **Data date and citation:** see open point 1.
- **Finding:** computed from the numbers. The board says "Ten members wrote one in seven of the Riksdag's documents last year", but the ten wrote 1,541 of 9,978 (15.4 %, about one in six), so the built finding reads "Ten members wrote 15 % of the Riksdag's documents last year" (open point 2).
- **Main chart:** the ten serving members highest on the picked measure, most first, ties in name order, the value beside each bar, labelled "<name> (<party>)", a member with no party as "(independent)". Documents: 205, 192, 184, 150, 139, 136, 127, 104, 103, 101, as on the board.
  - Chart note per measure, for example "Documents (motions, questions and other papers) written in the last year. The ten most active serving members."
  - The values table lists the ten with their party and value.
- **Drill-down, "<name>: the last year in figures":** documents last year, documents in all, absent from votes in the last year (%), votes in the last year, "The full record is on the profile.", and "Open this member's profile" linking to `../profiles/members/<person id>.html` (AC11.1.3). Votes and absence come from the member risk summary, so the 18 serving members who are not in it show "n/a" with the reason (open point 3). The panel has its own loading, failed and empty states ([Q4]).
- **More charts (3),** each a framework view in its own section with the board's question as title:
  1. "How many documents do most members write?": serving members by documents last year, as bars over fixed bands (0, 1–9, 10–24, 25–49, 50–99, 100+). The framework has no histogram type; bars over band labels are the nearest.
  2. "Look up a member": a name field with suggestions; the match shows the member's party and documents last year and links to their profile. Built from the Attendance lookup's pattern, as a framework section.
  3. "How experienced is the chamber?": serving members by years in the Riksdag, in bands 0–3, 4–7, 8–11, 12–15, 16+ (119, 109, 71, 25, 25).
- **Dropped:** the "Work In Progress - Demo Data" banner; the old module's four top-10 lists ("Productive" sorted by votes, Influential, Rising Stars, Controversial), the career trajectory chart, the productivity-against-influence bubbles and the Chart.js experience chart; the "Members per risk level" framework view (the Risk dashboard, U17, has its own) (AC11.1.5, FR2.1).
- **More dashboards:** Parties, Risk and Ministers, as on the board.
- **Locked view:** the "what you get" list is rewritten for Politician ([Q5] B).
- **Head text:** the page `<title>`, meta description, keywords and JSON-LD are rewritten to the new content.

### What the member profile shows

- **Free view:** the free figure from U2, attendance in the last year (100 − the risk summary's `annual_absence_rate`), unchanged.
- **Subscriber view:**
  - **Summary,** built from the numbers: "<Name> has sat for <party> since <year>. They were present for <P> % of votes in the last year, <more than / less than / the same as> the party and the chamber, and voted against the party line in <R> % of votes. They wrote <N> documents last year; the typical member wrote 22."
  - **Key figures (4):** votes present for in the last year (%); votes against the party line in the last year (open point 5); votes in the chamber in the last year (the member's own `annual_vote_count`, open point 3); documents written last year, with the median in the label.
  - **Comparison bars:** "Attendance: <name>, the party and the chamber": the member's share in the last year, the party's and the chamber's in 2025 from the Attendance file (U4).
  - **Committees and roles:** from U2, unchanged ("dates are not in the data").
  - **Votes tab:** U2's tab, read through the server-checked members' file (`/api/members-file?path=voting-history/<id>.json`); a free visitor never receives it (AC11.2.3). Unchanged.
- **Left out:** the "Votes against the party" tab: the voting record does not hold how each party voted, so no vote can be marked as against the party (open point 6). The locked item "Every vote against the party line" becomes "How often they vote against the party line".
- **Constituency and photo** (AC11.2.4): settled in refined mockups [Q3]: initials on the party colour and no constituency, as U2 built. Nothing changes here.

### Member names elsewhere (AC11.2.5)

- **Attendance:** the member lookup's result names the member as a link to their profile when the person is in `profile-index.csv`; otherwise plain text.
- **Parties:** each member in the "voted against the party" drill-down links to their profile when `has_profile` is set; a former member stays plain text with the existing note.
- **Politician:** every drill-down and lookup result links to the profile (all are serving members).

### Data

- **New prepared file `politician-members.csv`,** one row per serving member (`active_parliament = t`, 349 rows, about 30 KB): `person_id, name, party, days, documents_last_year, documents_total, votes_last_year, absence_rate, rebel_rate, in_risk_summary, profile`.
  - From `view_riksdagen_politician_sample.csv`: party, days in the Riksdag, `documents_last_year`, `total_documents`.
  - From the member risk summary `risk/view_politician_risk_summary_sample.csv`: `annual_vote_count`, `annual_absence_rate`, `annual_rebel_rate`. Its own `documents_last_year` is not used: 310 of 331 rows are 0.
  - The file is checked against the 1 MB limit, its columns with `requireColumns`, and it is dated in `data-dates.json`.
  - Person ids are read as text, so leading zeros and length are kept; a bad record (empty or malformed person id, unknown party code, a member listed twice) fails the build, naming the person id (AC11.2.6).
- **Profile figures:** a new `src/browser/profiles/member-figures.ts` builds the member's figures in the browser from `politician-members.csv` and `attendance.csv`, with all text from locale keys, as `minister-figures.ts` does. `profile-view.ts` stops asking for `/cia-data/summaries/people/members/<id>.json`, which nothing writes (the builder cannot write sub-folders, and one file per member could not serve 14 languages). This changes U2's contract, as U11 did for ministers (open point 7).
- **Sources named:** every figure names its export and column (FR2.4).
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3 and FR4.2, to settle at plan approval)

1. **Data date.** The board says "29 August 2026". That is the newest record in the risk summary (votes, absence, the free figure). The documents export says only "last year" and has no date for its window; its newest document is dated 3 July 2026. The plan dates the page and profile 29 August 2026 (the risk summary, as the free figure already is) and says in the chart note that documents are "as counted in the member export, newest document 3 July 2026". The alternative dates documents 3 July 2026 on their own line.
2. **Six Green Party members, not five, and 15 %, not one in seven.** Of the ten most active writers, six sit for MP, and together the ten wrote 15.4 % of all documents. The summary and finding are built from the data, so they say six and 15 %. The third member sits for no party and is shown "(independent)", as on the board.
3. **Votes in the last year differ per member.** The board shows 971 for everyone; 292 of the 331 serving members in the risk summary have 971, 39 have fewer (as low as 24), and 18 serving members are not in it at all. The plan shows each member's own count, and "n/a" with the reason "not in the member risk summary" for the 18.
4. **"Votes cast" makes a flat chart.** With most members at 971, the ten highest are all 971 and the order is only by name. The plan keeps the switch as drawn. The alternative replaces "Votes cast" with "Votes against the party line" (the rebel rate).
5. **Votes against the party line is a rate, not a count.** The risk summary holds `annual_rebel_rate` (% of the member's votes in the last year); the only count (`total_rebellions` in the voting anomaly export) has no time window and covers 290 of 349 members. The plan shows "<R> % of votes against the party line in the last year". The alternative shows the all-time count, with "n/a" for the 59 members who are not in that export.
6. **No "Votes against the party" tab.** The members' voting record (from the Riksdag vote list) holds each vote and how the member voted, but not how their party voted, so it cannot pick out votes against the party. The plan leaves the tab out and rewords the locked item. The alternative adds the party's majority to the nightly members' content build, a change to the server-side files outside this unit.
7. **Profile figures from one file, built from text keys.** As for ministers: `profile-view.ts` reads the member's row from `politician-members.csv` instead of a per-member JSON file, a change to U2's contract.
8. **The page keeps its address,** `/politician-dashboard.html` at the site root, not `dashboards/`: the sitemap, the hub, the Parties drill-down and older links point at it.
9. **Requirement text.** FR6.3 and AC1.5.2 were already updated in U11 for the one free figure. Nothing more to change.

### Boundaries

Only the Politician page, its views, its builder module, its old module, the member profile figures, the member-name links on Attendance and Parties, and their locale keys change.

**Shared files:**
- `main.ts` changes only on its Politician page line (`loadDashboard` becomes `loadFrameworkView`). The `chart-globals` tests that pin that line are updated.
- `src/browser/profiles/profile-view.ts` changes for member profiles only; minister profiles keep their behaviour.
- `src/browser/dashboard-views/attendance-member.ts` changes only its result line (the link). `src/browser/dashboard-views/existing/parties.ts` changes only `drillItems` (the `href`).
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`: the contracts read only by the deleted module are removed; new `politician` contracts cover the builder's inputs; contracts still read elsewhere move to their remaining reader.
- `scripts/build-dashboard-summaries/modules/profiles.ts` is not changed: the member free figure stays as U2 built it.
- The members' server files (`supabase/functions/`, `scripts/build-members-content*`) are not changed.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only (the old `innerHTML` goes with the old module), `data-testid` on new interactive elements (the measure switch, the lookup field and button), and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view, builder and profile files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** its expected count gains this module's file.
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

The plan follows the contract's TDD order for the layers that apply. There is no database, and no API or endpoint layer: the members' server file is used as U2 built it. The project structure and runner already exist.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts tests/profiles/profile-view.test.ts` plus the existing Attendance lookup and Parties view tests, and record the baseline. Stories: US11.1, US11.2.

### Data access: the politician builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/politician-module.test.ts` (9 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its one file.
  - `politician-members.csv` holds serving members only (`active_parliament = t`), with documents from the politician export and votes, absence and rebel rate from the risk summary.
  - A serving member missing from the risk summary has empty vote fields and `in_risk_summary = no`; the risk summary's own `documents_last_year` is not read.
  - Person ids keep their leading zeros and length (AC11.2.6).
  - A bad record (empty or malformed person id, unknown party code, a member listed twice) fails the build, naming the person id (AC11.2.6).
  - The profile flag is set from the profile index rule (every serving member).
  - A missing column fails the build, naming the file and the column.
  - The file is under 1 MB.
  - `data-dates.json` gets the file's date (the risk summary's newest record).

  Update `tests/dashboard-summaries/data-builder.test.ts` and `build-script.test.ts` (one more prepared file). Stories: US11.1 (AC11.1.1, AC11.1.2), US11.2 (AC11.2.2, AC11.2.6).
- [x] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/politician.ts` with its sources in `src/browser/dashboard-views/summaries/politician.ts`. Stories: US11.1, US11.2.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the file's row count and size, and compare with the board and the research figures:
  - the ten bars for each measure, and the four key figures (22, 68, 10, 349);
  - the drill-down for the first member (205, 1,881, 3.6 %, 971);
  - the two band charts (experience 119, 109, 71, 25, 25);
  - one member profile's figures.

  Any difference is written down for the maintainer (FR2.3). Stories: US11.1, US11.2.

### Business logic: the views and the profile figures

- [x] **Step 5: Red.** Move the Politician cases out of `tests/dashboard-views/existing.test.ts` into `tests/dashboard-views/politician.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The measure switch offers Documents, Votes cast and Absence, Documents first, and no comparison bar.
  - The bars: the ten highest on the measure, most first, ties in name order, "(independent)" for no party.
  - The summary sentences, the finding and the four key figures are built from the numbers (median, half of all documents, 100 or more, serving members).
  - The drill-down shows the member's four figures and links to `../profiles/members/<id>.html` (AC11.1.3); a member not in the risk summary shows "n/a" with the reason.
  - The drill-down's loading, failed and empty states.
  - The data date line and the citation.
  - The sources are the prepared files only, and each figure names its export.
  - A failed load gives the failed state, never invented values; empty data gives the empty result.

  Stories: US11.1 (AC11.1.1–AC11.1.3).
- [x] **Step 6: Red.** Write `tests/dashboard-views/politician-more-charts.test.ts` (9 tests, 3 per view) and record the failing output:
  - Documents bands: members counted in each band, bands in order, and its table.
  - Lookup: suggestions from the members' names; a match shows party and documents and links to the profile; no match says so.
  - Experience bands: members counted by years in the Riksdag, and its table.
  - Each has the board's title and line, and empty data gives the empty result.

  Story: US11.1 (AC11.1.5).
- [x] **Step 7: Red.** Extend the profile-view tests (7 tests) for member profiles, and record the failing output. The tests check:
  - The summary, the four key figures and the attendance bars (member, party 2025, chamber 2025) are built from the member's row and `attendance.csv`, through locale keys.
  - The rebel figure is a rate in the last year (open point 5).
  - A member not in the risk summary shows "n/a" with its reason.
  - No request goes to `/cia-data/summaries/people/members/`.
  - The Votes tab still reads the members' file only for a subscriber (AC11.2.3).
  - A failed load gives the failed state.
  - Minister profiles are unchanged.

  Story: US11.2 (AC11.2.2, AC11.2.3).
- [x] **Step 8: Red.** Extend the Attendance lookup and Parties view tests (4 tests) and record the failing output: a member with a profile is a link to it; a former member without one stays plain text (AC11.2.5). Story: US11.2 (AC11.2.5).
- [x] **Step 9: Green.**
  - Rewrite `src/browser/dashboard-views/existing/politician.ts`, and add the three "More charts" views beside it.
  - Add `src/browser/profiles/member-figures.ts` and change `src/browser/profiles/profile-view.ts` for member profiles.
  - Add the links in `attendance-member.ts` and `existing/parties.ts`.
  - Add every new text key (description, summary, figures, finding, notes per measure, drill-down, the three charts, `youGet.*`, and the member profile summary, figures and bars) in all 14 locale files. Remove the keys only the old module and the risk-level view used, and the demo-banner key. Update `i18n/text-rules.json`.

  Stories: US11.1, US11.2.
- [x] **Step 10: Refactor.** Remove duplication with the tests green (the member and minister figure builders share their formatting helpers). ESLint and `tsc` must be clean. Stories: US11.1, US11.2.

### Frontend behaviour: the page and the profile

- [x] **Step 11: Red.** Write `tests/public-pages/politician-page.test.ts` (7 tests) and `tests/dashboard-views/politician-page-entry.test.ts` (3 tests). Update the Politician cases in `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-framework/chart-globals.test.ts`, `tests/dashboards/no-invented-values.test.ts` and the member profile's locked-list check. Record the failing output. The page tests check:
  - The page has the board's name and description inside the gate.
  - It has the framework section and 3 "More charts" sections with question titles, inside the gate's area.
  - The "Work In Progress - Demo Data" banner is gone (AC11.1.5).
  - The locked view lists what subscribers get on Politician, and none of the subscriber parts (AC11.1.4).
  - "More dashboards" lists Parties, Risk and Ministers.
  - The title, meta description and JSON-LD describe the new content.
  - None of the old charts' elements remain.

  The page entry test checks that it mounts the main view and the three section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Stories: US11.1 (AC11.1.1, AC11.1.4, AC11.1.5), US11.2 (AC11.2.2).
- [x] **Step 12: Red.** Rewrite the Politician Cypress spec in `cypress/e2e/dashboards-per-chart/` for the new page, as `ministers.cy.js` was. Update the Politician entries in `_helpers.js` and `all-dashboards.cy.js`. Extend `cypress/e2e/profiles.cy.js` with a member profile check: a subscriber sees the four figures and the attendance bars, and a free visitor the free figure only. Add a check that a Parties drill-down member links to a profile page that exists. The tests check:
  - A free visitor sees the locked view only.
  - A subscriber sees the summary, the four figures, the ten bars and the measure switch; picking Absence changes the bars.
  - Opening a bar shows the member's figures and a profile link to a page that exists.
  - The three "More charts" sections draw, and the lookup finds a member and links to the profile.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 13 against the existing build. Stories: US11.1, US11.2.
- [x] **Step 13: Green.**
  - Update `politician-dashboard.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the description; remove the demo banner; the framework section and three "More charts" sections inside `#politician-dashboard`; the locked-view list; and the related list.
  - Update the member profile's locked list in `scripts/generate-content-pages/profiles.ts` ("How often they vote against the party line" in place of "Every vote against the party line").
  - Add `src/browser/dashboard-views/pages/politician.ts` and point the Politician page line in `main.ts` at it.
  - Delete `src/browser/dashboards/politician-dashboard.ts`, its tests and fixtures that only it uses, and update the CSV contracts.

  Stories: US11.1 (AC11.1.1, AC11.1.5), US11.2.
- [x] **Step 14: Refactor.** Run HTMLHint on `politician-dashboard.html` and `npm run check:interface-text`, then tidy. Stories: US11.1, US11.2.

### Build, preview and the maintainer's review

- [x] **Step 15: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Check each acceptance criterion against `inception/user-stories/stories.md`. Stories: US11.1, US11.2.
- [x] **Step 16: Preview build.** Run `npm run build` (needed for the preview and Cypress; about 15 minutes). Check the build reports 349 member profile pages and stays well within the 90-minute CI timeout (AC11.2.1). Then run the Politician spec, `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/all-dashboards.cy.js` and `cypress/e2e/profiles.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Stories: US11.1, US11.2.
- [x] **Step 17: Maintainer review and story records (FR4.3).**
  - Show the dashboard and one member profile to the maintainer on the local subscriber preview (port 4180), free and subscribed, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval.
  - Then mark Politician approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 stays 🚧 In progress until all 14 dashboards are approved.
  - Add the criteria settled in the review to US11.1 and US11.2 ([Q3]).
  - Update the `@module` headers of the new and changed files.

  Stories: US11.1 (AC11.1.2), US11.2 (AC11.2.4).

## Story traceability

| Story | Plan steps |
|---|---|
| US11.1 AC11.1.1 | 2, 5, 9, 11, 13, 15, 16 |
| US11.1 AC11.1.2 | 4, 5, 17 |
| US11.1 AC11.1.3 | 5, 12 |
| US11.1 AC11.1.4 | 11, 12, 16 |
| US11.1 AC11.1.5 | 6, 11, 13 |
| US11.2 AC11.2.1 | 16 |
| US11.2 AC11.2.2 | 2, 7, 11, 12 |
| US11.2 AC11.2.3 | 7, 12 |
| US11.2 AC11.2.4 | 17 |
| US11.2 AC11.2.5 | 8, 12 |
| US11.2 AC11.2.6 | 2 |

The exact wording of the criteria is in `inception/user-stories/stories.md`; the developer checks each against it in Step 15.

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/politician.ts`, `src/browser/dashboard-views/summaries/politician.ts`, `src/browser/dashboard-views/pages/politician.ts`, the three "More charts" views beside `src/browser/dashboard-views/existing/politician.ts`, `src/browser/profiles/member-figures.ts` |
| modify | `src/browser/dashboard-views/existing/politician.ts` (rewritten), `src/browser/profiles/profile-view.ts` (member figures), `src/browser/dashboard-views/attendance-member.ts` and `src/browser/dashboard-views/existing/parties.ts` (profile links), `src/browser/main.ts` (Politician page line), `politician-dashboard.html`, `scripts/generate-content-pages/profiles.ts` (member locked list), `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify | `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json` |
| delete | `src/browser/dashboards/politician-dashboard.ts`, and the tests and fixtures only it uses |
| create | `tests/dashboard-summaries/politician-module.test.ts`, `tests/dashboard-views/politician.test.ts`, `tests/dashboard-views/politician-more-charts.test.ts`, `tests/dashboard-views/politician-page-entry.test.ts`, `tests/public-pages/politician-page.test.ts` |
| modify | `tests/dashboard-views/existing.test.ts` (Politician cases moved out), `tests/profiles/profile-view.test.ts`, the Attendance lookup and Parties view tests, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-framework/chart-globals.test.ts`, `tests/dashboards/no-invented-values.test.ts`, `tests/generate-content-pages/profiles.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Politician entry), and other tests that name the deleted module (Politician entries only) |
| modify | the Politician Cypress spec (rewritten), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js` (Politician entries only), `cypress/e2e/profiles.cy.js`, `docs/features/epic-01-parliament-dashboards.md` (Politician status only), `inception/user-stories/stories.md` (US11.1 and US11.2 criteria from the review) |
| generated | `cia-data/summaries/politician-members.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Every serving member has a profile page (349, built by U2), so every name on the Politician page links.
- [assumption] The values tables stay under each chart, as on every other dashboard.
- [assumption] The maintainer's review on the preview (Step 17) is the dashboard's and the profile's approval (FR4.3), and settles their own criteria ([Q3]).
- The nine open points above are settled at plan approval, and can be revisited in the review.
