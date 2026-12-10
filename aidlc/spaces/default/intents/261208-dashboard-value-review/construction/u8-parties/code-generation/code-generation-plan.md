# Code Generation Plan: U8 Parties (u8-parties)

## Summary

- **Builds:** the Parties subscriber dashboard as drawn on its refined board.
  - A summary, 4 key figures with Copy buttons, the citation line, and a "Year" picker (2025, 2024, 2023).
  - One bar per party: the share of votes the party was on the winning side of in the picked year, with a thin comparison bar for the same year of the last term (2025 against 2021).
  - A drill-down per party: the members who voted against the party line, names as plain text.
  - Three "More charts" sections as framework views: winning share since 2002, presence per party, and who is gaining ground.
  - The old module's four charts (effectiveness trends, party comparison, coalition alignment, momentum) and the votes-recorded view are removed.
- **Touches:** a new builder module, the main view (`src/browser/dashboard-views/existing/parties.ts`, rewritten), 3 new chart views, a page entry, `dashboards/parties.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/party-dashboard.ts` with its test.
- **Tests:** about 40 new Vitest tests in 7 files, plus the Parties Cypress spec rewritten. The maintainer approves the dashboard on the local subscriber preview.

## Scope

**Story:** US7.1 (AC7.1.1–AC7.1.5). Requirements FR4.1, FR4.2, FR4.3, FR5.1, FR2.3 and FR2.4, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Parties board, `inception/refined-mockups/canvas/project/Parties.dc.html`, with PartiesDark, PartiesArabic and PartiesPhone (the 360 px reference, NFR3). The approved content row is row 5 in `mockups.md`.

**Components:**
- DashboardViews: the main view, plus one view per kept chart (3).
- DashboardDataBuilder: a new `parties` module.
- LegacyChartModules: the old Parties module is deleted.
- DashboardAccessGate: unchanged, because Parties is already a subscriber dashboard (container `party-dashboard` is kept inside the gate's area).

### What the board shows

- **Name and description:** "Parties", and the one-line description "How each party has voted and won votes, this term and the last." It is a new page-only text key; the hub's sentence is unchanged.
- **Period picker:** "Year", with the three newest full years: 2025 (the default), 2024 and 2023. 2026 is a part year and is left out. Every part below follows the picked year.
- **"In short":** sentences built from the numbers for the picked year:
  1. The parties at the top share and the next party: "The Moderates, Christian Democrats and Liberals were on the winning side of 99 % of votes in 2025, and the Sweden Democrats of three in four."
  2. The parties that were in government in the comparison year and lost the most ground: "The Green Party and the Social Democrats, in government in 2021 and winning nine in ten votes then, are in opposition now and win about half or fewer." See open point 3.
  3. "Pick a party to see which of its members have broken ranks."
- **Key figures (4), for the picked year:**
  - The top party's winning share: 99 %, "Votes in 2025 the Moderates ended on the winning side of". See open point 4.
  - Votes held in the chamber: 452.
  - The largest fall in winning share since the comparison year: −54 pts, the Green Party.
  - The chamber's presence: 85 %, "Share of the chamber's votes members were present for in 2025".
- **Data date and citation:** "Data as of the end of 2025. Source: CIA open data, built from the Riksdag's records." and the citation line with its Copy button, from `data-dates.json`.
- **Finding:** computed: "The government side wins nearly every vote; the Greens and Social Democrats have lost the most ground".
- **Main chart:** one bar per party, highest share first, equal shares in party-code order, labelled with the party's full name and code. Thick bar for the picked year, thin bar for the same year of the last term ("was N %"). All eight match the board:

  | Party | 2025 | Board | 2021 | Board |
  |---|---|---|---|---|
  | Moderates (M) | 448 / 452 = 99.1 % | 99 % | 55.7 % | 56 % |
  | Christian Democrats (KD) | 447 / 452 = 98.9 % | 99 % | 51.3 % | 51 % |
  | Liberals (L) | 448 / 452 = 99.1 % | 99 % | 68.2 % | 68 % |
  | Sweden Democrats (SD) | 74.1 % | 74 % | 47.4 % | 47 % |
  | Social Democrats (S) | 52.4 % | 52 % | 90.5 % | 90 % |
  | Centre Party (C) | 52.2 % | 52 % | 73.1 % | 73 % |
  | Left Party (V) | 44.7 % | 45 % | 66.2 % | 66 % |
  | Green Party (MP) | 35.8 % | 36 % | 90.3 % | 90 % |

  The chart note is the board's: "Share of votes each party was on the winning side of. Thick bar 2025, thin bar 2021, the same year of the last term." The years are filled in. The "no party" row is left out.
- **Drill-down, "<party>: members who voted against the party line":**
  - The count line: "195 members, current and former, have voted against the party line at least once." (M 195, KD 72, L 84, SD 97, S 341, C 79, V 84, MP 90, all matching the board).
  - The three members with the most votes against the party, each with "N votes against the party". A member without a profile page gets "· former member, no profile".
  - Every name is plain text (AC7.1.4); U12 turns them into profile links.
  - "Open these members in the Politician dashboard" links to `/politician-dashboard.html`. See open point 2.
  - The drill-down panel has its own loading, failed and empty states ([Q4]).
- **More charts (3)**, each a framework view in its own section with the board's question as its title:
  1. "How has each party done since 2002?": winning share per party, year by year, one line per party, 2002–2025.
  2. "How often is each party present?": presence per party, year by year, from the same prepared file as the free Attendance page's yearly chart. See open point 5.
  3. "Who is gaining ground?": the change in each party's winning share over the last three years, 2022 to 2025, one bar per party, largest gain first. See open point 5.
- **Dropped:** the old effectiveness trends, party comparison, coalition alignment and momentum charts, and the "Votes recorded per party" view are removed (AC7.1.3).
- **More dashboards:** Coalitions, Government alignment and Politician, as on the board, using the site's hub names. Today the page lists 8 links.
- **Locked view:** the "what you get" list on this page is rewritten for Parties ([Q5] B). For example: "Each party's share of votes won, this year against the same year last term" and "The members who voted against their party, party by party".
- **Head text:** the page `<title>`, meta description, keywords and JSON-LD are rewritten for the new content.

### Data

- **Party performance:** `cia-data/party/view_riksdagen_party_longitudinal_performance_sample.csv`, one row per party per calendar year, 2002–2026. Columns used: `calendar_year`, `party`, `total_ballots`, `ballots_won`, `participation_rate` and `total_votes`. The winning share is `ballots_won / total_ballots`. SD starts in 2010.
- **Presence:** the existing `cia-data/summaries/attendance.csv` (U4), unchanged. The key figure's 85 % is the chamber's presence in that file for 2025.
- **Votes against the party:** `cia-data/voting/view_riksdagen_voting_anomaly_detection_sample.csv` (1,065 members). Columns used: `person_id`, `first_name`, `last_name`, `party` and `total_rebellions`. The counts are all-time totals; the export has no date column. A member's party is their current or last party; members who left their party are under "no party" and are not shown.
- **Profiles:** `profile-index.csv` from U2 decides "former member, no profile".
- **Government parties:** `governmentPartiesOn` from the government roles export, as on Government alignment: a party counts as in government in a year when it held a minister post during that year. See open point 3.

  The builder module writes:
  - `parties-performance.csv`: year, party, votes held, votes won, winning share, presence weight. Every party and full year. Feeds the main chart, the summary, the key figures and "More charts" 1 and 3.
  - `parties-rebels.csv`: party, person id, name, votes against the party, has profile. The top members per party, plus one count row per party. Feeds the drill-down.

  Every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1): the performance file by its newest full year (2025-12-31, rule `newest-full-year`). For the rebels file see open point 1.
