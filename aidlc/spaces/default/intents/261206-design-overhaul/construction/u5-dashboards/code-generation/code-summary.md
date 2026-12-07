# Code Summary: U5 u5-dashboards

U5 brings the dashboard hub, the 13 dashboard pages and the politician dashboard page into Direction A. It also puts U6's subscriber gate onto the 10 subscriber pages. The hub is one ruled table with an access column. Each page opens with a back link, the dashboard's name as its only `h1` and a one-line summary. On the subscriber pages the charts wait for the gate. The unit covers US1.8 AC1.8.1 and AC1.8.2, ADR-002, ADR-006, FR5.1 and the U6 review finding (a fresh check after sign-in). All 18 plan steps are done.

## Files

**Modified (pages):**
- `dashboard/index.html` (the hub):
  - The h1 is "Dashboards", followed by the intro (`dashboardHub.title`, `dashboardHub.intro`).
  - The 14 dashboards sit in one ruled `.rm-table` (`data-testid="dashboard-hub-table"`, inside `#rm-specialised-dashboards`) with a caption and the columns Dashboard, What it shows and Access.
  - Every cell has `data-label`, so rows stack with labels below 600 px.
  - The access cell (`td[data-rm-access]`) shows Free or Subscribers. Subscriber rows add a lock svg, `aria-hidden`. Tiers come from U6's `DashboardAccessPolicy`.
  - The banner, the hero line, the tiles and the stat strip are removed.
  - The framework section and "More charts" (`#dashboard-content`) are kept. The framework finding is now its `h2`.
- `dashboards/*.html` (13 pages):
  - Each page is in this order: back link (`dashboard-back-link`, "All dashboards"), `h1.rm-dashboard-name` (`dashboardHub.names.*`) and the summary (`dashboardHub.shows.*`).
  - Then come the framework section, whose finding is `h2[data-rm-part="heading"]`, and the "More dashboards" list (`ul.rm-card-grid.rm-dashboard-related-list`, with a `data-testid` on each link).
  - The 9 subscriber pages carry the gate section with its six `[data-rm-gate-*]` parts. The name h1 is `[data-rm-gate-heading]`. The framework section and the chart container are inside `[data-rm-gate-dashboard]`. The section also holds a "What you get" part (`[data-rm-gate-offer]`) and the free links (`[data-rm-gate-free]`).
  - The 4 free pages are not gated. They keep `nav.rm-dashboard-related` and its "All dashboards" link (`dashboard-related-link-all`).
  - Removed: the banner, `.hero-header-text`, `.election-countdown` and `.hero-stats`. Every chart hook recorded in `tests/public-pages/dashboard-pages-hooks.json` is kept, and the container hashes match.
- `politician-dashboard.html`: the WIP banner stays first in `<main>`. Then come a back link to the hub, the gate (the page is a subscriber dashboard) and a related list of 5 dashboards: attendance, parties, committees, ministers and risk.

**Modified (browser code):**
- `src/browser/main.ts`:
  - New export `startDashboards(options)` (`root`, `dashboards`, `lazyLoad`, `lazyOptions`, `fetchFn`, `language`, `location`).
  - Containers inside `[data-rm-gate-dashboard]` go to the lazy loader only from the gate's `mount`, through one `handOver` helper. Every other registry entry goes at once, as before.
  - `initAll` calls it with today's root margin.
  - `initStats` and its import are removed, because no page carries `data-stat-id` any more. `src/browser/dashboards/stats-loader.ts` stays.
- `src/browser/members/access.ts`: a `fresh?: boolean` option on `readAccess`. It skips the cache read, asks the server and still caches the answer.
- `src/browser/dashboards/gate.ts`: reads `rm-gate=signed-in` once. It then asks with `fresh: true` and removes the parameter with `history.replaceState`, keeping the other parameters and the hash. The same flag decides whether focus moves to the heading.
- `src/browser/dashboard-framework/render.ts` (approved 2026-12-07, option A): `adoptHeading` also reuses a static `:scope > h2[data-rm-part="heading"]`. The page name can be the only `h1`, and the static-heading fix from Step 17b (LCP) is kept.

**Modified (CSS):**
- `dashboard/styles.css`: rewritten to layout rules only, for the classes that "More charts" still uses. Tokens, logical properties, no gradient, no shadow, square corners. The round spinner is now a plain status line, and the unused `charts-grid`, `skeleton-dashboard`, `chart-tooltip` and `loading-state` rules are dropped.
- `styles/foundation/dashboard.css`:
  - New rules: the back link, `.rm-dashboard-name` / `.rm-hub-title`, the summary and intro, `.rm-gate`, and `.rm-gate-offer`, which is hidden once `data-rm-gate-state="subscribed"`.
  - Also new: the related list and the `.rm-hub-*` table rules, with the access cell's lock and word set in a row.
  - Removed: `.rm-dashboard-tiles` and `.hero-header-text .hero-title`.
  - The header comment is updated.
