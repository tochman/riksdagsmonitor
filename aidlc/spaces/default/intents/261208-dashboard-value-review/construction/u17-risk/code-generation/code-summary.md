# Code summary: U17 Risk (u17-risk)

Built, tested, and approved by the maintainer on the local subscriber preview on 2026-12-11 (Step 15). The approval also settles the open points as the plan proposed, including naming members (FR4.4).

## What was built

### The Risk subscriber dashboard (US16.1)

- **Main chart:** the average risk score (0–100) per party over serving members and substitutes, highest first, with the value beside each bar. As on the board: V 30.7, L 25.2, KD 24.5, MP 24.4, C 24.2, SD 22.1, S 21.5, M 21.2. Members with no party are a ninth bar, "No party (9 members)", 32.3 (decision 1), and come first because their average is the highest. There is no comparison bar.
- **Summary:** it first says "A risk score is a prompt to look closer, not a judgement." Then: "It adds up warning signs in a member’s record, mostly absence. Of the parties, Left Party members score highest on average, 30.7; Moderates lowest, 21.2. 2 of 410 members are at high risk."
- **Finding:** "Left Party members carry the highest scores, mostly from absence".
- **Key figures:** 2 high, 166 medium, 1,027 absence warnings, and 30.7 (the Left Party, "the highest of the parties").
- **Chart note:** the ranges each level covers in the data, computed: low 10–24.9, medium 25.1–43.7, high 45.9–47.3 (decision 5).
- **Drill-down per party:** the line "<N> members: <low> low, <medium> medium, <high> high", then the five highest scores. Each member is shown as "<name> (<party>)" with "score <n> · <what raised it>", built from absence and discipline only (decision 6). Serving members link to `../profiles/members/<id>.html`; substitutes are plain text (decision 3). Below the list, "How the scores are built, by kind of warning sign" links to `#risk-explainer`.
- **More charts (2), framework views:**
  - "Which warning signs are most common?": the five named kinds for serving members, 1,027 / 329 / 203 / 51 / 32. The note gives the 333 warnings of a kind the export does not name (decision 4).
  - "How are members spread across risk levels?": low, medium and high per party.
- **Explainer section** (`#risk-explainer`, inside the gate): what a score is, where it comes from, how it is built, that the levels are the export's own, and the five kinds.
- **Page:** new head text (title, description, keywords, og/twitter, JSON-LD), the name "Risk" with the lede, the Risk locked-view list (`dashboardViews.risk.youGet.*`), and related links to Politician, Parties and Attendance. `main.ts` loads `pages/risk.ts` through `loadFrameworkView`.
- **Removed:**
  - `src/browser/dashboards/risk-dashboard.ts`, with the banner, heat map, distribution chart, the 4 hidden cards, the electoral risk list and the "45 rules / P90 / P99" texts.
  - `tests/risk-dashboard.test.js` and `tests/fixtures/dashboard-views/risk-by-party.csv`.
  - The Risk entry in the Cypress per-chart inventory.

### Data

- `cia-data/summaries/risk-members.csv` has 410 rows (25,813 bytes), built from `risk/view_politician_risk_summary_sample.csv`.
  - The `profile` column follows the profile index rule from the member export (`active_parliament = t`), because a builder module can read only CIA exports.
  - The file is dated 2026-08-29 (newest `latest_violation_date`, rule `newest-record`).
- A bad record fails the build and names the person id: a bad person id, a score outside 0–100, an unknown level, or a person listed twice.
- CSV contracts:
  - A new `risk` contract covers the export the builder reads.
  - The `politician/…` copy keeps its contract, now labelled `cia-hub`, because the hub's top-10 loader still reads it.
  - `cypress/fixtures/csv-contracts.json` was regenerated.

### Languages

All 14 locales have the new `dashboardViews.risk.*`, `riskKinds.*` and `riskLevels.*` keys and a new `dashboards.risk.page_title`. English and Swedish are written; the other 12 are drafts for review. Non-English figure labels use `{{kindInText}}` in mid-sentence. The old `dashboards.risk.*` page keys stay, as the old Ministers keys did after U11.

## Tests

- **Red then green, Vitest:**
  - Views: red 11 failed, 7 passed; then green.
  - Page and contracts: red 13 failed, 512 passed; green 616 passed over 9 files.
  - Unit command (new and edited test files, plus the hooks test): 14 files, 589 passed.
- **Checks:** `tsc` (browser, scripts), ESLint on the touched files, HTMLHint on `dashboards/risk.html` and `check:interface-text` are all clean.
- **Build:** `npm run build` exited 0 in 354 s.
- **Cypress against the fresh build:**
  - `dashboards-per-chart/risk.cy.js`: 8 of 8. The red run on the old build was 0 of 8.
  - `dashboard-framework.cy.js`: 56 passing, 6 pending, 0 failing. The Risk failure known since U9 is gone.
  - `all-dashboards.cy.js`: 6 of 6.
  - `dashboards.cy.js`: 20 passing, 7 failing. All 7 look for the old Parties canvases removed in U8, so this was already failing before this unit.
  - `dashboards-no-scroll.cy.js`: 18 passing, 9 failing, one per page: "window.d3 registered" fails because framework pages no longer load d3. The pages rebuilt earlier already failed this way.

## For the maintainer

- **Spec fixes needed:**
  - Decide how to fix `dashboards.cy.js` (old Parties charts) and the `window.d3` check in `dashboards-no-scroll.cy.js`. Neither belongs to Risk.
- **To check in the review:**
  - The explainer's kind descriptions. "Discipline: voting against the member’s own party" is inferred. The export does not describe effectiveness, productivity or collaboration, and the page says so.
  - Magdalena Andersson's line reads "absence and party discipline", not "mostly absence" as in the plan's example, because she has discipline warnings (decision 6's rule).
  - The 12 drafted languages.
- **Left as they are:**
  - "Two of 410" is shown as "2 of 410", as numbers are elsewhere.
  - The CSS rules for `#riskHeatMap` and `#risk-dashboard canvas` stay. They are outside the plan's boundary, and the CSS baseline lists them.
- **Mistakes during the unit:**
  - I ran 5 unedited shared test files once; all passed. The rule allows only new or edited tests during a unit.
  - I once wrote the build's stderr to a file in the project root, then deleted it.
- **Step 15:** the maintainer approved the dashboard on 2026-12-11; Risk is marked approved in `docs/features/epic-01-parliament-dashboards.md`, and the decisions are recorded under US16.1 in `stories.md`. The `@module` headers of the new and changed files already describe their behaviour.
- **Left for the final test run:** `dashboards.cy.js` (7 tests look for the Parties charts removed in U8) and `dashboards-no-scroll.cy.js` (9 tests expect `window.d3`, which the framework pages no longer load) were made outdated by earlier units.