- **Precision:** shares are whole percent in bars, sentences and figures, as drawn; the tables keep one decimal so the figures can be checked. Changes are in percentage points with one decimal in the tables.
- **Sources named:** every figure names its export and column (FR2.4). The interaction spec's `view_riksdagen_party_ballot_support_annual` does not exist; the views name the longitudinal export.
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3 and FR4.2, to settle at plan approval)

1. **The drill-down's period and date.** The rebel counts are all-time totals, mostly of former members, and the export has no date. The board's count line ("195 members, current and former") is all-time too.
   - The plan keeps the all-time counts, as on the board, and says so in the panel: "All-time totals from the voting anomaly export, which gives no date." The rebels file is dated by the day the export was last refreshed in the repository, with a new rule `export-refreshed`.
   - The alternative uses the risk summary's votes against the party in the last 12 months (to 29 August 2026), current members only. Its counts are small (M 4 members, KD 1, L 1) and the count line would change.
2. **The drill-down detail.** The plan shows the top 3 members per party, as drawn, ordered by votes against the party, with ties in name order. "Former member, no profile" comes from the profile index. The Politician link goes to the whole Politician dashboard, because Politician has no party filter in its address yet (U11).
3. **"In government in 2021".** The party export has no government flag. The plan derives it from the government roles export: in government during the year. MP left government on 30 November 2021, so it counts as in government in 2021, as the board says.
4. **"The Moderates" at 99 %.** M and L both won 448 of 452 votes, and KD rounds to 99 % too. The plan breaks the tie by seats, so the figure names the largest of the tied parties (the Moderates), and the summary names every party at the top share. The alternative names all three in the figure.
5. **The three "More charts".** All three are kept.
   - "How often is each party present?" reads the same prepared file as the free Attendance page's yearly chart, as a view of its own here. The alternative drops it, since Attendance already shows it free.
   - "Who is gaining ground?" uses 2022 to 2025 as "the last three years". It shows the change of government in 2022 (M +39.5, KD +42.5, MP −38.4, S −37.0). The alternative, 2023 to 2025, gives small changes (C +6.6, SD +5.2, MP −11.8).
