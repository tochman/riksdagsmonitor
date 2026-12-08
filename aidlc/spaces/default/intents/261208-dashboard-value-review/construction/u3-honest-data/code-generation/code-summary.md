# Code summary: U3 honest data (u3-honest-data)

All 12 plan steps are done, test first (TDD). No displayed value on the Risk, Coalitions, Anomaly detection or Parties dashboards comes from `Math.random()` or invented data any more (FR2.1).

## Files

**Modified**
- **The four modules:** `src/browser/dashboards/risk-dashboard.ts`, `coalition-dashboard.ts`, `anomaly-detection.ts` and `party-dashboard.ts`.
- **Shared helpers:**
  - `src/browser/shared/dom-utils.ts`: `DataSourceType` is now only `'live'`.
  - `src/browser/shared/fallback-ui.ts`: new `renderChartFailure` and `clearChartFailure`.
- **Page:** `dashboards/risk.html`, where the removed cards and the "Last Updated" line are marked `hidden`.
- **Tests:** `tests/risk-dashboard.test.js`, `tests/coalition-dashboard.test.js`, `tests/party-dashboard.test.js` and `tests/data-source-disclaimer.test.ts`.
- **Cypress:** `cypress/e2e/all-dashboards.cy.js` and `cypress/e2e/dashboards-per-chart/_helpers.js`. They no longer expect the three removed Risk charts.

**Created**
- `tests/dashboards/no-invented-values.test.ts`: the guard.
- `tests/anomaly-detection.test.ts`.

**Deleted:** none. `vitest.config.js` is unchanged.

## Key decisions

- **Guard.** A source-reading test fails if any dashboard module or view calls `Math.random()`, defines mock or fallback generators, shows "last updated" from today's date, or passes a `synthetic` or `mock` disclaimer. New cases in later units fail it too.
- **Failed state.** The new `renderChartFailure` hides the chart and puts the existing error card, with Try again, after it. Each chart reloads only its own file. It reuses the existing `dashboardFramework.loadError` and `dashboardFramework.retry` texts, so no new texts were added. (`showErrorState` has no Try again.)
- **Risk.**
  - The heatmap shows the 5 categories the export has, with each cell a real violation count, and leaves a blank cell out.
  - The early-warning banner, the distribution chart and the electoral top 10 use each member's real `risk_score`, once per member.
  - The 90-day anomaly chart, the crisis resilience radar, the risk evolution lines and the ethics top 10 are hidden (AC2.1.3).
  - The top 10 lists are built with DOM methods.
- **Coalitions.** All mock generators and `useMockData` are gone. A failed or empty file leaves its chart in the failed state. A party missing from a file gets no bar, never a stand-in 80, and a missing year is a gap, not 0.
- **Anomaly detection.** `generateFallbackData()` is gone. An empty or failed load hides the chart grid and shows one failed state with Try again.
- **Parties.** The attribution line has no "Last updated: today" and is built with DOM methods. A page with no data shows the failed state, not a "synthetic" label.

## Deviations from the plan

- **More invented values found and removed.** These were beyond the plan's list but covered by its "every invented value" scope and AC2.1.1:
  - On Parties, a stand-in comparison score of 50 and a momentum default of 50 for a party with no data.
  - On Parties, three hard-coded coalition pairs (85, 72 and 55%) and an invented 1990–2026 axis.
  - On Risk, a "Last Updated" set from today's date.

  A party with no row now gets no bar or slice.
- **Two files outside the plan's list.** `fallback-ui.ts` gained the shared failed-state helper, and the two Cypress files stopped expecting the removed Risk charts.
- **Coverage command.** The Step 10 reading command, as written, measured nothing: the config's `src/browser/dashboards/**` exclusion wins over `--coverage.include`. It was re-run with `--coverage.exclude=tests/**` as a reading run, and the config is unchanged.
- **Disclaimer values.** `'synthetic'` lost its last caller in Step 9 rather than Step 5, and four disclaimer tests for removed values went with it.

## Tests

- **Baseline:** 4 files, 172 passed.
- **Red runs:** at Steps 2, 3, 6 and 7, with 4, 9, 7 and 5 failing.
- **Final unit command:** 6 files, **187 passed**.
- **Checks:** `tsc --noEmit` (browser project), ESLint on the touched files, and HTMLHint on `dashboards/risk.html` are all clean.

**Coverage of the four modules** (statements, branches, functions, lines):

| Module | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| `risk-dashboard.ts` | 68.3 | 50 | 63.0 | 69.3 |
| `coalition-dashboard.ts` | 31.2 | 23.3 | 30.2 | 32.1 |
| `anomaly-detection.ts` | 25.3 | 14.5 | 21.3 | 27.0 |
| `party-dashboard.ts` | 79.4 | 57.9 | 75.9 | 82.5 |

None meets 80/80/70/70, so all four stay excluded, and no threshold changed. The gaps go to U17, U9, U16 and U8. The exclusion is one glob, `src/browser/dashboards/**`, so taking one module out of it later means splitting that entry.

## After the unit check

The first unit check (`npx vitest run --changed main`) failed one test: `tests/public-pages/dashboard-pages-direction-a.test.ts` pins a fingerprint of the Risk page's chart markup, and U3's `hidden` attributes changed it on purpose. Every canvas id and recorded hook is unchanged, so the recorded fingerprint in `tests/public-pages/dashboard-pages-hooks.json` was updated to the new markup. That test now passes 95 of 95.

## Tests written but not executed

- **Cypress:** the two edited specs, `all-dashboards.cy.js` and the per-chart helpers, were not run. They need a full build and run in Build and Test, or before merge.
- **Full suite:** not run, per the person's instruction (targeted tests only).

## Left for the later units

- **Risk (U17):**
  - The page texts still say "45 Rules × 349 MPs" and describe the P90/P99 method.
  - `risk_score` runs from 10 to 47, but the 0–10 tiers rate every member CRITICAL.
  - "Electoral Risk %" can exceed 100%.
- **Coalitions (U9):** voting anomalies are plotted at a fixed date, because the file has none. Missing party pairs are still painted at 50% in the heatmap and the network.
- **Parties (U8):**
  - The comparison chart scales `docs_per_member` by ×10.
  - The coalition list uses `innerHTML` and inline styles.
  - The attribution keeps its `style.cssText`.
