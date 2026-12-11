# Code Generation Plan: U17 Risk (u17-risk)

## Summary

- Builds: the Risk subscriber dashboard as drawn on its refined board, with the summary first saying a score is a prompt to look closer, not a judgement, real scores per party from the member risk export, a drill-down per party, and two "More charts".
- Touches: a new builder module, the main view `src/browser/dashboard-views/existing/risk.ts` (rewritten), 2 new "More charts" views, a page entry, `dashboards/risk.html`, `src/browser/main.ts`, the 14 locale files, and the removal of `src/browser/dashboards/risk-dashboard.ts` with its hidden cards and wrong 0–10 scale.
- Tests: about 40 new Vitest tests in 5 files, the Risk Cypress spec rewritten, and the known Risk failure in the framework spec fixed. The maintainer approves the dashboard on the local subscriber preview.

## Scope

**Stories:** US16.1 (AC16.1.1–AC16.1.5). Requirements FR2.1, FR2.3, FR2.4, FR4.1, FR4.2, FR4.3, FR4.4, FR5.1 and FR6.5, built on U1, U2 and U12.

### What the board shows

- **Name and description:** "Risk", and "Warning signs in members' records, such as absence, added up per party." A new page-only text key; the hub's name "Risk indicators" is unchanged.
- **No picker and no comparison bar,** as drawn: the score evolution export holds 30 rows for 2026 only, so there is no score for last term.
- **"In short"** (FR4.4: the first sentence is fixed):
  1. "A risk score is a prompt to look closer, not a judgement."
  2. "It adds up warning signs in a member's record, mostly absence."
  3. Built from the numbers: "Of the parties, Left Party members score highest on average, 30.7; Moderates lowest, 21.2. Two of 410 members are at high risk."
- **Key figures (4),** all matching the board:
  - 2, "Members at high risk, of 410 (serving and substitutes)".
  - 166, "Members at medium risk".
  - 1,027, "Absence warnings recorded for serving members (one member can have several), the most common sign".
  - 30.7, "Average score in the Left Party, the highest of the parties".
- **Data date and citation:** "Data as of 29 August 2026", the newest warning in the member risk export, with the citation line and its Copy button.
- **Finding:** computed: "Left Party members carry the highest scores, mostly from absence".
- **Main chart:** average risk score per party, 0–100, over serving members and substitutes, highest first, value beside each bar. All eight match the board: V 30.7, L 25.2, KD 24.5, MP 24.4, C 24.2, SD 22.1, S 21.5, M 21.2. Members with no party: see open point 1.
  - Chart note: "Average risk score per party, 0–100, over serving members and substitutes. There is no score history to compare with last term."
  - The values table gives each party's average, its members, and how many are low, medium and high.
- **Drill-down, "<party>: members with the highest scores":**
  - The line: "<N> members: <low> low, <medium> medium, <high> high. Highest scores first; what raised each score:".
  - Up to five members, highest score first, each "<name>, score <NN> · <what raised it>". "What raised it" is built from the member's warnings by kind: the kind with most warnings first ("mostly absence"), plus party discipline when there is any ("absence and party discipline"). Whether members are named is open point 3.
  - A named serving member links to their profile (`../profiles/members/<id>.html`); a substitute has no profile and stays plain text (FR6.5).
  - "How the scores are built, by kind of warning sign" links to the page's explainer section.
  - The panel has its own loading, failed and empty states ([Q4]).
- **More charts (2),** each a framework view in its own section with the board's question as title:
  1. "Which warning signs are most common?": warnings for serving members by kind: absence 1,027, effectiveness 329, discipline 203, productivity 51, collaboration 32 (open point 4).
  2. "How are members spread across risk levels?": members at low, medium and high per party, one bar per level for each party, with its table.
- **Dropped** (AC16.1.5, FR2.1): the early-warnings banner, the heat map and its legend, the distribution chart, the hidden anomaly, crisis resilience, score evolution and ethics cards, and the "Electoral risk" list. They classify the scores on a 0–10 scale while real scores run from 10 to 47, so every member shows as CRITICAL, all 410 fall in "8–10", and "electoral risk" reads 473 %. The "45 rules / P90 / P99" methodology text goes with them.
- **Explainer section:** "How the scores are built": a score is a prompt to look closer; it comes from the CIA risk export; it adds up warnings by kind and the member's absence and voting record; the export's level is used as is (open point 5); what the five kinds mean.
- **More dashboards:** Politician, Parties and Attendance, as on the board.
- **Locked view:** the "what you get" list is rewritten for Risk with per-view keys ([Q5] B).
- **Head text:** the page `<title>`, meta description, keywords and JSON-LD are rewritten; they still say "45 risk rules across 349 MPs".

### Data

