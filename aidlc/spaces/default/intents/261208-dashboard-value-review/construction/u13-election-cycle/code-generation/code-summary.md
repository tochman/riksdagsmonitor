# Code Summary: U13 Election cycle (u13-election-cycle)

The Election cycle subscriber dashboard is rebuilt on the shared dashboard framework from its refined board. The maintainer approved it on the local subscriber preview on 2026-12-08 (plan Step 15). All 16 plan steps are done.

## Files

**Created**
- Builder and summaries:
  - `scripts/build-dashboard-summaries/modules/election-cycle.ts`: the build-time module that writes the two prepared files.
  - `src/browser/dashboard-views/summaries/election-cycle.ts`: the shared summary builders.
- Views:
  - `src/browser/dashboard-views/existing/election-cycle-parties.ts`: winning share per party, by half-year.
  - `src/browser/dashboard-views/existing/election-cycle-terms.ts`: each term, year 1 to year 4.
  - `src/browser/dashboard-views/pages/election-cycle.ts`: the page entry.
- Generated data:
  - `cia-data/summaries/election-cycle-years.csv` (25 rows).
  - `cia-data/summaries/election-cycle-party-halves.csv` (48 rows).
- Tests:
  - `tests/dashboard-summaries/election-cycle-module.test.ts`
  - `tests/dashboard-views/election-cycle.test.ts`
  - `tests/dashboard-views/election-cycle-more-charts.test.ts`
  - `tests/dashboard-views/election-cycle-page-entry.test.ts`
  - `tests/public-pages/election-cycle-page.test.ts`
- Fixtures under `tests/fixtures/analytics/`:
  - `election-cycle-years.csv`
  - `seasonal-quarterly-activity.csv`
  - `party-effectiveness-trends.csv`

**Modified**
- `src/browser/dashboard-views/existing/election-cycle.ts`: now the main view.
- `src/browser/main.ts`: the Election cycle entry only. It loads the framework page entry and keeps the container id.
- `dashboards/election-cycle.html`:
  - the title, meta, keywords and JSON-LD, rewritten
  - the description
  - the 2 view sections
  - the related list
  - the locked-view list
- The 14 locale files.
- `cia-data/summaries/data-dates.json`: two entries, dated 2026-06-30.
- `docs/features/epic-01-parliament-dashboards.md`: Election cycle marked approved under US-0106.
- Tests and specs, changed only where they referenced the old module or its charts:
  - `tests/dashboard-framework/helpers.ts`
  - `data-builder.test.ts`
  - `build-script.test.ts`
  - `existing.test.ts`
  - `cache-eviction.test.ts`
  - `dashboard-csv-integrity.test.js`
  - `dashboard-cia-data-absolute-paths.test.ts`
  - `dashboard-pages.test.js`
  - `dashboard-pages-hooks.json`, with the reason
  - the Election cycle Cypress spec, rewritten
  - `_helpers.js`
  - `all-dashboards.cy.js`

**Deleted**
- `src/browser/dashboards/election-cycle.ts`.

## Key implementation decisions

- The five open points were settled at plan approval, as the plan proposed:
  1. The fourth figure is the same year of the last term.
  2. Each half-year is the mean of its two quarters, for this term only.
  3. Last-term years with pandemic attendance get a note.
  4. The 1998–2002 term is drawn as a partial line.
  5. The yearly file's 2019 and 2020 votes are used.
- `election-cycle-years.csv` has a `months` column that marks part years ("2026 (January–June)").
- The related links use the site's hub names ("Before the election", "Unusual activity").
- The old `dashboards.election-cycle.*` locale keys and the old view fixture stay in place, unused, as on Committees.

## Tests

**Red runs, recorded before the code they test:**

| Step | Result |
|---|---|
| Step 2: builder module | The module did not resolve |
| Step 5: main view | 11 failed, 1 passed |
| Step 6: chart views | The terms view did not resolve |
| Step 9: page | 6 failed |
| Step 10: Cypress, against the old build | 7 of 7 failed |

**Green and final runs:**
- **Unit command:** the one in `unit-test-instructions.md` passes, 14 files with 691 of 691 tests.
- **Static checks:** `tsc` for the browser and the scripts exits 0. ESLint on the touched files exits 0. HTMLHint is clean. `npm run check:interface-text` passes.
- **Build and Cypress:** `npm run build` exits 0. The Election cycle Cypress spec passes 7 of 7.

## Tests not executed in this stage

- **Full Vitest and Cypress suites, and coverage:** not run, on the maintainer's instruction. Only targeted tests run during units. Build and Test runs the full suite and checks the coverage floor on it.

## Deviations from the plan

- **Not edited, because their references are only the page path:**
  - `cypress/e2e/dashboard-framework.cy.js`
  - `cypress/e2e/dashboards-no-scroll.cy.js`
  - `tests/public-pages/dashboard-gate-offer.test.ts`
- **Meta description, keywords and JSON-LD:** these exist only in the English HTML, so only the title is in all 14 languages.

## Differences from the board

The maintainer approved the page with these differences in place:
- The comparison label reads "Last term (2019–2022): 461", not "was 461".
- Attendance has one decimal (85.4 %).
- The terms view draws votes only. Its documents appear in its table.
- The year picker is not drawn on the board.
- Related links use the hub names.

## Open points

- **Copy approvals:** the new English and Swedish texts need entries in `i18n/copy-approvals.json` before a release-mode text check.
- **Stale comment:** in the shared `styles/foundation/dashboard.css` (`.dashboard-loader`), a comment still names the deleted module.
