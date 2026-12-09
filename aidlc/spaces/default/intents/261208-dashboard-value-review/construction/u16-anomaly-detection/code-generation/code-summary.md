# Code summary: U16 Anomaly detection (u16-anomaly-detection)

The Anomaly detection subscriber dashboard is rebuilt on the shared dashboard framework from its refined board. The maintainer approved it on the local subscriber preview on 2026-12-09 (plan Step 15). All 16 plan steps are done.

## Files

**Created**
- `scripts/build-dashboard-summaries/modules/anomaly-detection.ts`: the builder module. It writes `anomaly-quarters.csv` from the anomaly export and `anomaly-timeline.csv` from the quarterly export, after checking their columns.
- `src/browser/dashboard-views/summaries/anomaly-detection.ts`: the prepared files' shapes, parsers and sources.
- `src/browser/dashboard-views/existing/anomaly-detection-timeline.ts`: the "More charts" timeline view.
- `src/browser/dashboard-views/pages/anomaly-detection.ts`: the page entry. It mounts the main view and the timeline view.
- Tests:
  - `tests/dashboard-summaries/anomaly-detection-module.test.ts` (7)
  - `tests/dashboard-views/anomaly-detection.test.ts` (13)
  - `tests/dashboard-views/anomaly-detection-timeline.test.ts` (4)
  - `tests/dashboard-views/anomaly-detection-page-entry.test.ts` (2)
  - `tests/public-pages/anomaly-detection-page.test.ts` (6)
  - the fixture `tests/fixtures/analytics/seasonal-anomaly-detection.csv`

**Generated**
- `cia-data/summaries/anomaly-quarters.csv`: 25 rows, 1,880 bytes, dated 2026-03-31.
- `cia-data/summaries/anomaly-timeline.csv`: 87 rows, 4,418 bytes, dated 2026-06-30.
- `cia-data/summaries/data-dates.json`: the two new entries.

**Modified**
- `src/browser/dashboard-views/existing/anomaly-detection.ts`: rewritten as the main view.
- `src/browser/main.ts`: the Anomaly detection entry loads the page entry.
- `dashboards/anomaly-detection.html`: rebuilt on the board.
  - New title, meta, JSON-LD and description.
  - A framework section and one "More charts" section.
  - The alert banner, filters and old charts are removed.
  - The locked-view list and "More dashboards" (Seasonal patterns, Election cycle, Attendance) are updated.
- All 14 locale files:
  - New `dashboardViews.anomalyDetection.*` and `dashboardViews.anomalyDetectionTimeline.*` blocks.
  - Three framework keys only the old view used are removed.
  - The page title is rewritten.
  - English and Swedish are written properly. The other 12 are drafted and marked for review.
- Tests and specs that named the old module or its charts, in those references only:
  - `tests/dashboard-framework/helpers.ts`, `tests/dashboard-summaries/build-script.test.ts` (the log count), `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-views/existing.test.ts`
  - `tests/public-pages/dashboard-pages-hooks.json`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`
  - `cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js` (rewritten, 7 tests), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`
- `docs/features/epic-01-parliament-dashboards.md`: Anomaly detection is marked approved. US-0106 stays 🚧 In progress.

**Deleted**
- `src/browser/dashboards/anomaly-detection.ts`, the old module.
- `tests/anomaly-detection.test.ts`. It only tested the old module's "invents no data" behaviour. The new view's empty and failed-state test covers that (AC15.1.2).

**Left unchanged on purpose**
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`: the sample CSV still feeds the open-data page. The fixture's build timestamp changed, but that change is not part of this unit.
- The copy of the export under `cia-data/anomaly/`.

## Key decisions

- **The maintainer's four decisions from plan approval:**
  - The summary has no "55 members ... pairing agreement" clause.
  - "The pandemic quarters" is a fixed, dated label for the attendance-driven quarters from April 2020 to June 2021.
  - The usual attendance is the average of the quarters not driven by attendance (85.4 %).
  - The timeline comes from the quarterly export, runs to June 2026 and marks the 2.0 line.
- **What counts as unusual:** the export's own classification (`anomaly_type` other than `NO_ANOMALY`). This gives the board's 8 quarters since 2020 and 14 since 2002.
- **Display, accepted at review:**
  - The since-2002 largest distance shows as "11", the framework's score format.
  - English writes "16%" (the browser's number formatting).
  - The newest quarter's drill-down opens when it is picked, not by itself, as on Pre-election and Seasonal patterns.

## Figures against the board

All match:
- The 8 bars: 2.7, 3.5, 3.9, 3.8, 2.7, 2.4, 3.4 and 2.2.
- Attendance of 16 % against a usual 85 %.
- 218 votes against a usual 141.
- The largest distance, 3.9.
- Every drill item.

## Tests

- **TDD:** every Red step failed first (Steps 2, 5, 6, 9 and 10), as recorded in the build report.
- **Unit command** from `unit-test-instructions.md`: 16 files, all 687 tests passed.
- **Other checks:** tsc (browser and scripts), ESLint on the touched files, HTMLHint, `npm run check:interface-text` and `npm run build` all passed.
- **Cypress:** `cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js` passed 7 of 7 on the preview.

## Tests written or changed but not run here

- **The full suite:** not run, by the maintainer's instruction. Build and Test runs it, with the coverage floor.
- **The other edited Cypress specs** (`_helpers.js`, `all-dashboards.cy.js`, `dashboards.cy.js`): checked by reading only. They run in CI (`test-dashboard.yml`).

## Deviations

- **One extra deletion:** `tests/anomaly-detection.test.ts`, for the reason given under Files.
- **Hooks record:** this page's container hash was re-recorded in Step 11, once the new markup existed.
