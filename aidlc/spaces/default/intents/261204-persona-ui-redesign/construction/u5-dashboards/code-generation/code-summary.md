# Code Summary: U5 u5-dashboards

U5 adds one dashboard framework, four new views drawing on U3, and moves the hub, the nine dashboards and the politician dashboard onto that framework.

Every dashboard page now opens with the same section, in this order:
1. a heading that states the finding;
2. a period control;
3. key figures with their change;
4. the main chart, with a "What this shows" panel;
5. a table of every value;
6. a free CSV download.

When there is no data for the period, or the data fails to load, the section shows a message instead of an empty chart.

Every secondary chart also gets a "Show the values" table and series that can be told apart without colour.

Plan Steps 1–19 and the added Step 17a (performance) are done. Three pages miss the Lighthouse mobile target of 90; see Open points.

## Files

New (application):
- **`src/browser/dashboard-framework/`**:
  - `types.ts`, `model.ts`, `periods.ts`;
  - `chart.ts` (patterns, `chartTable`);
  - `load.ts` (built on `shared/data-loader.ts`);
  - `render.ts`;
  - `mount.ts` (`renderDashboard`, `mountWithCharts`);
  - `values-table.ts` (the Chart.js values-table plugin and `d3ValuesTable`);
  - `index.ts`.
- **`src/browser/dashboard-views/`**:
  - the four new views: `government-alignment.ts`, `close-votes.ts`, `attendance.ts`, `committee-workload.ts`;
  - `shared.ts`, `summaries.ts`, `index.ts`, and `pages/*.ts`;
  - 11 view definitions for the existing pages under `existing/`.
- **Pages:** `dashboards/{government-alignment,close-votes,attendance,committee-workload}.html`.
- **Summary files:**
  - `scripts/build-dashboard-summaries.ts` and its folder: a prebuild step that writes `cia-data/summaries/{government-alignment,close-votes,attendance}.csv` (6 KB, 38 KB and 5 KB) from the 14 MB ballot export;
  - `src/browser/shared/register-chart-globals.ts`: loads Chart.js without D3 for the framework views.
- **Styles:** `styles/foundation/dashboard.css`.

New (tests):
- `tests/dashboard-framework/`, `tests/dashboard-views/` and `tests/dashboard-summaries/`, plus fixtures in `tests/fixtures/dashboard-views/` (11 CSVs).
- `cypress/e2e/dashboard-framework.cy.js`.

Changed:
- **Dashboard modules:** the 10 in `src/browser/dashboards/*` start through `mountWithCharts`, and their D3 charts get `d3ValuesTable`.
- **Hub:** `src/browser/cia-entry.ts` and `cia/dashboard-init.ts` (loading and error code removed).
- **Entry points:** `src/browser/main.ts` (`LAZY_DASHBOARDS` gains the new views, plus `loadFrameworkView`) and `shared/register-globals.ts` (registers the plugin).
- **Pages:** the 11 existing dashboard pages (framework section first, the old heading becomes "More charts"). D3 containers become `role="group"` where they are interactive.
- **Contrast fixes:** in `styles.css`, `dashboard/styles.css` and `styles/foundation/layout.css`.
- **Text:**
  - all 14 locale files get `dashboardFramework.*` and `dashboardViews.*`;
  - `i18n/text-rules.json`.
- **Page lists:** `vite.config.js`, `scripts/i18n-static-pages.ts`, `scripts/sitemap-xml/render/sitemap.ts`, `scripts/normalize-static-html-chrome/constants.ts`.
- **Build:** `package.json` (prebuild step).
- **Workflows:**
  - `.github/workflows/lighthouse-ci.yml`: URL list only;
  - `.github/workflows/test-dashboard.yml`: paths and spec list only;
  - neither file gets a new `uses:` line.
