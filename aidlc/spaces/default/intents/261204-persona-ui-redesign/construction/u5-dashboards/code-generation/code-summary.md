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

## Step 17b (loop-back 1)

Build and Test measured Lighthouse mobile performance at 53 on *committee workload*, 82 on *attendance* and 78 on the hub (NFR2, AC1.7.1). This step fixes the causes it found.

**What changed**

- **Two more summary CSVs.** `scripts/build-dashboard-summaries/build.ts` now also writes:
  - `cia-data/summaries/committee-workload.csv`: matters received and reports delivered per committee and year, 6.7 KB in place of the 11 MB committee-decisions export.
  - `cia-data/summaries/attendance-members.csv`: the serving members, with the five columns the lookup reads, 14 KB in place of the 554 KB member export.
  - The builders `workloadSummary` and `attendanceMembersSummary` and the parser `parseWorkloadSummary` are in `src/browser/dashboard-views/summaries.ts`.
  - A missing source fails the prebuild with the file named, and nothing is written.
  - Rows are per committee and **year**, not per session as the plan said, because the view's periods are years (AC5.4.1).
- **Views on the summaries.**
  - `committee-workload.ts` loads only its summary and offers it as the download. "What this shows" links the full decisions export.
  - `attendance.ts` reads its member list from the new summary.
- **Static headings.** Each of the 15 dashboard pages' framework `h1` now carries `data-rm-part="heading"` and `data-testid="dashboard-finding"`.
  - `render.ts` writes the finding into that same element and never takes it out of the page, so it paints before any data.
  - It drops the `data-i18n` key on adoption, so the translator cannot write the title back over the finding. The other 13 languages still get the title from i18n before the finding arrives.
- **Hub loading order.** `cia-entry.ts` no longer imports chart code.
  - `cia/hub-loader.ts` loads Chart.js after the first paint for the framework section.
  - The legacy CIA charts (`cia/hub-charts.ts`, with D3 and the bootstrap import) load when `#dashboard-content` comes within 400 px of the viewport, or after the first paint where IntersectionObserver is missing.
  - The banner already had `loading="eager"` and `fetchpriority="high"`; a test now holds that.
- **Round 2: Chart.js no longer blocks the view.** `dashboard-framework/lazy-view.ts` (used by `main.ts`) starts a view once its module and Papa Parse (`shared/register-papa-global.ts`) are there, and passes the Chart.js promise as `chartReady`.
  - `render.ts` shows the finding, figures and table at once and draws the chart when Chart.js arrives, for the period shown at that moment only.
  - If Chart.js fails, the chart is left out and the table keeps every value.
  - The four page modules pass the promise on.
- **Tests rewritten to the new contract, none deleted:**
  - `tests/cia-dashboard-entry-contract.test.ts`: the bootstrap rules now apply to `hub-charts.ts`.
  - `tests/dashboard-bundle-integrity.test.ts`: `cia-entry` imports no chart, d3 or register-globals chunk; the `hub-charts` chunk imports and calls register-globals.
  - `cypress/e2e/dashboard-framework.cy.js`: committee workload downloads its summary and links the decisions export. The all-pages loop scrolls the hub's chart section into view. A new hub test checks that D3 loads only after that scroll.

**Red → Green**

- **Red, round 1.** 9 test files failed: 36 tests, plus 4 files that could not import. The new builders, `hub-loader.ts` and `hub-charts.ts` did not exist, and no page heading had the finding attributes. The new committee-workload and attendance assertions were in the 4 files that could not import.
- **Green, round 1.** Every one of those files passed. Among them: the summary and view tests (50), the render tests (14) and the hub loading tests (11). The bundle checks (35) passed after the build.
- **Red, round 2.** 6 tests failed: two `chartReady` render tests and four page tests. `lazy-view.test.ts` and `chart-globals.test.ts` could not import.
- **Green, round 2.** Targeted run of the unit command plus the touched files: 34 files, 1,022 tests passed.
- **Coverage on the unit's folders:** 97.12% lines and 84.52% branches (target 90 and 80).
- **Static checks:** both `tsc` checks and eslint on the touched files are clean, and HTMLHint finds no errors on the 15 pages.

**Build and browser tests**

