# Code Generation Plan: U3 honest data (u3-honest-data)

## Summary

- Builds: removal of every invented value from the Risk, Coalitions, Anomaly detection and Parties modules; a failed load shows the failed state, and a part with no real source left is hidden
- Touches: `src/browser/dashboards/{risk-dashboard,coalition-dashboard,anomaly-detection,party-dashboard}.ts`, `src/browser/shared/dom-utils.ts` (disclaimer types), their four existing test files, and the matching dashboard pages where a part is hidden
- Tests: about 24 new or changed Vitest tests in 5 files, including one guard test that fails on any `Math.random()` or mock data in a dashboard module

## Scope

**Story:** US2.1 (AC2.1.1, AC2.1.2, AC2.1.3), from `inception/user-stories/stories.md`. Requirement FR2.1.

**Component:** LegacyChartModules (`inception/domain-design/components.md`).

**Boundaries** (from `unit-of-work.md`):
- Remove invented values only, and replace them with the failed state or with nothing (AC2.1.3). No redesign: the charts move later, in U8 (Parties), U9 (Coalitions), U16 (Anomaly detection) and U17 (Risk).
- Texts already on the page stay; a hidden part takes its heading with it.

**What is invented today** (read from the code):
- **Risk** (`risk-dashboard.ts`):
  - The heatmap fills about 45 "rules" by adding a random variation to each member's one `risk_score`. The export (`view_politician_risk_summary_sample.csv`) has real counts for only 5 of them: `absenteeism_violations`, `effectiveness_violations`, `discipline_violations`, `productivity_violations` and `collaboration_violations`.
  - The 90-day anomaly chart, the party crisis resilience radar and the risk evolution lines since 2020 are all built from `Math.random()` alone.
  - The "ethics concerns" top 10 picks real member names with a random filter.
- **Coalitions** (`coalition-dashboard.ts`): each of five loaders falls back to `generateMock*` data when a file fails or is empty, and a `useMockData` switch can force it.
- **Anomaly detection** (`anomaly-detection.ts`): `generateFallbackData()` invents eight years of quarterly z-scores when every source fails.
- **Parties** (`party-dashboard.ts`): the attribution line shows "Last updated: <today>" from `new Date()`, and it labels a page with no data "synthetic".

**Code style** follows `team.md`: strict TypeScript, no `any`, and DOM methods. Lines this unit touches that build HTML from data with `innerHTML`, such as the Risk top 10 lists and the Parties attribution, move to DOM methods.

**Coverage:** each of the four module files this unit touches comes into coverage (requirements [Q7]). Their entries in the coverage exclusion list in `vitest.config.js` are removed only when their own tests carry them at the 80/80/70/70 floor. Build and Test checks that floor on the full suite.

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

Layers that apply here are the data loading in each module (data access) and what each module draws (frontend behaviour). There is no data model, server or endpoint layer in this unit.

## Steps

