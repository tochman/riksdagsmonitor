# Code Summary: U14 Pre-election (u14-pre-election)

The Pre-election subscriber dashboard is rebuilt on the shared dashboard framework from its refined board. The maintainer approved it on the local subscriber preview on 2026-12-09 (plan Step 15). All 16 plan steps are done.

## Files

**Created**
- Builder and summaries: `scripts/build-dashboard-summaries/modules/pre-election.ts`, `src/browser/dashboard-views/summaries/pre-election.ts`.
- Views: `src/browser/dashboard-views/existing/pre-election-quarters.ts` (each quarter of every election year) and the page entry `src/browser/dashboard-views/pages/pre-election.ts`.
- Generated data: `cia-data/summaries/pre-election-autumns.csv` (24 rows) and `cia-data/summaries/pre-election-quarters.csv` (18 rows).
- Tests: `tests/dashboard-summaries/pre-election-module.test.ts`, `tests/dashboard-views/pre-election.test.ts`, `tests/dashboard-views/pre-election-more-charts.test.ts`, `tests/dashboard-views/pre-election-page-entry.test.ts`, `tests/public-pages/pre-election-page.test.ts`, and the fixture `tests/fixtures/analytics/q4-election-year-comparison.csv`.

**Modified**
- `src/browser/dashboard-views/existing/pre-election.ts`: rewritten as the main view (each election autumn against a usual autumn, Votes/Documents switch, drill-down).
- `src/browser/dashboard-framework/types.ts` and `render.ts`: one optional `periodLabel` field so a view can name its picker ("Measure"); every other view still shows "Period" (approved at plan approval, open point 1).
- `src/browser/main.ts`: the Pre-election entry only; the container id `pre-election-dashboard` is kept.
- `dashboards/pre-election.html`: title, meta, keywords, OG/Twitter and JSON-LD; description; framework and view sections; related list; locked-view list. Status cards, canvases and the warning matrix removed.
- The 14 locale files; `cia-data/summaries/data-dates.json` (autumns dated 2025-12-31, quarters 2026-06-30).
- `docs/features/epic-01-parliament-dashboards.md`: Pre-election marked approved under US-0106.
- Tests and specs changed only where they referenced the old module, its data or its charts: `tests/dashboard-framework/helpers.ts`, `render.test.ts`, `build-script.test.ts`, `data-builder.test.ts`, `existing.test.ts`, `dashboard-csv-integrity.test.js`, `dashboard-cia-data-absolute-paths.test.ts`, `dashboard-pages.test.js`, `dashboard-pages-hooks.json` (with the reason), the Pre-election Cypress spec (rewritten), `_helpers.js`, `all-dashboards.cy.js`, `dashboards.cy.js`.

**Deleted**
- `src/browser/dashboards/pre-election.ts`.

## Key implementation decisions

- The four open points were settled at plan approval as proposed: the picker named "Measure" through the optional shared field; "How unusual" shows the data's own labels with a note; the quarters view leaves July–September as a gap, shows 2002 as one point and includes 2026 January–June, drawing votes with documents in its table; "usual autumn" is the mean of non-election autumns 2003–2025 (93 votes, 2,964 documents).
- The key figures stay on the newest election autumn's votes when Documents is picked.
- "Not in the data yet" for 2026 is computed from the newest election year in the quarters file.
- The old `dashboards.pre-election.*` locale keys stay in place unused (only `page_title` is still used), as on Election cycle.

## Tests

**Red runs, recorded before the code they test:** builder module (did not resolve), main view (12 of 13 failed), quarters view (did not resolve), framework picker label (wrong key), page (6 of 6 failed, entry did not resolve), Cypress against the old build (7 of 7 failed).

**Green and final runs:**
- The unit command in `unit-test-instructions.md`: 31 files, 803 of 803 tests.
- `tsc` for browser and scripts: clean. ESLint on the touched files: clean. HTMLHint: clean. `npm run check:interface-text`: passed.
- `npm run build`: exit 0. The Pre-election Cypress spec: 7 of 7.

## Tests not executed in this stage

- **Full Vitest and Cypress suites, and coverage:** not run, on the maintainer's instruction (targeted tests only during units). Build and Test runs the full suite and checks the coverage floor.
- **`cypress/e2e/dashboards.cy.js`, `all-dashboards.cy.js`, `_helpers.js`:** edited, checked by reading only; they run in Build and Test.

## Deviations from the plan

- `src/browser/cia/csv-contracts.ts` and `cypress/fixtures/csv-contracts.json` are unchanged: their Pre-election entries also serve the open-data page and `csv-contracts.cy.js`, not only the deleted module.

## Differences from the board

The maintainer approved the page with these in place:
- The heading uses the site's hub name ("Before the election" / "Inför valet").
- The usual-autumn words read "Usual autumn: 93", not "usual 93" (framework wording).
- The newest autumn's drill-down does not open by itself (the framework has no such option).
- Attendance has one decimal (85.2 %).
- Each key figure carries the framework's "No earlier period to compare with" line.

## Open points

- The new English and Swedish texts need entries in `i18n/copy-approvals.json` before a release-mode text check.
- The unused `tests/fixtures/dashboard-views/pre-election.csv` fixture and old locale keys can be removed in a later clean-up.
