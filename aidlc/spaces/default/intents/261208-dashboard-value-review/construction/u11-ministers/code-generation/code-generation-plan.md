# Code Generation Plan: U11 Ministers (u11-ministers)

## Summary

- **Builds:** the Ministers subscriber dashboard as drawn on its refined board, and the figures of the 24 minister profile pages that U2 laid out.
  - Dashboard: a summary, 4 key figures with Copy buttons and the citation line, a year picker (2025, 2024), and one bar per ministry: the government bills (propositions) it sent to the Riksdag that year. No comparison bar, as drawn.
  - A drill-down per ministry: its ministers that year and the bills each has put to the Riksdag as a minister, each name linked to the minister's profile (AC10.1.5).
  - Two "More charts" as framework views: bills per ministry year by year since 2015, and the current ministers with the most bills.
  - Profiles: the free figure, a summary, four key figures and the "how the ministry compares" bars on each minister's page, from one prepared file.
  - The old module's four charts (risk heat map, influence ranking, productivity, decision impact) are removed: each was built on invented or mislabelled values.
- **Touches:** a new builder module, the main view (`src/browser/dashboard-views/existing/ministers.ts`, rewritten), 2 new chart views, a page entry, `dashboards/ministers.html`, `src/browser/main.ts`, the minister profile figures (builder `profiles` module and `src/browser/profiles/profile-view.ts`), the 14 locale files, and the removal of `src/browser/dashboards/ministry-dashboard.ts`.
- **Tests:** about 45 new Vitest tests in 6 files, plus the Ministers Cypress spec rewritten and a profile check. The maintainer approves the dashboard and a minister profile on the local subscriber preview.

## Scope

**Stories:** US10.1 (AC10.1.1–AC10.1.5) and US10.2 (AC10.2.2–AC10.2.5; AC10.2.1, one page per minister, was built by U2). Requirements FR2.3, FR2.4, FR2.5, FR4.1, FR4.2, FR4.3, FR5.1, FR6.3, FR6.5, FR6.6, FR6.7 and NFR4, built on U1 and U2.

