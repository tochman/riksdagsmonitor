# Code Generation Plan: U9 Coalitions (u9-coalitions)

## Summary

- **Builds:** the Coalitions subscriber dashboard as drawn on its refined board.
  - A summary, 4 key figures with Copy buttons and the citation line. No period picker and no comparison bar, as drawn: the pairs export adds up all years.
  - One bar per party pair, the top 10 of 28: the share of shared votes where both parties voted the same way.
  - A drill-down per pair: the votes in session 2013/14 where the pair split, each linked to the vote on data.riksdagen.se.
  - Two "More charts" sections as framework views: every pair, and which blocs hold together.
  - The old module's five charts (network, voting anomalies, heat map, behavioural patterns, decision trends) are removed.
- **Touches:** a new builder module, the main view (`src/browser/dashboard-views/existing/coalitions.ts`, rewritten), 2 new chart views, a page entry, `dashboards/coalitions.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/coalition-dashboard.ts`, its test and the orphan `scripts/coalition-dashboard*`.
- **Tests:** about 38 new Vitest tests in 5 files, plus the Coalitions Cypress spec rewritten. The maintainer approves the dashboard on the local subscriber preview.

## Scope

**Story:** US8.1 (AC8.1.1–AC8.1.4). Requirements FR4.1, FR4.2, FR4.3, FR5.1, FR2.1, FR2.3 and FR2.4, built on US1.1–US1.4 (U1) and US2.1 (U3).

**Build reference:** the refined Coalitions board, `inception/refined-mockups/canvas/project/Coalitions.dc.html`. The approved content row is row 6 in `mockups.md` ("no last-term bar; the export has no date column"), with review R-03: claims are about pairs, and the chart's period and the drill-down's period are named side by side.

