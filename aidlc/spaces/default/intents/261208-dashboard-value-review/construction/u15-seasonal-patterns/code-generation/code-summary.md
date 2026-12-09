# Code summary: U15 Seasonal patterns (u15-seasonal-patterns)

The Seasonal patterns subscriber dashboard is rebuilt on the shared dashboard framework from its refined board. The maintainer approved it on the local subscriber preview on 2026-12-09 (plan Step 14). All 15 plan steps are done.

## Files

**Created**
- `scripts/build-dashboard-summaries/modules/seasonal-patterns.ts`: the builder module. It writes `seasonal-quarters.csv` from the quarterly activity export after checking its columns.
- `src/browser/dashboard-views/summaries/seasonal-patterns.ts`: the prepared file's shape, its parser and its sources.
- `src/browser/dashboard-views/pages/seasonal-patterns.ts`: the page entry. It mounts the main view.
- Tests: `tests/dashboard-summaries/seasonal-patterns-module.test.ts` (6), `tests/dashboard-views/seasonal-patterns.test.ts` (12), `tests/dashboard-views/seasonal-patterns-page-entry.test.ts` (1), `tests/public-pages/seasonal-patterns-page.test.ts` (5).

**Generated**
- `cia-data/summaries/seasonal-quarters.csv`: 87 rows, 1,610 bytes.
- `cia-data/summaries/data-dates.json`: a new entry dated 2026-06-30.

**Modified**
- `src/browser/dashboard-views/existing/seasonal-patterns.ts`: rewritten as the main view.
- `src/browser/main.ts`: the Seasonal patterns entry loads the page entry.
- `dashboards/seasonal-patterns.html`:
  - The title, meta, OG/Twitter tags, JSON-LD and description are new.
  - The framework section carries `id="seasonal-patterns-dashboard"`.
  - The "More charts" section, its filters and its charts are removed.
  - The locked-view list and "More dashboards" are updated.
- All 14 locale files: a new `dashboardViews.seasonalPatterns` block, and the page title rewritten. English and Swedish are written properly; the other 12 are drafted and marked for review.
- Tests and specs that named the old module or its charts, in those references only:
  - `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-views/existing.test.ts`, `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/public-pages/dashboard-pages-hooks.json`
  - `cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js` (rewritten, 6 tests), `cypress/e2e/dashboards-per-chart/_helpers.js`, `cypress/e2e/all-dashboards.cy.js`, `cypress/e2e/dashboards.cy.js`
- `docs/features/epic-01-parliament-dashboards.md`: Seasonal patterns is marked approved. US-0106 stays 🚧 In progress.

**Deleted**
- `src/browser/dashboards/seasonal-patterns.ts`, the old module.

**Left unchanged on purpose**
- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json`: the sample CSV is still served and listed on the open-data page. The fixture's build timestamp changed, but that change is not part of this unit.

## Key decisions

- **The maintainer's four decisions from plan approval:**
  - There is no "More charts" section, because no week-level data exists.
  - The summary says "most of the year's documents".
  - The July–September average is over the years that have a row.
  - The narrow column is labelled "Average 2002–2025".
- **How the view picks its figures:** the newest full year is the newest year with an October–December row; 2026, which holds January–June only, is left out. The quarters in the key figures are picked from the numbers.
- **Busiest quarter shown open:** the framework cannot open a drill-down by itself without moving focus. April–June carries its figures and opens when it is picked, as on Pre-election.
- **Container id:** with no "More charts" section, the gate's container id sits on the framework section itself.

## Figures against the board

All match. 2025 votes per quarter are 147, 254, 2 and 49, against averages of 149, 208, 5 and 85. Documents are 246, 196, 724 and 3,451, against averages of 374, 253, 849 and 2,967.

## Tests

- **TDD:** each Red step failed first, as recorded in the build report (Steps 2, 5, 8 and 9).
- **Unit command** from `unit-test-instructions.md`: 14 files, all 681 tests passed.
- **Other checks:** tsc (browser and scripts), ESLint on the touched files, HTMLHint, `npm run check:interface-text` and `npm run build` all passed.
- **Cypress:** `cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js` passed 6 of 6 on the preview.

## Tests written or changed but not run here

- **The full suite:** not run, by the maintainer's instruction. Build and Test runs it, with the coverage floor.
- **The other edited Cypress specs** (`_helpers.js`, `all-dashboards.cy.js`, `dashboards.cy.js`): checked by reading only. They run in CI (`test-dashboard.yml`).

## Deviations

None from the approved plan, apart from the drill-down note above, which was also U14's reading.
