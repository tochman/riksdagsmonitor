# Code Summary: U10 Committees (u10-committees)

The Committees subscriber dashboard is rebuilt on the shared dashboard framework from its refined board. The maintainer approved it on the local subscriber preview on 2026-12-08 (plan Step 15). All 16 plan steps are done.

## Files

**Created**
- `scripts/build-dashboard-summaries/modules/committees.ts`: build-time module that reads the committee documents and decisions exports and writes 4 prepared files.
- `src/browser/dashboard-views/summaries/committees.ts`: the summary builders the module uses.
- `src/browser/dashboard-views/existing/committees-yearly.ts`, `committees-quarters.ts`: the two kept "More charts" as framework views.
- `src/browser/dashboard-views/pages/committees.ts`: the page entry that mounts the main view and the two chart views.
- Generated: `cia-data/summaries/committees-{documents,decisions,quarters,latest}.csv`. The dates are in `cia-data/summaries/data-dates.json`.
- Tests:
  - `tests/dashboard-summaries/committees-module.test.ts`
  - `tests/dashboard-views/committees.test.ts`
  - `tests/dashboard-views/committees-more-charts.test.ts`
  - `tests/dashboard-views/committees-page-entry.test.ts`
  - `tests/public-pages/committees-page.test.ts`

**Modified**
- Committees files:
  - `src/browser/dashboard-views/existing/committees.ts`: the main view, with the shared helpers `totalPerCommittee` and `cellOf`.
  - `dashboards/committees.html`
  - `src/browser/main.ts`: the Committees entry only.
  - The 14 locale files: the new `dashboardViews.committees.*` keys.
  - `scripts/build-dashboard-summaries/sources.ts`
  - `styles/foundation/dashboard.css`: see Deviations.
  - `docs/features/epic-01-parliament-dashboards.md`: Committees approved under US-0106.
- Test and config references to the old module were removed:
  - Tests: `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-cia-data-absolute-paths.test.ts`, `tests/dashboard-pages.test.js`, `tests/dashboard-views/existing.test.ts`, `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/public-pages/dashboard-pages-direction-a.test.ts`, `tests/public-pages/dashboard-gate-offer.test.ts`, `tests/public-pages/dashboard-pages-hooks.json` (Committees entry only).
  - Cypress: `cypress/e2e/dashboards-per-chart/committees.cy.js` (rewritten), `_helpers.js`, `cypress/e2e/all-dashboards.cy.js`.
  - Scripts and config: `scripts/strip-in-method-comments.ts`, `vitest.config.js`, `knip.json`, `tsconfig.scripts.json`, `tsconfig.npm-scripts.json`, `tsconfig.typedoc.json`, `typedoc.json`.

**Deleted**
- `src/browser/dashboards/committees-dashboard.ts`
- `scripts/committees-dashboard.ts`
- `scripts/committees-dashboard/`: `charts.ts`, `data.ts`, `init.ts`, `table.ts`, `types.ts`.
- `tests/committees-dashboard.test.js`: it tested only the dropped charts' markup.

## Key implementation decisions

The maintainer's decisions are recorded in the stage diary.
- **What counts as "decided":** only points the export records as acclamation or vote. That gives 225 reports in 2025, with 28.4 % decided by vote.
- **Yearly view:** it says "documents", because the series counts documents.
- **Joint committees:** they are left out of every file, and the chart note says so.
- **Kept as the framework builds them**, instead of the board's version:
  - The comparison label reads "2021: 617".
  - There is one data date.
  - There is one link to every committee report.
- **Page text:** the description and the locked view use the page's own `lede`. The locked view uses the page's own "what you get" lines.
- **More dashboards:** Committee workload, Ministers and Close votes, as on the board.
- **Page layout:** the main view is the page's only `[data-rm-dashboard]`. The two chart views are `[data-rm-dashboard-view]` sections inside the existing `#committee-dashboard` container, so the access gate needs no change.

## Tests

The Red runs were recorded before the code they test:
- **Step 9 Red:** `npx vitest run tests/public-pages/committees-page.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-offer.test.ts` gave 7 failed and 119 passed. All 6 page tests failed, plus the Committees hooks test.
- **Step 10 Red:** the Committees Cypress spec against the old build failed 7 of 7 (it could not find `[data-rm-dashboard-view="committees-yearly"]`).

The Green and final runs:
- **Unit command:** the one in `unit-test-instructions.md` (11 files) passed 469 of 469.
- **Neighbouring tests:** bundle, lazy loader, access policy, gate, page sets, i18n and dashboard styles all passed.
- **Static checks:** `tsc` for the browser and scripts is clean. ESLint on the touched files is clean. HTMLHint on `dashboards/committees.html` is clean. `npm run check:interface-text` passes.
- **Coverage of the new files, scoped run:**

  | Statements | Branches | Functions | Lines |
  |---|---|---|---|
  | 97.3 % | 87.1 % | 98.4 % | 99.2 % |

- **Build and Cypress:** `npm run build` exits 0. The Committees Cypress spec passes 7 of 7. It covers:
  - the chart, table and comparison
  - the drill-down by keyboard, with Escape
  - both "More charts"
  - axe in light and dark
  - 360 px

## Tests not executed in this stage

- **The full Vitest suite and the full Cypress suite:** not run, on the maintainer's instruction. Only targeted tests run during units, and the full run happens once before merge. Build and Test checks the coverage floor on the full suite.

## Deviations from the plan

- **Shared CSS.** At 360 px the key figures' citation line, which ends in an unbreakable page address, widened the page to 377 px. `.rm-dashboard-citation-text` in `styles/foundation/dashboard.css` got `min-inline-size: 0; overflow-wrap: anywhere;`. This affects every dashboard's citation line. The plan said no shared files would change. The maintainer approved the dashboard with this fix in place.
- **Files outside the plan's list:** removing the old module also touched `tests/dashboard-pages.test.js`, `cypress/e2e/all-dashboards.cy.js`, `_helpers.js`, the tsconfig and typedoc files, `knip.json` and `vitest.config.js`, and deleted `tests/committees-dashboard.test.js`.
- **Test-after for the page entry.** `pages/committees.ts` was written in Green before its unit test, which came at Step 13.
- **Old locale keys kept.** The 27 old `dashboards.committees.*` keys were not removed, because `check:interface-text` has no unused-key check, so the plan's condition was never met.

## Open points for the maintainer

- **Page title and meta.** The `<title>`, meta description, keywords and JSON-LD still describe the removed charts ("Committee Performance & Network Analytics", productivity heatmap, decision effectiveness). This was not in the plan.
- **`?period=`:** the main view and the quarters view share it, so picking a year in one moves the other on reload.
- **Figures against the board:**

  | Figure | Board | Real data |
  |---|---|---|
  | Reports decided in 2025 | 338 | 225 |
  | Share decided by vote | 16 % | 28.4 % |
  | Chamber backed the committee | nearly every decision | every decision (1,076 of 1,076) |
  | Committees that rose | Foreign Affairs, Defence | Constitution, Foreign Affairs, Defence |
  | SoU drill-down | includes SoU8, all by acclamation | SoU37, SoU19, SoU1, SoU11, SoU10; three by vote |

  These match the board: SoU 557 against 617, and the largest fall, Social Insurance at −38 %.