- **New prepared file `risk-members.csv`,** one row per member in the risk export (410 rows, about 40 KB): `person_id, name, party, serving, score, level, absence, effectiveness, discipline, productivity, collaboration, total, profile`.
  - From `risk/view_politician_risk_summary_sample.csv`: `status` (serving when `Tjänstgörande riksdagsledamot`), `risk_score`, `risk_level`, the five per-kind warning counts and `total_violations`.
  - `profile` from `profile-index.csv` (all 331 serving members have one; no substitute does).
  - Checked against the 1 MB limit and with `requireColumns`, and dated in `data-dates.json` by its newest `latest_violation_date` (rule `newest-record`, 29 August 2026).
  - Person ids are read as text, so leading zeros are kept; a bad record (empty or malformed person id, a score outside 0–100, a level other than LOW, MEDIUM or HIGH, a person listed twice) fails the build, naming the person id.
- **Sources named:** every figure names its export and column (FR2.4). Nothing reads `distribution_risk_by_party.csv` any more; the averages come from the member rows.
- **Figures:** if a figure the build computes differs from the board, or a part cannot be built, it is shown to the maintainer before it is built (FR2.3), never changed silently.

### Open points for the maintainer (FR2.3, FR4.2 and FR4.4, to settle at plan approval)

1. **Members with no party.** The export has 9 members with no party (independents), averaging 32.3, higher than the Left Party's 30.7. The board leaves them out (its eight parties add up to 401, not 410). The plan shows them as a ninth bar, "No party (9 members)", and the summary and the fourth key figure say "of the parties". The alternative leaves them off the chart and says so in the chart note.
2. **Substitutes are counted.** The board's averages include the 79 substitutes, who are all at low risk; serving members alone give V 32.1 and M 23.9. The plan keeps the board's averages and says "serving members and substitutes" in the note and the first key figure.
3. **Are members named? (FR4.4, AC16.1.2.)** The plan names the five highest-scoring members per party, each with their score and what raised it, and links serving members to their profiles, which already show the same absence and votes against the party. For example, in the Social Democrats, Magdalena Andersson scores 47.3 (high), mostly absence. The alternative shows no names: each party's drill-down lists the scores and what raised them only ("a member, score 47.3 · mostly absence"), with no profile links.
4. **Warnings by kind do not add up to the total.** For serving members, `total_violations` adds up to 1,975, but the five named kinds add up to 1,642: 333 warnings belong to a kind the export does not name. The plan charts the five named kinds and says in the chart note that 333 more are of a kind the export does not name. The alternative adds a sixth bar, "Not named in the export (333)".
5. **Risk levels are the export's own.** The levels are not documented. In the data, low runs from 10.0 to 24.9, medium from 25.1 to 43.7 and high from 45.9 to 47.3; `DATA_MODEL.md` says high starts at 50, which the data contradicts. The plan uses the export's `risk_level` as it is and gives the ranges seen in the data in the explainer. It does not set thresholds of its own.
6. **"What raised each score".** Effectiveness is 1 for nearly every member, so it does not tell members apart. The plan builds the phrase from absence and discipline only: "mostly absence" when absence is the largest kind, "absence and party discipline" when both are present, "party discipline" when only discipline is. Other kinds are listed in the drill-down's table, not in the phrase.
7. **The Risk page's known Cypress failure** (since U9) comes from the hidden anomaly card, which is never drawn. Removing the old cards fixes it; the framework spec is expected to pass in full.

### Boundaries

Only the Risk page, its views, its builder module, its old module and their locale keys change.

**Shared files:**
- `main.ts` changes only on its Risk page line (`loadDashboard` becomes `loadFrameworkView`). The `chart-globals` tests that pin that line are updated, and `all-dashboards.cy.js` no longer expects a legacy page.
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`: the Risk contracts read only by the deleted module and the old view are removed; a new `risk` contract covers the builder's input.
- `profilePath()` and the profile index lookup are reused for the links.
- `DATA_MODEL.md` is not changed; the plan notes its threshold for the maintainer only.

### Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only (the old `innerHTML` goes with the old module), `data-testid` on new interactive elements, and 14 languages (English and Swedish written, the other 12 drafted and marked for review).
- **Coverage:** the new view and builder files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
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

The plan follows the contract's TDD order for the layers that apply. There is no database, and no API or endpoint layer. The project structure and runner already exist.

## Steps

### Runner

- [ ] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts tests/dashboard-csv-integrity.test.js` and record the baseline. Story: US16.1.

### Data access: the risk builder module