- **Docs:** `ARCHITECTURE.md` and `TRANSLATION_GUIDE.md`.
- **Existing tests:** rewritten where they asserted the old headings and spinners; none were deleted.
  - Vitest: `tests/dashboard-pages.test.js`, `tests/design-foundation/tokens.test.ts`, `tests/i18n-static-pages.test.ts`, `tests/committees-dashboard.test.js`.
  - Cypress: `cypress/e2e/{dashboard-page,dashboards,all-dashboards,politician-dashboard}.cy.js`, `dashboards-per-chart/_helpers.js`, `cypress/support/commands.js`.

Most of U5 was committed in 21cc50f3c5 and 68a5e44327, because a U2 commit was made while U5 was building. The Step 17a files are committed after this unit's sign-off.

## Key decisions

- **Secondary charts:** values tables come from a globally registered Chart.js plugin, not by rewriting each chart.
- **Static framework sections start `aria-busy="true"`.** While loading they reserve one screen of height, so the page does not shift when the data arrives.
- **Summary CSVs (Step 17a):** they are built at prebuild with the same U3 analytics, so the figures match. Each view downloads the summary it uses (AC4.3.1). "What this shows" also links the full 14 MB export.
- **Cypress and the service worker:** Cypress clears the service worker's cache, because it served cached CSVs past the intercepts.
- **Accessibility on old content:** the axe check covers whole pages. Problems it found in old content were fixed in place (contrast, roles, labels), not hidden from the check.
- **Ministers:** the data holds one ministry, so its finding names that ministry's count instead of claiming a "busiest" one.

## Test results

- **Unit tests:** targeted unit runs pass: 35 files and 340 tests after Step 17a.
- **Full suite:** the last full run, before Step 17a, gave 5,544 passed. A run during Step 17a gave 5,576 passed and 1 failed (a bundle check). That check was fixed and passes in the targeted run. The person asked for the full suite to run only once, near the end of the intent.
- **Coverage on the new folders:** 97.02% lines and 83.83% branches (target 90 and 80). The last whole-project run gave 88.48 / 78.68 / 92.43 / 89.74. The coverage floor and exclusion list in `vitest.config.js` are unchanged.
- **Static checks:** tsc and eslint clean (one warning that was already there); `check:interface-text` passes.
- **Cypress:** 379 of 379 passed before Step 17a. After it, 150 of 150 in the specs it touched.
- **Lighthouse 12** (mobile, local preview), performance / accessibility:

  | Page | Performance | Accessibility |
  |---|---|---|
  | Votes with the government | 90 (was 34) | 100 |
  | Closest votes | 89 | 100 |
  | Attendance | 83 | 100 |
  | Hub | 74 | 100 |
  | Parties | 94 | 100 |

## Deviations from the plan

- **Step 17a was added at the person's request.** It goes beyond the summaries: the loading section reserves space, and the framework views no longer load D3.
- **Accessibility fixes in old secondary content:** these were needed to meet WCAG 2.1 AA on the pages U5 now checks.
- **Two finding texts reworded** to avoid plural forms.

## Open points (carried forward; the person asked to move on)

- **Lighthouse below 90 on three pages:**
  - Attendance is at 83. Its member list loads the 128 KB members file; a members summary or a lazily loaded list would fix it.
  - Closest votes is at 89; a preload for its summary CSV would help.
  - The hub is at 74, because of the old CIA charts running alongside the framework.
- **Budget overruns** (`budget.json`, Lighthouse 12 has no budget audits):
  - attendance: LCP and TBT;
  - hub: FCP, LCP, TTI and TBT;
  - parties: TTI 4.6 s against 3.8 s.
- **Layout shift:** about 0.06 when the frame's web fonts arrive. That belongs to the U2 frame and is within budget.
- **Thin vote data:** the vote data is thin (48 ballots since 2018). Each new view says how many votes its figures rest on.
- **Text:** the 12 other languages' texts are AI drafts; there are no copy approvals or native checks yet.
- **Design:** the design overhaul the person asked for (US-0405) also covers the dashboard pages.