**Components:**
- DashboardViews: the main view, plus one view per kept chart (2).
- DashboardDataBuilder: a new `coalitions` module.
- LegacyChartModules: the old Coalitions module is deleted.
- DashboardAccessGate: unchanged, because Coalitions is already a subscriber dashboard (container `coalition-dashboard` is kept inside the gate's area).

### What the board shows

- **Name and description:** "Coalitions", and the one-line description "Which parties vote alike, and how often." It is a new page-only text key; the hub's sentence is unchanged.
- **No period picker** and **no comparison bar**, as drawn (open point 6).
- **"In short":** sentences built from the numbers:
  1. "Each pair among the Moderates, Christian Democrats and Liberals voted the same way in 84 % of votes, the closest pairs in the chamber, counted over all years in the data."
  2. "On the other side, the Greens agree with the Social Democrats more often than the Left Party does."
  3. "Pick a pair to see where it split."
- **Key figures (4):**
  - 84 %, "Votes where the Moderates and Christian Democrats voted alike" (the closest pair).
  - 70 %, "The closest pair on the left: Greens and Social Democrats".
  - 60 %, "Christian Democrats and Sweden Democrats, the closest pair with SD".
  - 10,790, "Votes compared for each pair (7,522 for pairs with SD, which entered the Riksdag in 2010)". See open point 3.
- **Data date and citation:** "Data as of 30 June 2026, when the export was last refreshed. The export adds up all years and has no date column." and the citation line with its Copy button. See open point 5.
- **Finding:** computed: "Each pair among M, KD and L agrees in 84 % of votes; no pair on the left comes close".
- **Main chart:** one bar per pair, the top 10 of the 28 party pairs, highest share first, equal shares in pair-code order, the whole percent beside each bar. All ten match the board:

  | Pair | Agreed / shared | Share | Board |
  |---|---|---|---|
  | KD and M | 9,115 / 10,790 | 84.5 % | 84 % |
  | L and M | 9,051 / 10,790 | 83.9 % | 84 % |
  | KD and L | 9,048 / 10,790 | 83.9 % | 84 % |
  | C and L | 8,262 / 10,790 | 76.6 % | 77 % |
  | C and KD | 8,170 / 10,790 | 75.7 % | 76 % |
  | C and M | 8,024 / 10,790 | 74.4 % | 74 % |
  | MP and S | 7,598 / 10,790 | 70.4 % | 70 % |
  | MP and V | 7,420 / 10,790 | 68.8 % | 69 % |
  | S and V | 6,943 / 10,790 | 64.3 % | 64 % |
  | KD and SD | 4,548 / 7,522 | 60.5 % | 60 % |

  - The share is `aligned_votes / shared_votes`, computed from the counts, not the export's two-decimal `alignment_rate`.
  - The 8 "no party" pairs are left out, so there are 28 pairs, not 36 (open point 3).
  - The chart note: "Share of votes where both parties voted the same way, all years together. Top 10 of 28 pairs."
  - The values table gives every shown pair's share (one decimal), votes agreed and votes shared.
- **Drill-down, "<pair>: votes where the pair split, 2013/14":**
  - The line names both periods side by side (R-03): "Over all years: of 10,790 shared votes they agreed in 9,115. The votes below are from session 2013/14, the newest with vote-by-vote records (481 votes)." Each pair uses its own counts.
  - Up to 5 votes where the two parties took opposite sides in 2013/14, newest first: "<title> (<report>)" with "<date> · <party> yes, <party> no", each linked to the vote on data.riksdagen.se. Vote titles are in Swedish in every language, as on Close votes.
  - A pair that never split in 2013/14 gets the empty state with the reason and its newest split in the records: "They voted the same way in all 479 votes of 2013/14. Their newest split in the records was on 26 February 2025 (TU6)." See open point 1.
  - "Open every vote where this pair split" links to the prepared splits file. See open point 7.
  - The drill-down panel has its own loading, failed and empty states ([Q4]).
- **More charts (2)**, each a framework view in its own section with the board's question as its title:
  1. "Which parties vote alike, in every pair?": all 28 pairs as a bar chart, highest first, with a values table. The framework has no grid chart (open point 2).
  2. "Which blocs hold together?": agreement inside the government parties and inside the opposition parties, per session from 2002/03 to 2013/14, two lines, from the vote-by-vote export (open point 4).
- **Dropped:** the old network, voting anomaly scatter (it stamped every point with a fixed date), heat map, behavioural patterns and decision trends charts are removed (AC8.1.3, FR2.1).
- **More dashboards:** Parties, Government alignment and Close votes, as on the board, using the site's hub names. Today the page lists 8 links.
- **Locked view:** the "what you get" list on this page is rewritten for Coalitions ([Q5] B). For example: "How often each pair of parties votes alike" and "The votes where a pair split".
- **Head text:** the page `<title>`, meta description, keywords and JSON-LD are rewritten for the new content.

### Data

- **Pairs:** `cia-data/party/distribution_coalition_alignment.csv` (36 rows, 28 real pairs). Columns used: `party1`, `party2`, `shared_votes` and `aligned_votes`. No date column; last refreshed in the repository on 2026-06-30.
- **Votes:** `cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv` (14 MB, prepared at build time, never read in the browser, NFR4). Columns used: `embedded_id_concern`, `embedded_id_party`, `party_yes_votes`, `party_no_votes`, `rm`, `vote_date`, `title`, `sub_title`, `committee_report` and `embedded_id_issue`. A party's side is its yes/no majority, the rule Government alignment uses. The session is the newest with at least 200 votes (2013/14, 481 votes), as on Close votes.
- **Government parties:** `governmentPartiesOn` from the government roles export, as on Government alignment, for the blocs chart.

  The builder module writes:
  - `coalitions-pairs.csv`: party 1, party 2, shared votes, agreed votes, share. The 28 pairs. Feeds the main chart, the summary, the key figures and "More charts" 1. Dated by rule `export-refreshed` (2026-06-30).
  - `coalitions-splits.csv`: pair, vote id, session, date, report, title, each party's side. The chosen session's splits per pair (up to 5 shown), plus each pair's newest split in the records and the session's vote and agreement counts. Feeds the drill-down. Dated by rule `newest-record` (2014-06-25).
  - `coalitions-blocs.csv`: session, bloc (government or opposition), the parties, votes, agreement share. 2002/03 to 2013/14. Feeds "More charts" 2. Dated by rule `newest-record` (2014-06-25).

  Every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1).
- **Precision:** shares are whole percent in bars, sentences and figures, as drawn; the tables keep one decimal so the figures can be checked.
- **Sources named:** every figure names its export and column (FR2.4).
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3 and FR4.2, to settle at plan approval)

