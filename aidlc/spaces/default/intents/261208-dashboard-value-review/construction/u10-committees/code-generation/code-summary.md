# Code summary: U10 Committees (u10-committees), paused after Step 7

The work was paused at the person's request after Step 7 (Green). Steps 1–7 are done and ticked. Every test written so far passes. The page, the loader in `main.ts` and the old module are still unchanged.

## Files

- **Created**
  - `scripts/build-dashboard-summaries/modules/committees.ts`: the builder module, which writes 4 files.
  - `src/browser/dashboard-views/summaries/committees.ts`: the committee list (codes and name keys), the export parsers, the 4 summary builders and the parsers the browser uses.
  - `src/browser/dashboard-views/existing/committees-yearly.ts`: the "year by year" view.
  - `src/browser/dashboard-views/existing/committees-quarters.ts`: the "by quarter" view.
  - Tests: `tests/dashboard-summaries/committees-module.test.ts` (8), `tests/dashboard-views/committees.test.ts` (12), `tests/dashboard-views/committees-more-charts.test.ts` (6).
- **Modified**
  - `src/browser/dashboard-views/existing/committees.ts`: now the full main view (summary, 4 figures, comparison, top 10 plus a full table, drill-down).
  - `scripts/build-dashboard-summaries/sources.ts`: the reader cache fix (see Deviations).
  - The 14 files in `src/browser/i18n/locales/`: `dashboardViews.committees.*` was rewritten, and `committeesYearly.*` and `committeesQuarters.*` were added. English and Swedish are written properly; the other 12 are drafts that need review.
  - `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`: they now expect the new module and its 4 files.
  - `tests/dashboard-views/existing.test.ts`: the old Committees block was removed, because it moved to `committees.test.ts`.
- **Generated** (Step 4 real run): `cia-data/summaries/committees-{documents,decisions,quarters,latest}.csv`, and `cia-data/summaries/data-dates.json` (4 new entries; the other summaries are byte-identical).

## Key decisions

- **Reports:** a report is keyed on (`rm`, `committee_report`). SoU37 really does repeat, in 2020/21, 2021/22 and 2025/26.
- **What counts as decided:** a decision point counts as decided only when `decision_type` is `acklamation` or `röstning`. A blank or `-` type counts as not decided, never as an acclamation.
  - A report counts as "by vote" when any of its points went to a vote.
  - "The committee won" means the committee won every decided point.
- **Years:** the year of a decision is the year of its `public_date`. That is the date the board shows, and the export has no separate decision date.
- **Complete years only:** the documents and quarters files keep only complete years (up to `now − 1`), so the partial year 2026 is never offered. This matches the board, which offers 2025, 2024, 2023.
- **Committees covered:** the 15 standing committees, UFöU, and LU and BoU (both closed in 2006). Other joint committees (JuSoU, KUU and others, 118 points in all years) are left out of every file.
- **Periods:** the main view's periods are newest first, and the newest is shown by default.
- **Data dates:**
  - The documents file is the first source, so the chart and the key figures both carry the documents file's date, 31 Dec 2025.
  - The framework shows only one date per view (see Deviations).
- **Link checks:** the drill links are `https://data.riksdagen.se/dokument/<id>.html`. A curl HEAD on HD01SoU37 returned 200.

## Deviations from the plan

1. **Shared file `scripts/build-dashboard-summaries/sources.ts` edited.**
   - The reader cache was keyed on the file name only. The committee-workload module runs first and reads the decisions with its own parser, so the Committees module would have been handed workload's records.
   - The cache is now keyed on file and parser.
   - A test covers it: the 1 MB test runs both modules.
2. **No shared summary lists edited.** The Committees module keeps its own file list (`COMMITTEES_FILES` and `COMMITTEES_OUTPUTS`) instead of adding entries to `SUMMARY_FILES` and `SUMMARY_OUTPUTS`. Because of that, `data-builder.test.ts` and `build-script.test.ts` needed small edits to expect the 4 extra files.
3. **`existing.test.ts` changed ahead of plan.** Its Committees block was removed now (the plan has this in Step 11), so the tests stay green.
4. **Comparison wording.** The thin bar's words come from the framework key `dashboardFramework.comparison.value`. The page reads "2021: 617", not the board's "was 617". Matching the board needs a change to the shared framework text.
5. **Data dates.** The board shows two dates: figures as of 28 May 2026, and the chart as of the end of 2025. The framework gives one date per view, so both show 31 Dec 2025. Two dates need a shared framework change.
6. **"Open every report from this committee".** `DrillSpec.link` is one fixed link per view, not one per bar. The link is therefore "Open every committee report on the Riksdag’s site", pointing to `https://www.riksdagen.se/sv/dokument-och-lagar/?doktyp=bet` (returns 200). A per-committee link needs a shared framework change.
7. **Chart note.** The board's chart note sits under the finding. The view puts it in "What this shows" (the explainer), the framework's place for it.
8. **Shares are written as percentages.** The board says "one in six was settled by a vote"; the summary gives the share as a percentage. Figures use the framework's one-decimal format ("28.4%", "−38.1%"), not the board's whole numbers.
9. **Process slip.** One edit to `summaries/committees.ts` was made through a shell `python3` script, not the file tools. The content is correct and was reviewed.