- [ ] **Step 2: Red.** Write `tests/dashboard-summaries/risk-module.test.ts` (9 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its one file.
  - `risk-members.csv` holds every member in the export, serving and substitutes, with score, level, the five warning counts and the total.
  - The serving flag comes from `status`, and the profile flag from `profile-index.csv`.
  - Person ids keep their leading zeros and length.
  - A bad record (empty or malformed person id, a score outside 0–100, an unknown level, a person listed twice) fails the build, naming the person id.
  - A missing column fails the build, naming the file and the column.
  - The file is under 1 MB.
  - `data-dates.json` gets the newest `latest_violation_date`.
  - No value is random: building twice from the same export gives the same file (AC16.1.3).

  Update `tests/dashboard-summaries/data-builder.test.ts` and `build-script.test.ts` (one more prepared file). Story: US16.1 (AC16.1.3).
- [ ] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/risk.ts` with its parsers in `src/browser/dashboard-views/summaries/risk.ts`. Story: US16.1.
- [ ] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data. Record the file's row count and size, and compare with the board and the research figures: the eight party averages and level counts, the independents (9, 32.3), the four key figures (2, 166, 1,027, 30.7), warnings by kind (1,027, 329, 203, 51, 32; total 1,975), and the top members per party. Any difference is written down for the maintainer (FR2.3). Story: US16.1.

### Business logic: the views

- [ ] **Step 5: Red.** Move the Risk cases out of `tests/dashboard-views/existing.test.ts` into `tests/dashboard-views/risk.test.ts` (12 tests) for the main view on fixture tables, and record the failing output. The tests check:
  - The summary's first sentence is "A risk score is a prompt to look closer, not a judgement." (AC16.1.1, FR4.4).
  - The bars: each party's average over serving members and substitutes, highest first, and the independents as settled at plan approval; no comparison bar.
  - The other summary sentences, the finding and the four key figures are built from the numbers.
  - The drill-down lists the party's highest scores first, up to five, each with what raised it, and its line with the member and level counts.
  - Named members (if settled so) link to `../profiles/members/<id>.html` when they have a profile; a substitute is plain text.
  - "How the scores are built" links to the explainer section.
  - The drill-down's loading, failed and empty states.
  - The data date line and the citation.
  - Every score comes from the prepared file; a failed load gives the failed state, never invented values; empty data gives the empty result (AC16.1.3).

  Story: US16.1 (AC16.1.1–AC16.1.3).
- [ ] **Step 6: Red.** Write `tests/dashboard-views/risk-more-charts.test.ts` (6 tests, 3 per view) and record the failing output:
  - Warnings by kind: the five kinds for serving members, most first, and the note about the unnamed kind.
  - Risk levels: low, medium and high per party, and its table.
  - Each has the board's title and line, and empty data gives the empty result.

  Story: US16.1 (AC16.1.5).
- [ ] **Step 7: Green.**
  - Rewrite `src/browser/dashboard-views/existing/risk.ts`, and add the two "More charts" views beside it.
  - Add every new text key (description, summary, figures, finding, note, drill-down and its phrases, the explainer, the two charts, `youGet.*`) in all 14 locale files. Remove the `dashboards.risk.*` keys only the old module used. Update `i18n/text-rules.json`.

  Story: US16.1.
- [ ] **Step 8: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US16.1.

### Frontend behaviour: the page

- [ ] **Step 9: Red.** Write `tests/public-pages/risk-page.test.ts` (7 tests) and `tests/dashboard-views/risk-page-entry.test.ts` (3 tests). Update the Risk cases in `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-framework/chart-globals.test.ts` and `tests/dashboards/no-invented-values.test.ts`. Record the failing output. The page tests check:
  - The page has the board's name and description inside the gate.
  - It has the framework section, 2 "More charts" sections with question titles and the explainer section, inside the gate's area.
  - The locked view lists what subscribers get on Risk, and none of the subscriber parts (AC16.1.4).
  - "More dashboards" lists Politician, Parties and Attendance.
  - The title, meta description, keywords and JSON-LD describe the new content, with no "45 risk rules".
  - None of the old cards (banner, heat map, distribution, anomaly, crisis, evolution, ethics, electoral) remain.
  - Every `canvas` on the page sits in a framework section (the framework spec's values-table check).

  The page entry test checks that it mounts the main view and the two section views. The recorded hooks in `dashboard-pages-hooks.json` are updated for this page only, with the reason. Story: US16.1 (AC16.1.1, AC16.1.4, AC16.1.5).
- [ ] **Step 10: Red.** Rewrite `cypress/e2e/dashboards-per-chart/risk.cy.js` for the new page, as `politician.cy.js` was. Update the Risk entries in `_helpers.js`, `all-dashboards.cy.js` (no legacy page left), `dashboards.cy.js` and `dashboards-no-scroll.cy.js`. The tests check:
  - A free visitor sees the locked view only.
  - A subscriber sees the summary starting with the prompt sentence, the four figures and the party bars.
  - Opening a bar shows its members as settled, with profile links to pages that exist for named serving members.
  - The two "More charts" sections draw.
  - Axe in light and dark, and 360 px with no sideways scrolling.

  They run against the preview after a build, so their red run is recorded before Step 11 against the existing build. Story: US16.1.
- [ ] **Step 11: Green.**
  - Update `dashboards/risk.html` to the board: title, meta description, keywords, og/twitter and JSON-LD; the description; the framework section, two "More charts" sections and the explainer inside `#risk-dashboard`; the locked-view list with per-view keys; and the related list.
  - Add `src/browser/dashboard-views/pages/risk.ts` and point the Risk page line in `main.ts` at it.
  - Delete `src/browser/dashboards/risk-dashboard.ts`, `tests/risk-dashboard.test.js` and fixtures only they use, and update the CSV contracts.

  Story: US16.1 (AC16.1.1, AC16.1.5).
- [ ] **Step 12: Refactor.** Run HTMLHint on `dashboards/risk.html` and `npm run check:interface-text`, then tidy. Story: US16.1.

### Build, preview and the maintainer's review

- [ ] **Step 13: Unit tests.** Run the unit command from `unit-test-instructions.md` (this unit's new and edited test files only), `tsc` for the browser and scripts projects, and ESLint on the touched files. Check each acceptance criterion against `inception/user-stories/stories.md`. Story: US16.1.
- [ ] **Step 14: Preview build.** Run `npm run build` (needed for the preview and Cypress; about 15 minutes) and record how long it took. Then run `npx cypress run --spec cypress/e2e/dashboards-per-chart/risk.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js,cypress/e2e/dashboards.cy.js,cypress/e2e/dashboards-no-scroll.cy.js` against the preview, and record the green run; the framework spec is expected to pass in full now. Stop the preview when done. Story: US16.1.
- [ ] **Step 15: Maintainer review and story records (FR4.3).**
  - Show the dashboard to the maintainer on the local subscriber preview (port 4180), free and subscribed, with any figure that differs from the board listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval.
  - Then mark Risk approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. With Risk, every dashboard in US-0106 is approved; the story's status is set by the intent's end, after Build and Test.
  - Add the criteria settled in the review to US16.1 ([Q3]), including the naming decision (FR4.4).
  - Update the `@module` headers of the new and changed files.

  Story: US16.1 (AC16.1.2).

## Story traceability

| Story | Plan steps |
|---|---|
| US16.1 AC16.1.1 | 5, 7, 9, 10, 11, 13, 14 |
| US16.1 AC16.1.2 | 5, 10, 15 |
| US16.1 AC16.1.3 | 2, 4, 5 |
| US16.1 AC16.1.4 | 9, 10, 14 |
| US16.1 AC16.1.5 | 6, 9, 11 |

The exact wording of the criteria is in `inception/user-stories/stories.md`; the developer checks each against it in Step 13.

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/risk.ts`, `src/browser/dashboard-views/summaries/risk.ts`, `src/browser/dashboard-views/pages/risk.ts`, the two "More charts" views beside `src/browser/dashboard-views/existing/risk.ts` |
| modify | `src/browser/dashboard-views/existing/risk.ts` (rewritten), `src/browser/main.ts` (Risk page line), `dashboards/risk.html`, `src/browser/i18n/locales/*.json` (14), `i18n/text-rules.json` |
| modify | `src/browser/cia/csv-contracts.ts`, `cypress/fixtures/csv-contracts.json` |
| delete | `src/browser/dashboards/risk-dashboard.ts`, `tests/risk-dashboard.test.js`, and fixtures only they use |
| create | `tests/dashboard-summaries/risk-module.test.ts`, `tests/dashboard-views/risk.test.ts`, `tests/dashboard-views/risk-more-charts.test.ts`, `tests/dashboard-views/risk-page-entry.test.ts`, `tests/public-pages/risk-page.test.ts` |
| modify | `tests/dashboard-views/existing.test.ts` (Risk cases moved out), `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-framework/chart-globals.test.ts`, `tests/dashboards/no-invented-values.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Risk entry), and other tests that name the deleted module (Risk entries only) |
| modify | `cypress/e2e/dashboards-per-chart/risk.cy.js` (rewritten), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`, `cypress/e2e/dashboards-no-scroll.cy.js` (Risk entries only), `docs/features/epic-01-parliament-dashboards.md` (Risk status only), `inception/user-stories/stories.md` (US16.1 criteria from the review) |
| generated | `cia-data/summaries/risk-members.csv`, `cia-data/summaries/data-dates.json` |

## Assumptions & Open Questions

- [assumption] The values tables stay under each chart, as on every other dashboard.
- [assumption] The maintainer's review on the preview (Step 15) is the dashboard's approval (FR4.3), and settles its own criteria ([Q3]).
- The seven open points above are settled at plan approval, and can be revisited in the review. Open point 3 (naming) is the decision FR4.4 leaves to this review.