1. **Empty drill-downs.** In 2013/14 the four Alliance parties (M, KD, L, C) voted the same way in every one of the 479 votes where both took a side, so 6 of the 10 bars have no split to show in 2013/14.
   - The plan keeps 2013/14, as drawn, and gives those pairs the empty state with the reason and their newest split anywhere in the records (for example C and L: 26 February 2025, TU6).
   - The alternative shows each pair's newest splits from any session, dated, so every bar has votes behind it.
2. **"Which parties vote alike, in every pair?"** The board says "as a grid", but the framework has no grid or heat-map chart. The plan draws all 28 pairs as bars with a values table. The alternative adds a grid chart type to the shared framework, a U1-level change.
3. **Figures the board gets wrong.**
   - "Votes compared for each pair: 10,790" is true only for the 21 pairs without SD; the 7 SD pairs have 7,522. The plan's label says so.
   - The KD and SD drill line says "Of 10,790"; it is 7,522. The plan uses each pair's own count.
   - "Top 10 of 36 pairs": 8 of the 36 rows are "no party" pairs. The plan says "of 28 pairs".
4. **"Which blocs hold together?"** The board does not define the blocs, and the pairs export is all years. The plan computes, per session from 2002/03 to 2013/14, how often the government parties voted the same way among themselves and how often the opposition parties did, using the government on each vote's date. The alternative is two all-years numbers from the pairs export for today's sides (M, KD, L, SD 74.1 % against S, V, MP, C 56.8 %).
5. **The data date.** The pairs export has no date. The plan dates it by its last refresh in the repository (30 June 2026, rule `export-refreshed`, as Parties' drill-down), and dates the 2013/14 votes by their newest vote (25 June 2014). Both dates are shown, each with what it counts.
6. **"Against last term".** The story asks for a comparison against last term, but the pairs export adds up all years and has no date, so the board drew no comparison. The plan has no comparison bar, and records this in the story's settled criteria. The alternative compares 2013/14 against all years from the vote-by-vote export, a different source from the bars.
7. **"Open every vote where this pair split".** There is no page for it. The plan links to the prepared splits file, as Anomaly detection links "Open every quarter" to its file. The alternative leaves the link out.
8. **The orphan script.** `scripts/coalition-dashboard.ts` and its folder are used by nothing. The plan deletes them with their configuration entries, as U10 did for Committees (the requirements assumed they would be left alone).

### Boundaries

Only the Coalitions page, its views, its builder module, its old module and script, and its locale keys change.

**Shared files:**
- `main.ts` changes only on its Coalitions page line: the loader switches from the old module to the framework page entry. The homepage widget (`coalition-status`, `coalition-loader.ts`) is unchanged.
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`: the momentum and alignment contracts move to `cia-hub`, which still reads them; the three read only by the deleted module are removed; new `coalitions` contracts cover the builder's exports.
- Configuration that lists the deleted module or script (`knip.json`, `vitest.config.js`, the tsconfig and typedoc files, `scripts/strip-in-method-comments.ts`, Cypress `_helpers.js` and `all-dashboards.cy.js`) changes only on its Coalitions entries.
- `mountWithCharts` and `d3ValuesTable` stay: other old modules still use them.
- `governmentPartiesOn`, `parseBallotPartyRows`, `groupPartyRowsByVote`, the majority rule and `RIKSDAGEN_URLS` are reused, not copied.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only (the old `innerHTML`, inline styles and `alert()` go with the old module), `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** `tests/dashboard-summaries/build-script.test.ts` counts one log line per prepared file. Its expected count gains this module's three files.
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

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboards/no-invented-values.test.ts` and record the baseline. Story: US8.1.

### Data access: the coalitions builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/coalitions-module.test.ts` (9 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 3 files.
  - `coalitions-pairs.csv` holds the real pairs with their counts and share from the counts, and no "no party" pair.
  - The chosen session is the newest with at least 200 votes, and a later thin session is passed over.
  - `coalitions-splits.csv` holds each pair's splits in the chosen session (opposite majorities only; a tied party side is not a side), newest first, and each pair's newest split in the records.
  - `coalitions-blocs.csv` holds, per session, the agreement inside the government parties and inside the opposition, with the government on each vote's date.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets each file's date by its rule.
  - The vote-by-vote export is never copied whole.

  Update `tests/dashboard-summaries/data-builder.test.ts` and `build-script.test.ts` (three more prepared files). Story: US8.1 (AC8.1.1).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/coalitions.ts` with its summary builders and sources in `src/browser/dashboard-views/summaries/coalitions.ts`. Story: US8.1.
- [ ] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the three files' row counts and sizes, and compare the ten bars, the four key figures, the 2013/14 split counts per pair (MP–S 147, MP–V 78, S–V 113, KD–SD 172, the Alliance pairs 0) and the blocs with the board and the research figures. Any difference is written down for the maintainer (FR2.3). Story: US8.1.

### Business logic: the views

- [ ] **Step 5: Red.** Move the Coalitions cases out of `tests/dashboard-views/existing.test.ts` into `tests/dashboard-views/coalitions.test.ts` (14 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - There is no period picker and no comparison bar.
  - The bars: the top 10 of the real pairs, highest share first, equal shares in pair-code order, whole percent beside each bar, labels "KD and M".
  - The summary sentences and the finding are built from the numbers.
  - The four key figures, with the SD pairs' own vote count in the label.
  - The drill-down line names both periods with the pair's own counts.
  - The drill-down items: up to 5 splits, newest first, title, report, date and each party's side, each linked to the vote.
  - A pair without splits in the session gets the empty state with the reason and its newest split.
  - "Open every vote where this pair split" links to the prepared splits file.
  - The drill-down's loading, failed and empty states.
  - The table keeps one decimal, with votes agreed and shared.
  - The data date line and the citation use the pairs file's date; the drill-down names its session's date.
  - The sources are the prepared files only, and each figure names its export.
  - A failed load gives the failed state, never invented values.
  - Empty data gives the empty result.

  Story: US8.1 (AC8.1.1).
- [ ] **Step 6: Red.** Write `tests/dashboard-views/coalitions-more-charts.test.ts` (6 tests, 3 per view) and record the failing output:
  - Every pair: 28 bars, highest first, with its table.
  - Blocs: two lines (government, opposition) per session, oldest first, with the parties of each side in the table.
  - Each has the board's title and line, and empty data gives the empty result.

  Story: US8.1 (AC8.1.3).
- [ ] **Step 7: Green.**
  - Rewrite `src/browser/dashboard-views/existing/coalitions.ts`, and add the two "More charts" views beside it.
  - Add every new text key under `dashboardViews.coalitions.*` (description, summary, figures, finding, note, drill-down, the two charts and `youGet.*`) and their chart blocks in all 14 locale files, and remove the keys only the old view and module used. Update `i18n/text-rules.json`.

  Story: US8.1.
- [ ] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US8.1.

### Frontend behaviour: the page

- [ ] **Step 9: Red.** Write `tests/public-pages/coalitions-page.test.ts` (6 tests) and `tests/dashboard-views/coalitions-page-entry.test.ts` (3 tests), and update the Coalitions cases in `tests/dashboard-pages.test.js`, `tests/dashboards/no-invented-values.test.ts`, `tests/public-pages/dashboard-styles.test.ts`, `tests/dashboard-csv-integrity.test.js` and `tests/dashboard-cia-data-absolute-paths.test.ts`. Record the failing output. The page tests check:
  - The page has the board's name and description inside the gate.
  - It has the framework section and 2 "More charts" sections with question titles, inside the gate's area.
  - The locked view lists what subscribers get on Coalitions, and none of the subscriber parts (AC8.1.2).
  - "More dashboards" lists Parties, Government alignment and Close votes.
  - The title, meta description and JSON-LD describe the new content.
  - None of the old charts' elements remain.

  The page entry test checks that it mounts the main view and the two section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US8.1 (AC8.1.1, AC8.1.2, AC8.1.3).
- [ ] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/coalitions.cy.js` for the new page, as `parties.cy.js` was, and update the Coalitions entries in `_helpers.js` and `all-dashboards.cy.js`. The tests check:
  - A free visitor sees the locked view only.
  - A subscriber sees the summary, the four figures, the ten bars and no period picker.
  - Opening a bar with splits shows its votes with links; opening an Alliance pair shows the empty state with its reason.
  - The two "More charts" sections draw.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 11 against the existing build. Story: US8.1.
- [ ] **Step 11: Green.**
  - Update `dashboards/coalitions.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the description; the framework section; the two "More charts" sections inside `#coalition-dashboard`; the locked-view list; and the related list.
  - Add `src/browser/dashboard-views/pages/coalitions.ts` and point the Coalitions page line in `main.ts` at it.
  - Delete `src/browser/dashboards/coalition-dashboard.ts`, `tests/coalition-dashboard.test.js` and the orphan `scripts/coalition-dashboard.ts` with its folder, and update the CSV contracts and the configuration files named under Boundaries.

  Story: US8.1 (AC8.1.1, AC8.1.3).
- [ ] **Step 12: Refactor.** Run HTMLHint on `dashboards/coalitions.html` and `npm run check:interface-text`, then tidy. Story: US8.1.

### Build, preview and the maintainer's review

- [ ] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US8.1.
- [ ] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; it takes about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboards-per-chart/coalitions.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js` against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Story: US8.1.
- [ ] **Step 15: Maintainer review (FR4.3).** Show the dashboard to the maintainer on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), free and subscribed, with any figure that differs from the board listed first (FR2.3). The maintainer settles the drill-down and the kept charts here if they differ from the plan (FR4.2). Changes the maintainer asks for are made and re-tested before approval. Story: US8.1 (AC8.1.4).
- [ ] **Step 16: Story records.**
  - Mark Coalitions approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 itself stays 🚧 In progress until all 14 dashboards are approved.
  - Add the criteria settled in the review to US8.1 ([Q3]).
  - Update the `@module` headers of the new and rewritten files.

  Story: US8.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US8.1 AC8.1.1 | 2, 5, 7, 9, 11, 13, 14 |
| US8.1 AC8.1.2 | 9, 10, 14 |
| US8.1 AC8.1.3 | 6, 9, 11 |
| US8.1 AC8.1.4 | 15, 16 |

The exact wording of AC8.1.1–AC8.1.4 is in `inception/user-stories/stories.md`; the developer checks each against it in Step 13.

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/coalitions.ts`, `src/browser/dashboard-views/summaries/coalitions.ts`, `src/browser/dashboard-views/pages/coalitions.ts`, the two "More charts" views beside `src/browser/dashboard-views/existing/coalitions.ts` |
| modify | `src/browser/dashboard-views/existing/coalitions.ts` (rewritten), `src/browser/main.ts` (Coalitions page line), `dashboards/coalitions.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify | `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json`, and the configuration files listing the old module or script (Coalitions entries only) |
| delete | `src/browser/dashboards/coalition-dashboard.ts`, `tests/coalition-dashboard.test.js`, `scripts/coalition-dashboard.ts`, `scripts/coalition-dashboard/` |
| create | `tests/dashboard-summaries/coalitions-module.test.ts`, `tests/dashboard-views/coalitions.test.ts`, `tests/dashboard-views/coalitions-more-charts.test.ts`, `tests/dashboard-views/coalitions-page-entry.test.ts`, `tests/public-pages/coalitions-page.test.ts` |
| modify | `tests/dashboard-views/existing.test.ts` (Coalitions cases moved out), `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboards/no-invented-values.test.ts`, `tests/public-pages/dashboard-styles.test.ts`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Coalitions entry), and other tests that name the deleted module or script (Coalitions entries only) |
| modify | `cypress/e2e/dashboards-per-chart/coalitions.cy.js` (rewritten), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js` (Coalitions entries only), `docs/features/epic-01-parliament-dashboards.md` (Coalitions status only), `inception/user-stories/stories.md` (US8.1 criteria from the review) |
| generated | `cia-data/summaries/coalitions-pairs.csv`, `cia-data/summaries/coalitions-splits.csv`, `cia-data/summaries/coalitions-blocs.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Refined-mockups [Q8]: vote-by-vote findings use session 2013/14, chosen by rule, so a future fuller session would be picked up.
- [assumption] The values tables stay under each chart, as on every other dashboard.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3), and settles its own criteria ([Q3]).
- The eight open points above are settled at plan approval, and can be revisited in the review.