- `styles/foundation/layout.css`: `.rm-dashboard-tiles` is removed from the card-grid lists.

**Modified (texts):** `src/browser/i18n/locales/*.json` (14 files), with new `dashboardHub.*` keys only, 36 leaves: `title`, `intro`, `caption`, `columns.*`, `free`, `subscribers`, `names.*` and `shows.*`. The name keys are camelCase (for example `names.electionCycle`). The 13 languages other than English are AI-drafted. The old `dashboards.*` keys from the retired banner and hero are left in place, unused.

**Retired (Step 17):** the dashboard pages are now kept by hand.
- Deleted: `scripts/build-dashboard-pages.py` and `scripts/build-dashboard-pages.snapshot/` (`index.html`, `index_sv.html`). They were removed with a plain `rm` and are not staged.
- Comments updated in `vite.config.js`, `tests/dashboard-pages.test.js` and `scripts/patch-dashboard-bootstrap.py`.
- The snapshot entry is removed from the skip lists in `scripts/fix-hreflang.ts` and `tests/hreflang-validation.test.ts`.
- The HTML contract tests from Steps 3 and 5 are now what keeps the 14 pages in step.

**Tests:**
- New:
  - `tests/public-pages/dashboard-pages-hooks.json`, the Step 1 baseline: the `data-i18n` keys, ids and container hash per page. `csvLinks` is empty on every page, because the CSV links are drawn by the browser code and none is in the HTML.
  - `tests/public-pages/dashboard-hub-direction-a.test.ts` (7)
  - `tests/public-pages/dashboard-pages-direction-a.test.ts` (95)
  - `tests/public-pages/dashboard-gate-wiring.test.ts` (6)
  - `tests/public-pages/dashboard-styles.test.ts` (6)
  - `cypress/e2e/dashboards-direction-a.cy.js` (6 checks x 2 widths x 2 themes = 24)
- Changed:
  - `tests/dashboard-framework/render.test.ts` (+2)
  - `tests/public-pages/members-access.test.ts` (+2)
  - `tests/public-pages/dashboard-gate.test.ts` (+2)
  - `tests/public-pages/fixtures.ts` (`memoryStorage()` moved here)
  - `tests/dashboard-pages.test.js` (h1 checks, see Deviations 1)
  - `tests/vite-config-page-sets.test.ts` (the slug test renamed, plus 1 new)
  - `tests/hreflang-validation.test.ts` (skip list)
  - `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-hub-loading.test.ts` and `tests/public-pages/no-board-pages.test.ts` (Deviations 2)
  - the six existing dashboard Cypress specs, and `cypress/support/commands.js` (Deviations 3)

## Key decisions

- **The page name is the only `h1`; the framework finding is an `h2`** (option A, decided by the person on 2026-12-07). `adoptHeading` reuses the static `h2`, so no second `h1` appears at runtime.
- **Gated charts load only after "subscribed".** The gate's `mount` hands the container to the lazy loader. Signed out, no chart module and no CSV is requested. Free pages and the hub never ask for access.
- **A fresh check only on the return from sign-in.** The parameter is removed after it is read, so a reload uses the 5-minute cache again. A cancellation in another tab can still be stale for up to 5 minutes (ADR-002).
- **Related links use per-link `dashboardHub.names.*` keys.** The free pages keep `nav.rm-dashboard-related` (decided 2026-12-07).
- **"What you get" reuses the hub's "What it shows" sentence** for each dashboard. No separate three-item list is written in 14 languages.

## Test results