## Figures that differ from the board

All are built from the data, and none were changed to match the board.

| Board | Data | Why |
|---|---|---|
| SoU 557, was 617 (2021) | 557, was 617 | Same. |
| Top 10 of 16 committees and their values | Same 10 in the same order, same values | Same. |
| −38 %, Social Insurance (SfU) | −38.1 %, SfU (174 against 281) | Same. SfU, not SoU, has the largest fall; the board's label is right. |
| 338 committee reports decided in 2025 | **225** | 338 is every report with a 2025 public date. 113 of them have no recorded decision yet (decision_type blank; mostly Oct–Dec 2025). |
| 16 % settled by a vote ("one in six") | **28.4 %** (306 of 1,076 decided points) | 16 % (306 of 1,941) divides by every point, including 865 with no decision recorded. |
| "nearly every decision" backed the committee | **every decision** (1,076 of 1,076 in 2025) | The sentence follows the data: every, nearly every (95 % or more), or the share. |
| "Foreign Affairs and Defence handled more" | **Constitution, Foreign Affairs and Defence** | KU also rose, 321 against 319. 12 committees fell, 3 rose and UFöU stayed the same. |
| Data as of 28 May 2026 | Newest decided point 25 May 2026; the page shows 31 Dec 2025 (see Deviation 5) | 28 May is the newest row, which is undecided. |
| SoU drill: SoU37, SoU19, SoU1, SoU8, SoU11, all "by acclamation" | SoU37 (acclamation), **SoU19 (by vote)**, SoU1 (acclamation), **SoU11 (acclamation), SoU10 (by vote)** | SoU19 had 3 votes among 10 points. SoU10, SoU8 and SoU11 share 19 Aug 2025; ties go by higher report number, so SoU8 drops out. |
| "Reports per committee since 2002" (yearly view) | The series counts documents (`doc_count`) | This is the plan's assumption. The board's word "reports" is kept, but the series is documents. |

## Tests

- **Baseline** (Step 1, unchanged tree): `npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts` gave 3 files and 166 passed.
- **Red runs**
  - Step 2, `committees-module.test.ts`: the file failed to load (the module does not exist yet), so its 8 tests did not run.
  - Step 5, `committees.test.ts`: 11 failed and 1 passed (12). The one that passed is the empty-data case, which the old view also meets.
  - Step 6, `committees-more-charts.test.ts`: the file failed to load (the views do not exist yet), so its 6 tests did not run.
  - After Step 3, `data-builder.test.ts` failed 2 tests (the module list and the dates keys) and `build-script.test.ts` failed 1 test (the log count) until they were updated.
- **Current run** (after Step 7): `npx vitest run tests/dashboard-summaries/committees-module.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-views/committees.test.ts tests/dashboard-views/committees-more-charts.test.ts tests/dashboard-views/existing.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-offer.test.ts` gave 8 files and 224 passed.
- **Also run:** `tests/dashboard-framework/texts.test.ts` and the i18n tests, 68 passed. All 14 locale files parse as JSON.
- **Checks**
  - `npx tsc --noEmit -p tsconfig.browser.json`: clean.
  - `npx tsc --noEmit -p tsconfig.scripts.json`: clean.
  - ESLint on the new and changed files: clean.
  - HTMLHint and `check:interface-text` were not run (Steps 11–12).
- **Cypress:** not run (Step 14).
- **Full unit command:** the full command from `unit-test-instructions.md` was not run, because `committees-page.test.ts` does not exist yet (Step 9).

## Coverage of the new files

Not measured yet; coverage is checked in Step 13 and in Build and Test. The new builder, summary and view files are exercised by 26 new tests.

## Tests written but not executed

None. Every test written so far has been run.

## Not yet done

- Step 8: Refactor the views (ESLint and `tsc` are already clean).
- Step 9: Page test `tests/public-pages/committees-page.test.ts` (Red), and the hooks update in `dashboard-pages-hooks.json`.
- Step 10: Rewrite `cypress/e2e/dashboards-per-chart/committees.cy.js`.
- Step 11: `dashboards/committees.html` to the board, the Committees entry in `main.ts`, the new page module, and deleting the old module.
  - Deleting the old module also needs reference edits outside the plan's list: `tsconfig.scripts.json`, `tsconfig.npm-scripts.json`, `vitest.config.js`, `tsconfig.typedoc.json`, `knip.json`, `typedoc.json`, and `tests/committees-dashboard.test.js` (the old module's own test, which would be deleted).
  - `tests/public-pages/dashboard-pages-direction-a.test.ts` (the summary-key and single `[data-rm-dashboard]` assertions) and `tests/public-pages/dashboard-gate-offer.test.ts` (per-dashboard "what you get" keys) need small changes to accept the page's own description and the Committees wording.
  - The locale keys only the dropped charts used still need removing.
- Step 12: HTMLHint and `check:interface-text`.
- Step 13: The full unit command, `tsc` and ESLint.
- Step 14: `npm run build` and Cypress.
- Steps 15–16: For the conductor (the maintainer's review, the epic status). The `@module` headers of the new files are already written.