### Runner and guard

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/party-dashboard.test.js tests/data-source-disclaimer.test.ts` and record the pass count as the baseline. Story: US2.1.
- [x] **Step 2: Red, the guard.** Write `tests/dashboards/no-invented-values.test.ts` (4 tests) and record the failing output (FR2.1 pass criterion). The guard fails when:
  - Any `.ts` file under `src/browser/dashboards/` or `src/browser/dashboard-views/` calls `Math.random(`.
  - Any of them defines or calls `generateMock`, `generateFallbackData` or `useMockData`.
  - `party-dashboard.ts` shows a "last updated" built from `new Date()`.
  - Any dashboard module passes `'synthetic'` or `'mock'` to `showDataSourceDisclaimer`.

  The guard reads source text, so a new invented value in any later unit fails it too. Story: US2.1 (AC2.1.1).

### Data access: no fallback data

- [x] **Step 3: Red.** Rewrite the fallback tests in `tests/coalition-dashboard.test.js` (5 tests) and record the failing output:
  - A failed or empty fetch leaves that dataset empty and marks the chart failed.
  - No mock generators are exported.
  - `useMockData` is gone.
  - A good fetch still loads as before.
  - The data-source disclaimer is never "mock".

  In the same red run, add 3 tests to a new `tests/anomaly-detection.test.ts`:
  - When every source fails, the loader returns no rows and reports the failure; it never returns invented rows.
  - A good fetch parses as before.
  - The data-source type is never "synthetic".

  Story: US2.1 (AC2.1.2).
- [x] **Step 4: Green.**
  - In `coalition-dashboard.ts`, delete `generateMockCoalitionData`, `generateMockBehavioralData`, `generateMockDecisionData`, `generateMockAnomalyData`, `generateMockAnnualVotesData` and `useMockData`. On a failed or empty load, the dataset stays empty and its chart shows the existing failed state, with a Try again that reloads (`showErrorState` in `shared/dom-utils.ts`, already used by the older modules).
  - In `anomaly-detection.ts`, delete `generateFallbackData()`. When every source fails, show the failed state with Try again.
  - Story: US2.1 (AC2.1.2).
- [x] **Step 5: Refactor.** Remove the now-unused `'synthetic' | 'mock'` branches the modules passed to the disclaimer. `DataSourceType` in `dom-utils.ts` keeps its values for other callers, if any remain (checked with a search), and loses the ones nothing uses. Keep `tests/data-source-disclaimer.test.ts` green: update it only for values removed with no caller left. Story: US2.1.

### Frontend behaviour: what each page draws

- [x] **Step 6: Red.** Extend `tests/risk-dashboard.test.js` (7 tests) and record the failing output:
  - The heatmap shows only the 5 categories the export has, each cell the member's real violation count from its column, with no variation added.
  - The same input always draws the same cells.
  - The anomaly, crisis resilience and risk evolution charts, and the ethics top 10, are not drawn, and their sections are hidden (AC2.1.3).
  - The top 10 lists build their items with DOM methods, so a name with `<` shows as text.
  - A failed risk file shows the failed state on the heatmap and lists.

  Story: US2.1 (AC2.1.1, AC2.1.2, AC2.1.3).
- [x] **Step 7: Red.** Extend `tests/party-dashboard.test.js` (3 tests) and record the failing output:
  - The attribution line has no "Last updated" and no date from `new Date()`.
  - The attribution is built with DOM methods, so its link is an element, not parsed HTML.
  - With no data, the page shows the failed state rather than a "synthetic" disclaimer.

  Story: US2.1 (AC2.1.1).
- [x] **Step 8: Green.**
  - In `risk-dashboard.ts`:
    - Map the 5 real violation columns to their rule names and drop the invented rules.
    - Remove `createAnomalyDetectionChart`, `createCrisisResilienceChart`, `createRiskEvolutionChart` and the ethics list.
    - Hide their sections by setting `hidden` on each chart's card (found by its canvas or list id), so the page shows no empty card.
    - Build the top 10 lists with DOM methods.
  - In `party-dashboard.ts`, build the attribution with DOM methods and without the date, and replace the "synthetic" disclaimer with the failed state.
  - Story: US2.1.
- [x] **Step 9: Refactor.**
  - Remove helpers, types and constants left unused (`AnomalyPoint`, `ResiliencePoint`, unused `RISK_RULES` entries), with ESLint and `tsc` clean.
  - Mark the hidden cards with `hidden` in the HTML of `dashboards/risk.html` too, so they don't show before the script runs. Their texts stay in the locale files for U17 to reuse or delete.
  - Story: US2.1.

### Coverage, checks and records

- [x] **Step 10: Coverage of touched modules.** Run the four module test files with coverage limited to those files (`npx vitest run <the 5 test files> --coverage.enabled --coverage.include=<the 4 module paths> --coverage.thresholds.lines=0 --coverage.thresholds.functions=0 --coverage.thresholds.branches=0 --coverage.thresholds.statements=0`, a reading run only), and record each file's numbers.
  - Remove a module's entry from the exclusion list in `vitest.config.js` only when its numbers meet 80/80/70/70.
  - A module below that floor stays excluded. The gap is recorded in the code summary for its dashboard unit (U8, U9, U16 or U17), never hidden by changing a threshold.
  - Story: US2.1 (requirements [Q7]).
- [x] **Step 11: Checks.** Run `npx tsc --noEmit -p tsconfig.browser.json`, ESLint on the touched files, HTMLHint on `dashboards/risk.html`, and the unit command from `unit-test-instructions.md`. Story: US2.1.
- [x] **Step 12: Records.** Update the `@module` headers of the four modules to say what was removed and why (FR2.1). US-0106 stays 🚧 In progress. Story: US2.1.

## Story traceability

| Story | Plan steps |
|---|---|
| US2.1 (AC2.1.1) | 2, 6–9 |
| US2.1 (AC2.1.2) | 3–5, 6, 8 |
| US2.1 (AC2.1.3) | 6, 8, 9 |
| US2.1 (coverage) | 10 |

## Files

| Action | Path |
|---|---|
| modify | `src/browser/dashboards/risk-dashboard.ts`, `coalition-dashboard.ts`, `anomaly-detection.ts`, `party-dashboard.ts` |
| modify | `src/browser/shared/dom-utils.ts` (only if a disclaimer value loses its last caller) |
| modify | `dashboards/risk.html` (`hidden` on the removed cards) |
| modify | `vitest.config.js` (only removing exclusion entries for modules that meet the floor) |
| modify | `tests/risk-dashboard.test.js`, `tests/coalition-dashboard.test.js`, `tests/party-dashboard.test.js`, `tests/data-source-disclaimer.test.ts` (only if a value is removed) |
| create | `tests/dashboards/no-invented-values.test.ts`, `tests/anomaly-detection.test.ts` |

## Assumptions & Open Questions

- [assumption] The Risk heatmap keeps the 5 categories the export has rather than being hidden: it is real data, and AC2.1.3 hides only parts with no source left. U17 settles its final form in the Risk review.
- [assumption] Hiding a card with `hidden` (both in the HTML and from the script) is "not shown" in AC2.1.3. Nothing new is drawn in its place.
- [assumption] The guard reads source text rather than running each module. That is enough for FR2.1's pass criterion and catches new cases in later units.