| Step | Run | Result |
|---|---|---|
| 2 baseline | 9 existing files | 345 passed, 1 failed: `dashboard-bundle-integrity` "dist/cia-data/ directory exists", which was there before U5 (Deviations 4) |
| 3 Red | dashboard-hub-direction-a | 6 failed, 1 passed (the hook guard) |
| 4 Red / Green | render.test.ts | 2 failed, 20 passed; then render + mount 26 passed, hub 7/7 |
| 5 Red | dashboard-pages-direction-a | 62 failed, 33 passed (guards) |
| 6 Green | + dashboard-pages, hub | 343 passed; unit-scoped 469 passed, 1 failed (baseline) |
| 7 Red | dashboard-gate-wiring | 6 failed (`startDashboards is not a function`) |
| 8 Green | wiring + sw-update-toast-labels + lazy-loader | 43 passed; tsc clean |
| 9 Red | members-access + dashboard-gate | 3 failed, 18 passed |
| 10 Green | gate, access, gate page, wiring | 32 passed |
| 11 Red | dashboard-styles | 5 failed, 1 passed (the byte budget guard) |
| 12 Green | styles + 10 related stylesheet test files | 6/6; 66 passed |
| 13 Refactor | unit-scoped (14 files) | 485 passed, 1 failed (baseline); tsc and eslint clean |
| 14 | dashboards-direction-a.cy.js | no honest Red (Deviations 5) |
| 15 Green | dashboards-direction-a.cy.js | 24 passed |
| 16 | dashboards / dashboard-page / dashboards-no-scroll / politician-dashboard, one at a time | 31/31, 78/78, 27/27, 34/34 |
| 16 | dashboard-framework / all-dashboards with the preview's CSVs (HTML fallback) | 29 of 46 failed / 3 failed, all with no data, the hub and free views too (Deviations 4) |
| 16 | same, with the repository's CSVs served by a scratch support file | dashboard-framework 46/46; all-dashboards 168/168 |
| 16 | per-chart specs, one at a time, CSVs served | anomaly-detection 19/19, cia-hub 25/25, coalitions 14/14, committees 14/14, election-cycle 17/17, parties 13/13, pre-election 18/18, seasonal-patterns 17/17, ministers 14/14 and risk 17/17 (each timed out once on the first page load, then passed), csv-contracts 1 passed, 1 failed (`cy.request` reads `dist/cia-data`: baseline) |
| 17 Red | vite-config-page-sets | 1 failed, 7 passed (`scripts/build-dashboard-pages.py: expected true to be false`) |
| 17 Green | page-sets + hreflang + dashboard-pages | 266 passed |
| 17 | check-interface-text; tsc (browser); vite build; dashboard-bundle-integrity | passed; clean; built (dashboards 13/13); 34 passed, 1 failed (baseline) |
| 18 | U5 unit files (13) after the build; tsc; eslint | 692 passed; clean; clean |

**Not run:**
- the full Vitest suite, coverage and the full Cypress suite, as the brief says
- `npm run build`, which runs the 15-minute prebuild chain and rewrites tracked files

The 80/80/70/70 coverage floor and a full run are left to Build and Test.

## Deviations

1. **`render.ts` and its test changed** (approved 2026-12-07). `tests/dashboard-pages.test.js` was updated on purpose: the page name is the only h1, the finding and the free-view lead are under an h2, and the hub's lock svgs are not counted as charts.
2. **Three existing tests outside the plan's list pinned markup that the approved steps change:**
   - `tests/dashboard-csv-integrity.test.js`: the hub's icons are now its lock svgs, `aria-hidden`, at least 10.
   - `tests/dashboard-hub-loading.test.ts`: now checks "no banner image in the first view".
   - `tests/public-pages/no-board-pages.test.ts`: U8's freeze of the politician page's `<main>` hash is dropped, with a comment. Its hook, id, i18n key and script checks stay, and U5's container hash guards the chart markup.
3. **The subscriber stub is in the shared `cypress/support/commands.js`.** `cy.stubSubscriber()` is new, and `cy.visitDashboard` calls it, so the 11 per-chart specs needed no edit. The six named specs call it where they open a subscriber page, and their h1 checks now expect the name as h1 and the finding as h2. No chart check changed and none was deleted.
4. **The `dist/cia-data` failure was already there, and it is not fixed** (decided 2026-12-07). The `dist/` here comes from a bare `vite build`, without the `postbuild` copy. So `vite preview` answers `/cia-data/*.csv` with the HTML fallback, and every spec that needs real data fails on it. With the repository's CSVs served through `cy.intercept`, the same specs pass. A run after a full build (`npm run build`) should confirm this without the scratch support file.
5. **Step 14 had no honest Red.** Steps 4 to 12 had already changed the pages before the spec was written. The new spec serves the 12 CSVs its four pages read from `cia-data/`, and an `after` hook names any CSV request that was not served.
6. **The Step 17 normalisers were not run.** They write across the whole repository, and changes outside the dashboard pages could not be undone without restoring files. A read-only, in-memory run of their passes over the 15 dashboard pages found nothing they would change.
7. **The deletions are not staged.** `scripts/build-dashboard-pages.py` and its snapshot were removed with `rm`. The conductor stages them when committing.
8. **The hub's old `#rm-specialised-dashboards` id stays on the table's container,** because `all-dashboards.cy.js` and the hub tests find the links by it.