6. **Wording.** The board's "this term and the last" and "2021 (last term)" are kept: 2021 is the same year of the last term. The picker offers the three newest full years, as drawn, each against the year four years before.

### Boundaries

Only the Parties page, its views, its builder module, its old module and its locale keys change.

**Shared files:**
- `main.ts` changes only on its Parties line: the loader switches from the old module to the framework page entry.
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` change only on their Parties entries that served the deleted module alone.
- Configuration that lists the deleted module (tsconfig, typedoc, `knip.json`, `vitest.config.js` exclusions, Cypress `_helpers.js` and `all-dashboards.cy.js`) changes only on its Parties entries, as U10 did.
- `attendance.csv` and the Attendance views are unchanged.
- `governmentPartiesOn` is reused, not copied.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only (the old `innerHTML` and inline styles go with the old module), `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files reach 80/80/70/70 through their own tests. Deleting `party-dashboard.ts` closes the coverage gap U3 handed to U8. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. Its expected count gains this module's two files.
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

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-views/pages.test.ts tests/public-pages/dashboard-gate-wiring.test.ts` and record the baseline. Story: US7.1.

### Data access: the parties builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/parties-module.test.ts` (8 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - `parties-performance.csv` holds each party's votes held, votes won and winning share per full year, with no "no party" row and no part year.
  - `parties-rebels.csv` holds the top members per party by votes against the party, ties in name order, with a count row per party and the profile flag.
  - Members under "no party" are left out.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets the performance file's newest full year and the rebels file's date by its rule (open point 1).
  - Government parties per year come from the roles export.

  Update `tests/dashboard-summaries/data-builder.test.ts` and `build-script.test.ts` (two more prepared files). Story: US7.1 (AC7.1.1).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/parties.ts` with its summary builders in `src/browser/dashboard-views/summaries/parties.ts`, and add the new sources in `summaries/common.ts`. Story: US7.1.
- [ ] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record both files' row counts and sizes, and compare the eight bars and comparisons, the four key figures, the count lines and the top members with the board and the research figures. Any difference is written down for the maintainer (FR2.3). Story: US7.1.

### Business logic: the views

- [ ] **Step 5: Red.** Rewrite the Parties cases in `tests/dashboard-views/existing.test.ts` into `tests/dashboard-views/parties.test.ts` (14 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The picker offers the three newest full years, newest first, and no part year.
  - The bars: highest share first, equal shares in code order, full names with codes, whole percent, and the thin bar four years earlier with "was N %".
  - The summary sentences and the finding are built from the numbers, including the government parties of the comparison year.
  - The four key figures, with the seat tie-break for the top party.
  - The drill-down: the count line, the top 3 members, "former member, no profile", plain-text names with no link (AC7.1.4), and the Politician link.
  - The drill-down's loading, failed and empty states.
  - The tables keep one decimal.
  - The sources are the prepared files only, and each figure names its export.
  - A failed load gives the failed state, never invented values.
  - Another year changes every part.

  Story: US7.1 (AC7.1.1, AC7.1.4).
- [ ] **Step 6: Red.** Write `tests/dashboard-views/parties-more-charts.test.ts` (9 tests, 3 per view) and record the failing output:
  - Winning share since 2002: one line per party, oldest first, SD from 2010, with its table.
  - Presence per party: one line per party from `attendance.csv`, with its table.
  - Gaining ground: one bar per party, the change from 2022 to 2025 in points, largest gain first, with its table.
  - Each has the board's title and line, and empty data gives the empty result.

  Story: US7.1 (AC7.1.3).
- [ ] **Step 7: Green.**
  - Rewrite `src/browser/dashboard-views/existing/parties.ts`, and add the three "More charts" views beside it.
  - Add every new text key under `dashboardViews.parties.*` (description, summary, figures, finding, note, drill-down, the three charts and `youGet.*`) in all 14 locale files, and remove the keys only the old view and module used. Update `i18n/text-rules.json`.

  Story: US7.1.
- [ ] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US7.1.

### Frontend behaviour: the page

- [ ] **Step 9: Red.** Write `tests/public-pages/parties-page.test.ts` (6 tests) and `tests/dashboard-views/parties-page-entry.test.ts` (3 tests), and update the Parties cases in `tests/dashboard-views/pages.test.ts`, `tests/public-pages/dashboard-gate-wiring.test.ts` and `tests/dashboards/no-invented-values.test.ts`. Record the failing output. The page tests check:
  - The page has the board's name and description inside the gate.
  - It has the framework section and 3 "More charts" sections with question titles, inside the gate's area.
  - The locked view lists what subscribers get on Parties, and none of the subscriber parts (AC7.1.2).
  - "More dashboards" lists Coalitions, Government alignment and Politician.
  - The title, meta description and JSON-LD describe the new content.
  - None of the old charts' canvases remain.

  The page entry test checks that it mounts the main view and the three section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US7.1 (AC7.1.1, AC7.1.2, AC7.1.3).
- [ ] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/parties.cy.js` for the new page, and update the Parties entries in `dashboard-framework.cy.js`, `_helpers.js` and `all-dashboards.cy.js`. The tests check:
  - A free visitor sees the locked view only.
  - A subscriber sees the summary, the four figures, the eight bars with comparison bars, and the year picker.
  - Opening a bar shows its drill-down with plain-text names.
  - The three "More charts" sections draw.
  - Axe in light and dark, the Arabic page, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 11 against the existing build. Story: US7.1.
- [ ] **Step 11: Green.**
  - Update `dashboards/parties.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the description; the framework section; the three "More charts" sections inside `#party-dashboard`; the locked-view list; and the related list.
  - Add `src/browser/dashboard-views/pages/parties.ts` and point the Parties line in `main.ts` at it.
  - Delete `src/browser/dashboards/party-dashboard.ts` and `tests/party-dashboard.test.js`, and remove their Parties entries from the CSV contracts and the configuration files named under Boundaries.

  Story: US7.1 (AC7.1.1, AC7.1.3).
- [ ] **Step 12: Refactor.** Run HTMLHint on `dashboards/parties.html` and `npm run check:interface-text`, then tidy. Story: US7.1.

### Build, preview and the maintainer's review

- [ ] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US7.1.
- [ ] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboards-per-chart/parties.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Story: US7.1.
- [ ] **Step 15: Maintainer review (FR4.3).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), free and subscribed, with any figure that differs from the board listed first (FR2.3). The maintainer settles the drill-down's period and the kept charts here if they differ from the plan (FR4.2). Changes the maintainer asks for are made and re-tested before approval. Story: US7.1 (AC7.1.5).
- [ ] **Step 16: Story records.**
  - Mark Parties approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Add the criteria settled in the review to US7.1 ([Q3]).
  - Update the `@module` headers of the new and rewritten files.

  Story: US7.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US7.1 AC7.1.1 | 2, 5, 7, 9, 11, 13, 14 |