**Build reference:** the refined boards `inception/refined-mockups/canvas/project/Ministers.dc.html`, `MinisterProfile.dc.html` and `MinisterProfileFree.dc.html`. The approved content row is row 8 in `mockups.md` ("answered on time" and "latest bills" have no data and are replaced by Justice bills and ministers; no last-term bar), and `canvas.json` `noteMinisters` and the minister profile note (questions and interpellations answered replaced by bills, documents, days in office and the ministry's bills).

**Components:**
- DashboardViews: the main view, plus one view per kept chart (2).
- DashboardDataBuilder: a new `ministers` module; the `profiles` module gains the minister figures.
- ProfilePages: `profile-view.ts` reads the minister figures from the prepared file.
- LegacyChartModules: the old Ministers module is deleted.
- DashboardAccessGate: unchanged; Ministers and the minister profile are already subscriber pages (container `ministry-dashboard` and `profile-view` are kept inside the gate's area).

### What the board shows

- **Name and description:** "Ministers", and the description "What each ministry has sent to the Riksdag, and who leads it." It is a new page-only text key; the hub's sentence is unchanged.
- **Year picker:** "Year", the full years the ministry export holds: 2025 and 2024. 2023 is left out (the export starts on 5 September 2023, 65 bills), and so is 2026 (January to June). See open point 3.
- **No comparison bar,** as drawn: the ministry export starts in 2023 (open point 1).
- **"In short":** sentences built from the numbers:
  1. "The Ministry of Finance sent the most bills to the Riksdag in 2025, 65 of 216, ahead of Justice with 45."
  2. "Together they sent half of all government bills."
  3. "Pick a ministry to see its ministers and their bills."
- **Key figures (4):**
  - 216, "Government bills sent to the Riksdag in 2025".
  - 65, "Bills from the Ministry of Finance, the most of any ministry".
  - 45, "Bills from the Ministry of Justice, second".
  - 24, "Ministers in the government".
- **Data date and citation:** "Data as of the end of 2025." and the citation line with its Copy button.
- **Finding:** computed: "Finance and Justice sent half of the government's bills in 2025".
- **Main chart:** one bar per ministry for the picked year, most bills first, equal counts in name order, the count beside each bar, with short ministry names ("Finance"). All 11 ministries are shown (open point 2). The nine drawn bars match the board:

  | Ministry | 2025 | Board |
  |---|---|---|
  | Finance | 65 | 65 |
  | Justice | 45 | 45 |
  | Health and Social Affairs | 27 | 27 |
  | Rural Affairs and Infrastructure | 22 | 22 |
  | Climate and Enterprise | 17 | 17 |
  | Defence | 10 | 10 |
  | Education and Research | 10 | 10 |
  | Foreign Affairs | 8 | 8 |
  | Culture | 5 | 5 |
  | Employment | 4 | not drawn |
  | Prime Minister's Office | 3 | not drawn |

  - The bills are the export's `propositions` column; its `government_bills` column is 0 on every row (open point 5).
  - 2024: 183 bills, Finance 54 and Justice 42 (52 %).
  - The chart note: "Government bills (propositions) each ministry sent to the Riksdag in 2025."
  - The values table gives every ministry's bills and its share of the year's total.
- **Drill-down, "<ministry>: ministers and their bills":**
  - The line: "Ministers in this ministry in <year>, and the bills each has put to the Riksdag as a minister, in any ministry."
  - Each item: "<name>, <title> (<party>)" with "<N> bills as a minister · in this post since <date>", most bills first. Each name links to `../profiles/ministers/<person id>.html`; a minister without a page would be plain text (FR6.5), though all 24 current ministers have one.
  - For 2025 these are the current ministers; for 2024 the ministers who held office in that ministry during 2024, from the role dates (open point 6).
  - Example, Health and Social Affairs, 2025: Forssmed (KD) 30, Tenje (M) 28, Waltersson Grönvall (M) 17, Lann (KD) 6.
  - "Open every minister in this ministry" links to the prepared ministers file.
  - The drill-down panel has its own loading, failed and empty states ([Q4]).
- **More charts (2)**, each a framework view in its own section with the board's question as its title:
  1. "How many bills has each ministry sent since 2015?": one line per ministry, 2015–2025, from the annual documents export, with the names each ministry had at the time. 2014 is left out (only part of the year) (open point 8).
  2. "Which ministers have put the most bills to the Riksdag?": the ten current ministers with the most bills as a minister; a tie at tenth place is included, so 11 bars today (Forssmed and Forssell, 30). See open point 9.
- **Dropped:** the risk heat map (a score invented from free text, with a round-robin fallback), the "influential ministers" ranking (members' network counts, not ministers), the productivity chart (years labelled as quarters) and the decision impact chart (invented variation over hard-coded quarters) are removed (AC10.1.4, FR2.1).
- **More dashboards:** Committees, Government alignment and Politician, as on the board. Today the page lists 8.
- **Locked view:** the "what you get" list on this page is rewritten for Ministers ([Q5] B).
- **Head text:** the page `<title>`, meta description, keywords and JSON-LD are rewritten; they still describe "minister risk and influence".

### What the minister profile shows

- **Free view:** the one free figure ([Q3] B), "17, government bills Camilla Waltersson Grönvall has put to the Riksdag as a minister", replacing U2's `bills-unverified` placeholder.
- **Subscriber view:**
  - **Summary:** built from the numbers: "<Name> has been <title> for <party> since <date> and has put <N> bills to the Riksdag as a minister. The <ministry> sent <M> bills in 2025, the <rank> most."
  - **Key figures (4):** bills as a minister (17); documents in the last year (8, the export's `documents_last_year`); days in the current post (355); bills from the ministry in 2025 (27).
  - **Comparison bars:** "The ministry sent the third most bills in 2025": the five busiest ministries, plus the minister's own ministry when it is not among them, with the minister's ministry marked.
  - Offices held: from U2, unchanged.
- **Left out:** the "Bills" tab (bill titles per minister): no export holds them (FR2.3, open point 11). The locked item "Every bill they have put to the Riksdag" is replaced by "Every post they have held".
- **Dates:** the minister figures are as of 30 August 2026, the date the export's days-in-office are counted to (open point 7).

### Data

- **Ministry bills:** `cia-data/ministry/distribution_ministry_productivity_matrix.csv` (11 ministries by year, 2023–2026; FR2.5). Columns used: `ministry_name`, `year`, `propositions`. The full years come from `ministry/view_ministry_productivity_matrix_sample.csv` (`earliest_document`, `latest_document`).
- **Ministers:** `cia-data/view_riksdagen_goverment_role_member_sample.csv` (503 role rows; 24 active). Columns used: `detail` (ministry), `role_code` (title), `first_name`, `last_name`, `from_date`, `to_date`, `person_id` (kept as text with its leading zeros, AC10.2.5), `party`, `total_days_served`, `active`, `documents_last_year`, `total_propositions`.
- **Since 2015:** `cia-data/distribution_annual_committee_documents.csv` (`year`, `committee`, `doc_count`), ministry rows only. Its 2024–2026 counts equal the matrix exactly.

  The builder module writes:
  - `ministers-bills.csv`: year, ministry, bills, share of the year. The full years. Feeds the main chart, the summary and the key figures. Dated by rule `newest-full-year` (2025-12-31), with the full years judged by the export's newest document, not the build date.
  - `ministers-people.csv`: person id, name, title, party, ministry, post since, post until, active, days in the current post, documents last year, bills as a minister, profile flag. Every minister of the ministers in the full years (current and past). Feeds the drill-down, "More charts" 2 and the profile figures. Dated by a new rule `days-served` (2026-08-30).
  - `ministers-history.csv`: year, ministry, bills. 2015–2025. Feeds "More charts" 1. Dated by rule `newest-full-year` (2025-12-31).

  Every prepared file is checked against the 1 MB limit, its columns are checked with `requireColumns`, and it is dated in `data-dates.json` (U1). A bad minister record (empty or malformed person id, unknown ministry) fails the build, naming the person id (AC10.2.4).
- **Profile figures:** `profile-view.ts` reads the minister's row from `ministers-people.csv` and the 2025 bars from `ministers-bills.csv`, and builds every sentence and label from locale keys, so one file serves all 14 languages (open point 10). The free figure in `profile-index.csv` is filled from the same counts.
- **Ministry names:** the export's Swedish names are mapped to new short and long locale keys in all 14 languages, including the older names in the since-2015 chart.
- **Sources named:** every figure names its export and column (FR2.4).
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built from the data, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3 and FR4.2, to settle at plan approval)

1. **No comparison against last term.** The story asks for one, but the ministry export starts in 2023, so the board drew none. The plan keeps it out. The alternative adds a 2021 bar from the annual documents export, for the ministries whose names did not change (Rural Affairs and Infrastructure and Climate and Enterprise were created in 2023 and would have none).
2. **11 bars, not 9.** The board leaves out Employment (4) and the Prime Minister's Office (3) with no stated reason, but the story names 11 ministries and the 216 includes them. The plan shows all 11.
3. **Picker years.** 2023 in the ministry export covers only September to December (65 bills), and 2026 only January to June. The plan offers 2025 and 2024. The alternative adds 2023 from the annual documents export (155 bills, full year), a different source from the other years.
4. **"Bills since taking office" is wrong on the boards.** The export's bill count per minister covers every post they have held, not the current one: the board's 17 for the Minister for Social Services is her total since 2022, and the Prime Minister's 563 includes 2010–2014. The plan says "bills as a minister" everywhere (drill-down, profile, free figure) and uses `total_propositions`. That also settles U2's placeholder free figure.
5. **"Government bills" means propositions.** The export's `government_bills` column is 0 everywhere, so the plan counts `propositions`, and the figure labels and sources say so.
6. **The drill-down for 2024.** With 2024 picked, today's ministers are the wrong people. The plan lists the ministers who held office in that ministry during 2024, from the role dates. The alternative always lists today's ministers.
7. **Data dates.** The bills are as of the end of 2025. The minister figures are as of 30 August 2026, the date the export's days-in-office run to (the board says 29 August; U2 dated the profile files 2 October 2026 from the posts' end date). The plan adds the rule `days-served` and uses 30 August 2026 on the dashboard's drill-down and the profiles.
8. **"Since 2014".** The ministry export starts in 2023, so this chart reads the annual documents export, which has ministry counts by year but only part of 2014. The plan starts in 2015, titles it "since 2015", and shows each ministry under the name it had then (for example the Ministry of Infrastructure until 2022).
9. **Top ministers.** The Prime Minister (563) dwarfs the scale, and two ministers tie for tenth (30). The plan includes the tie (11 bars) and keeps the Prime Minister. The alternative leaves out the Prime Minister, whose count is every bill the government sends.
10. **Profile figures from one file, built from text keys.** U2's profile page expects one JSON file per minister with finished English text, which the builder cannot write today (no sub-folders) and which cannot serve 14 languages. The plan changes `profile-view.ts` to read the minister's row from `ministers-people.csv` and build the text from locale keys, a change to U2's contract.
11. **No "Bills" tab on the profile.** No export holds bill titles per minister. The plan leaves the tab out and rewords the locked item.
12. **Requirement text.** FR6.3 and AC1.5.2 still say the free view has no figure, though refined mockups [Q3] added one. The plan updates both in Step 16.

### Boundaries

Only the Ministers page, its views, its builder module, its old module, the minister profile figures and their locale keys change.

**Shared files:**
- `main.ts` changes only on its Ministers page line. `src/browser/dashboard-framework/chart-globals` tests that pin that line are updated.
- `src/browser/profiles/profile-view.ts` changes for minister profiles only; member profiles keep their behaviour.
- `scripts/build-dashboard-summaries/modules/profiles.ts` changes only its minister free figure.
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`:
  - The effectiveness contract moves to `cia-hub`, which still reads it.
  - The influence-metrics contract moves to `politician`.
  - The five read only by the deleted module are removed.
  - New `ministers` contracts cover the builder's inputs.
- `mountWithCharts`, `d3ValuesTable` and `cia/loaders/ministries.ts` stay: other modules and the CIA hub still use them.
- `profilePath()` is reused for the links.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only (the old `innerHTML` goes with the old module), `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files and the changed profile view reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Build-script test:** its expected count gains this module's three files.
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

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts` plus the existing profile-view and profiles-module tests, and record the baseline. Stories: US10.1, US10.2.

### Data access: the ministers builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/ministers-module.test.ts` (11 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 3 files.
  - `ministers-bills.csv` holds the full years only (a year whose newest document is before December, or whose oldest is after January, is left out), with bills from `propositions` and each ministry's share.
  - `ministers-people.csv` holds every minister who held a post in a full year, with the current post's dates, days, documents last year and bills as a minister, and the profile flag.
  - Person ids keep their leading zeros and length (AC10.2.5).
  - A bad record (empty or malformed person id, unknown ministry) fails the build, naming the person id (AC10.2.4).
  - `ministers-history.csv` holds the ministry rows of the annual documents export, 2015 to the newest full year, and no committee rows.
  - A missing column fails the build, naming the file and the column.
  - Each file is under 1 MB.
  - `data-dates.json` gets each file's date by its rule, including the new `days-served` rule.

  Update `tests/dashboard-summaries/data-builder.test.ts`, `build-script.test.ts` (three more prepared files) and the profiles-module test (the minister free figure). Stories: US10.1 (AC10.1.1), US10.2 (AC10.2.3–AC10.2.5).
- [x] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/ministers.ts` with its summary builders and sources in `src/browser/dashboard-views/summaries/ministers.ts`, add the `days-served` date rule, and fill the minister free figure in `modules/profiles.ts`. Stories: US10.1, US10.2.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the three files' row counts and sizes. Compare with the board and the research figures:
  - the 11 bars for 2025 and 2024 and the four key figures;
  - the drill-down for Health and Social Affairs;
  - the top ministers;
  - the since-2015 lines;
  - Waltersson Grönvall's profile figures (17, 8, 355, 27).

  Any difference is written down for the maintainer (FR2.3). Stories: US10.1, US10.2.

### Business logic: the views and the profile figures

- [x] **Step 5: Red.** Move the Ministers cases out of `tests/dashboard-views/existing.test.ts` into `tests/dashboard-views/ministers.test.ts` (13 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The year picker offers the full years, newest first, and no comparison bar.
  - The bars: every ministry, most bills first, equal counts in name order, short names.
  - The summary sentences, the finding and the four key figures are built from the numbers.
  - The drill-down lists the ministers who held office in that ministry in the picked year, most bills first, each linked to `../profiles/ministers/<id>.html`; a minister without a profile is plain text.
  - "Open every minister in this ministry" links to the prepared file.
  - The drill-down's loading, failed and empty states.
  - The data date line and the citation; the drill-down names its own date.
  - The sources are the prepared files only, and each figure names its export.
  - A failed load gives the failed state, never invented values; empty data gives the empty result.

  Stories: US10.1 (AC10.1.1, AC10.1.2, AC10.1.5).
- [x] **Step 6: Red.** Write `tests/dashboard-views/ministers-more-charts.test.ts` (6 tests, 3 per view) and record the failing output:
  - Since 2015: one line per ministry, oldest year first, with the names of the time, and its table.
  - Top ministers: the ten with the most bills, with a tie at tenth place included, and its table.
  - Each has the board's title and line, and empty data gives the empty result.

  Story: US10.1 (AC10.1.4).
- [x] **Step 7: Red.** Extend the profile-view tests (6 tests) for minister profiles, and record the failing output. The tests check:
  - The summary, the four key figures and the comparison bars are built from the minister's row and the 2025 bills, through locale keys.
  - The minister's own ministry is marked, and added when it is not among the five busiest.
  - A missing value shows "n/a" with its reason (AC10.2.3).
  - A failed load gives the failed state.
  - Member profiles are unchanged.

  Story: US10.2 (AC10.2.2, AC10.2.3).
- [x] **Step 8: Green.**
  - Rewrite `src/browser/dashboard-views/existing/ministers.ts`, and add the two "More charts" views beside it.
  - Change `src/browser/profiles/profile-view.ts` for minister profiles.
  - Add every new text key (description, summary, figures, finding, note, drill-down, the two charts, `youGet.*`, short and long ministry names including the older names, and the profile summary, figures and bars) in all 14 locale files. Replace the free figure's label "since taking office" with "as a minister". Remove the keys only the old view and module used. Update `i18n/text-rules.json`.

  Stories: US10.1, US10.2.
- [x] **Step 9: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Stories: US10.1, US10.2.

### Frontend behaviour: the page and the profile

- [x] **Step 10: Red.** Write `tests/public-pages/ministers-page.test.ts` (6 tests) and `tests/dashboard-views/ministers-page-entry.test.ts` (3 tests). Update the Ministers cases in `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-framework/chart-globals.test.ts` and `tests/dashboards/no-invented-values.test.ts`. Update the minister profile's locked-list check. Record the failing output. The page tests check:
  - The page has the board's name and description inside the gate.
  - It has the framework section and 2 "More charts" sections with question titles, inside the gate's area.
  - The locked view lists what subscribers get on Ministers, and none of the subscriber parts (AC10.1.3).
  - "More dashboards" lists Committees, Government alignment and Politician.
  - The title, meta description and JSON-LD describe the new content.
  - None of the old charts' elements remain.

  The page entry test checks that it mounts the main view and the two section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Stories: US10.1 (AC10.1.1, AC10.1.3, AC10.1.4), US10.2 (AC10.2.2).
- [x] **Step 11: Red.** Rewrite `cypress/e2e/dashboards-per-chart/ministers.cy.js` for the new page, as `coalitions.cy.js` was. Update the Ministers entries in `_helpers.js` and `all-dashboards.cy.js`. Add a minister profile check: a subscriber sees the four figures and the bars, and a free visitor the free figure only. The tests check:
  - A free visitor sees the locked view only.
  - A subscriber sees the summary, the four figures, the 11 bars and the year picker; picking 2024 changes the bars.
  - Opening a bar shows its ministers, each linking to a profile page that exists.
  - The two "More charts" sections draw.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 12 against the existing build. Stories: US10.1, US10.2.
- [x] **Step 12: Green.**
  - Update `dashboards/ministers.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the description; the framework section; the two "More charts" sections inside `#ministry-dashboard`; the locked-view list; and the related list.
  - Update the minister profile's locked list (no "Bills" item).
  - Add `src/browser/dashboard-views/pages/ministers.ts` and point the Ministers page line in `main.ts` at it.
  - Delete `src/browser/dashboards/ministry-dashboard.ts` and the fixture `tests/fixtures/dashboard-views/ministry-effectiveness.csv`, and update the CSV contracts.

  Stories: US10.1 (AC10.1.1, AC10.1.4), US10.2.
- [x] **Step 13: Refactor.** Run HTMLHint on `dashboards/ministers.html` and `npm run check:interface-text`, then tidy. Stories: US10.1, US10.2.

### Build, preview and the maintainer's review

- [x] **Step 14: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Stories: US10.1, US10.2.
- [x] **Step 15: Preview build.** Run `npm run build` (needed for the preview and Cypress; about 15 minutes). Then run `npx cypress run --spec cypress/e2e/dashboards-per-chart/ministers.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js` and the profile spec against the preview, and record the green run. The Risk page's known failure (until U17) is noted. Stop the preview when done. Stories: US10.1, US10.2.
- [x] **Step 16: Maintainer review and story records (FR4.3).**
  - Show the dashboard and one minister profile to the maintainer on the local subscriber preview (port 4180), free and subscribed, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval.
  - Then mark Ministers approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 stays 🚧 In progress until all 14 dashboards are approved.
  - Add the criteria settled in the review to US10.1 and US10.2 ([Q3]).
  - Update FR6.3 and AC1.5.2 to allow the one free figure ([Q3] B).
  - Update the `@module` headers of the new and changed files.

  Stories: US10.1 (AC10.1.2), US10.2.

## Story traceability

| Story | Plan steps |
|---|---|
| US10.1 AC10.1.1 | 2, 5, 8, 10, 12, 14, 15 |
| US10.1 AC10.1.2 | 4, 5, 16 |
| US10.1 AC10.1.3 | 10, 11, 15 |
| US10.1 AC10.1.4 | 6, 10, 12 |
| US10.1 AC10.1.5 | 5, 11 |
| US10.2 AC10.2.2 | 7, 10, 11 |
| US10.2 AC10.2.3 | 2, 7 |
| US10.2 AC10.2.4 | 2 |
| US10.2 AC10.2.5 | 2 |

The exact wording of the criteria is in `inception/user-stories/stories.md`; the developer checks each against it in Step 14.

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/ministers.ts`, `src/browser/dashboard-views/summaries/ministers.ts`, `src/browser/dashboard-views/pages/ministers.ts`, the two "More charts" views beside `src/browser/dashboard-views/existing/ministers.ts` |
| modify | `src/browser/dashboard-views/existing/ministers.ts` (rewritten), `src/browser/profiles/profile-view.ts` (minister figures), `scripts/build-dashboard-summaries/modules/profiles.ts` (minister free figure), the builder's date rules, `src/browser/main.ts` (Ministers page line), `dashboards/ministers.html`, the minister profile page generator's locked list, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify | `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json` |
| delete | `src/browser/dashboards/ministry-dashboard.ts`, `tests/fixtures/dashboard-views/ministry-effectiveness.csv` |
| create | `tests/dashboard-summaries/ministers-module.test.ts`, `tests/dashboard-views/ministers.test.ts`, `tests/dashboard-views/ministers-more-charts.test.ts`, `tests/dashboard-views/ministers-page-entry.test.ts`, `tests/public-pages/ministers-page.test.ts` |
| modify | `tests/dashboard-views/existing.test.ts` (Ministers cases moved out), the profile-view and profiles-module tests, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-framework/chart-globals.test.ts`, `tests/dashboards/no-invented-values.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Ministers entry), and other tests that name the deleted module (Ministers entries only) |
| modify | `cypress/e2e/dashboards-per-chart/ministers.cy.js` (rewritten), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js` (Ministers entries only), the minister profile Cypress check, `docs/features/epic-01-parliament-dashboards.md` (Ministers status only), `inception/user-stories/stories.md` (US10.1 and US10.2 criteria from the review, AC1.5.2), `inception/requirements-analysis/requirements.md` (FR6.3) |
| generated | `cia-data/summaries/ministers-bills.csv`, `cia-data/summaries/ministers-people.csv`, `cia-data/summaries/ministers-history.csv`, `cia-data/summaries/profile-index.csv` (minister free figure), `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] Every current minister has a profile page (24, built by U2), so every current name in the drill-down links; past ministers in the 2024 drill-down are plain text when they have no page.
- [assumption] The values tables stay under each chart, as on every other dashboard.
- [assumption] The maintainer's review on the preview (Step 16) is the dashboard's and the profile's approval (FR4.3), and settles their own criteria ([Q3]).
- The twelve open points above are settled at plan approval, and can be revisited in the review.