- `npm run build` exited 0 (`builds/bt/build-17b.log`). Afterwards `tests/dashboard-bundle-integrity.test.ts` passed 35 of 35.
- Cypress: 403 of 403 passed in seven specs:
  - `dashboard-framework`, `dashboard-page`, `dashboards`, `all-dashboards`, `dashboards-no-scroll`, `accessibility`;
  - `dashboards-per-chart/cia-hub`.

**Lighthouse 12, mobile** (local preview, `builds/bt/lh/*.json`; performance / accessibility)

| Page | Before | After |
|---|---|---|
| Hub | 78 / 100 | 93 / 100 |
| Committee workload | 53 / 100 | 94 / 100 |
| Attendance | 82 / 100 | 90 / 100 (88–90 over six runs) |
| Closest votes | 90 / 100 | 96 / 100 |
| Votes with the government | 90 / 100 | 92 / 100 |
| Parties | 92 / 100 | 93 / 100 |

The other nine pages stayed at 92 or more.

**Why attendance sat on the line (88–90) after round 2.**
- Its LCP element is the figure's change text, "+8.3 points on the previous period" (7,806 px² at 412 px wide). It paints after the data, at 3.3 s simulated.
- The static heading "Attendance" is one word (4,962 px²), so it loses.
- On *closest votes* the static heading wins by a small margin (5,567 against 5,163 px²). On *committee workload* and *votes with the government* it wins clearly (9,168 and 11,645).
- Two more rounds did not move LCP:
  - preloading the three CSVs (tried and removed);
  - not waiting for Chart.js (kept, because it lowered total blocking time from about 120 ms to 50–70 ms).
- The person chose the fix in round 3: a static lead line under each new view's heading.

**Round 3: static lead line under the heading**

- **What changed.**
  - Each of the four new view pages (`dashboards/{government-alignment,close-votes,attendance,committee-workload}.html`) has a `<p class="rm-dashboard-lead" data-rm-part="lead" data-i18n="dashboardViews.<id>.lead">` right after its `h1`. The English text is in the HTML, so it paints with the page.
  - The new key `dashboardViews.<id>.lead` is in all 14 locale files. English and Swedish are written for use. The other 12 are AI drafts. `dashboardViews.*` is already in `checkedKeys` in `i18n/text-rules.json`, so the leads count in the native-check `keysVersion`; those languages stay on the native-check list until a native speaker records a check.
  - `render.ts` keeps the lead under the heading through loading, period changes and a failure (`findLead`, and a `lead` argument to `replaceAfterHeading`). The lead keeps its `data-i18n` key, so the page translator translates it.
  - `styles/foundation/dashboard.css` adds `.rm-dashboard-lead` (no margin, at most 65 characters wide, ink colour).
- **Red.** 10 tests failed: 4 page tests (no lead after the h1), 4 locale tests (no `lead` key) in `tests/dashboard-pages.test.js`, and 2 render tests in `tests/dashboard-framework/render.test.ts` (the lead was removed when the data was shown).
- **Green.** Those 2 files passed 260 of 260. With `tests/dashboard-views`, `tests/dashboard-framework` and the 3 i18n test files: 21 files, 513 tests passed.
- **Checks.** `npx tsx scripts/check-interface-text.ts` passed. Both `tsc` checks, eslint on the touched files and HTMLHint on the four pages are clean.
- **Build and Cypress.** `npm run build` exited 0 (`builds/bt/build-17b-lead.log`). Cypress passed 378 of 378 in `dashboard-framework`, `dashboard-page`, `dashboards`, `all-dashboards`, `dashboards-no-scroll` and `accessibility` (`builds/bt/cypress-17b-lead.log`).
- **Lighthouse 12, mobile, three runs each** (`builds/bt/lh-lead/*.json`; performance / accessibility):

| Page | Round 2 | Round 3 (range over three runs) | LCP element now |
|---|---|---|---|
| Attendance | 88–90 / 100 | 95–96 / 100 | the static lead |
| Closest votes | 96 / 100 | 94–95 / 100 | the static lead |
| Hub | 93 / 100 | 90–93 / 100 | the hero banner image (unchanged; the hub has no lead) |

- On attendance, LCP moved from 3.3 s to 2.1–2.3 s simulated. The lead is now the largest text and is in the HTML.
- The hub was not changed in round 3. Its 90–93 range is run-to-run noise around the banner image's LCP (2.7–3.2 s). It stays at 90 or more but has the least margin of the six pages.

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