| US7.1 AC7.1.2 | 9, 10, 14 |
| US7.1 AC7.1.3 | 6, 9, 11 |
| US7.1 AC7.1.4 | 5 |
| US7.1 AC7.1.5 | 15, 16 |

The exact wording of AC7.1.1–AC7.1.5 is in `inception/user-stories/stories.md`; the developer checks each against it in Step 13.

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/parties.ts`, `src/browser/dashboard-views/summaries/parties.ts`, `src/browser/dashboard-views/pages/parties.ts`, the three "More charts" views beside `src/browser/dashboard-views/existing/parties.ts` |
| modify | `src/browser/dashboard-views/existing/parties.ts` (rewritten), `src/browser/dashboard-views/summaries/common.ts`, `src/browser/dashboard-views/summaries.ts`, `src/browser/main.ts` (Parties line), `dashboards/parties.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify | `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json`, and the configuration files listing the old module (Parties entries only) |
| delete | `src/browser/dashboards/party-dashboard.ts`, `tests/party-dashboard.test.js` |
| create | `tests/dashboard-summaries/parties-module.test.ts`, `tests/dashboard-views/parties.test.ts`, `tests/dashboard-views/parties-more-charts.test.ts`, `tests/dashboard-views/parties-page-entry.test.ts`, `tests/public-pages/parties-page.test.ts` |
| modify | `tests/dashboard-views/existing.test.ts` (Parties cases moved out), `tests/dashboard-views/pages.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/public-pages/dashboard-gate-wiring.test.ts`, `tests/dashboards/no-invented-values.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Parties entry), and other tests that name the deleted module (Parties entries only) |
| modify | `cypress/e2e/dashboards-per-chart/parties.cy.js` (rewritten), `cypress/e2e/dashboard-framework.cy.js`, `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js` (Parties entries only), `docs/features/epic-01-parliament-dashboards.md` (Parties status only), `inception/user-stories/stories.md` (US7.1 criteria from the review) |
| generated | `cia-data/summaries/parties-performance.csv`, `cia-data/summaries/parties-rebels.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Refined-mockups [Q8]: party-level findings use 2025, the newest full year; the year is chosen by rule, so 2026 becomes the default once complete.
- [assumption] The values tables stay under each chart, as on every other dashboard.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3), and settles its own criteria ([Q3]).
- The six open points above are settled at plan approval, and can be revisited in the review.
