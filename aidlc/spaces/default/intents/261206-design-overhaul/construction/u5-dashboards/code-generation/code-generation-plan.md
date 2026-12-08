# Code Generation Plan: U5 u5-dashboards

U5 brings the dashboard hub and every dashboard page into Direction A, and puts U6's subscriber gate onto the 10 subscriber dashboards:
- the hub (`dashboard/index.html`) as a ruled table of the 14 dashboards with columns Dashboard, What it shows and Access, as drawn in `A-Dashboards-Hub`
- the 13 pages in `dashboards/` and the dashboard section of `politician-dashboard.html` in one layout: back link, name, summary, the dashboard, related dashboards on the card grid, with no banner and square chart panels
- the 10 subscriber pages (9 in `dashboards/` plus the politician page) carrying the gate markup from U6, so only the dashboard area waits on the gate (ADR-006), and `main.ts` mounting a subscriber dashboard only after the gate says "subscribed"
- one fix found in U6's review: coming back from sign-in skips the 5-minute saved answer, so a visitor who has just signed in is not shown "For subscribers" again

Dashboard behaviour, charts, filters, CSV downloads and data stay as they are. It implements US1.8 (AC1.8.1, AC1.8.2), FR3.3, and the page side of ADR-002 and ADR-006.

## Summary

- Builds: the Direction A hub table with an access column, the 14 dashboard pages in one layout without the banner, and the gate wired into the 10 subscriber dashboards
- Touches: `dashboard/index.html`, the 13 `dashboards/*.html` pages, the dashboard section of `politician-dashboard.html`, `src/browser/main.ts` (gate wiring), `src/browser/members/access.ts` and `src/browser/dashboards/gate.ts` (fresh check after sign-in), `styles/foundation/dashboard.css`, the dashboard rules in `styles/foundation/layout.css`, the legacy `dashboard/styles.css`, `dashboardHub.*` texts in the 14 locale files
- Tests: about 32 new Vitest tests in 5 files under `tests/public-pages/`, a Cypress spec over the hub, a free, a subscriber and the politician dashboard at 360 and 1600 px in both themes, and the existing dashboard specs updated to sign in as a subscriber on purpose
- **Retires the old page generator** (changed at the person's request, 2026-12-07, "just do the updates that are needed"): `scripts/build-dashboard-pages.py` is not run by the build, and its output no longer matches the hand-kept pages (they carry the U1/U2 classes and frame the script does not know), so running it would undo U1 and U2 on these pages. Step 17 deletes the script and its `scripts/build-dashboard-pages.snapshot/` folder and points the comments and messages that name it at the hand-kept pages. The unit's note "add Python tests" is met by HTML contract tests on the pages themselves (Steps 3 and 5), which now guard the pages the script used to generate.

## Sources

- `inception/units-generation/unit-of-work.md` (U5), `inception/domain-design/components.md` (PageRenderers, DashboardGate, DashboardAccessPolicy), `inception/domain-design/decisions.md` (ADR-002, ADR-006), `inception/user-stories/stories.md` (US1.8), `inception/requirements-analysis/requirements.md` (FR3.3, FR5, FR5.1, NFR2, NFR3, NFR6)
- `inception/refined-mockups/canvas/A-Dashboards-Hub.dc.html`, `A-Dashboard-Gated.dc.html`, `A-Tables-Phone.dc.html`; `interaction-spec.md` (stacked rows on the hub, gate states and return path, the hub's access marker: a decorative lock before "Subscribers", "Free" as the word only, and a caption explaining the marker), `design-system-mapping.md` (square panels and tables, 4 px ink top rule, 1200 px container), `mockups.md` (4 free and 10 subscriber dashboards; the gated view is name, summary, notice, Subscribe and Sign in, what you get, free links), `accessibility-checklist.md`
- U1, U2 and U6 `code-summary.md`: `.rm-table` with stacked rows below 600 px (`td[data-label]`), `.rm-card-grid`, `.hero-banner { display: none }`, the frame on every dashboard page; U6's `initDashboardGate(root, { access?, fetchFn?, mount, language?, location? })`, the six required `[data-rm-gate-*]` parts, `DASHBOARD_ACCESS` (14 frozen entries with `slug`, `tier`, `containerId`), `readAccess` with the `rm.access.v1` 5-minute cache, and the sign-in return `?rm-gate=signed-in`.
- U6 review finding (advisory, recorded): a cached `signed-out` answer survives sign-in for up to 5 minutes.
- Checked in the repo on 2026-12-07:
  - `dashboards/` holds 13 hand-kept pages, one per slug, all loading `/src/browser/main.ts` with `<main id="main-content" class="rm-page rm-page--dashboard">`, `nav.dashboard-page-back`, then the dashboard, then `aside.dashboard-related` with `.dashboard-tile-grid`. None has inline `<style>`.
  - The 9 chart dashboards (election-cycle, parties, committees, coalitions, seasonal-patterns, pre-election, anomaly-detection, ministers, risk) have `section#<slug>-framework.rm-dashboard[data-rm-dashboard]` with the h1, then `section#<container>.dashboard-container` with the canvases, and a hero banner. Containers: `#election-cycle-dashboard`, `#party-dashboard`, `#committee-dashboard`, `#coalition-dashboard`, `#seasonal-patterns-dashboard`, `#pre-election-dashboard`, `#anomaly-detection-dashboard`, `#ministry-dashboard`, `#risk-dashboard`.
  - The 4 free views (attendance, close-votes, government-alignment, committee-workload) are one `section#<slug>-dashboard.rm-dashboard[data-rm-dashboard]` with h1 and `p.rm-dashboard-lead`, no banner.
  - `politician-dashboard.html` (root) has `section#politician-framework[data-rm-dashboard="politician"]` and `div.dashboard-container#politician-dashboard`; U8 changed only its banner and head styles.
  - `src/browser/main.ts` `LAZY_DASHBOARDS` (about lines 61–157) maps each container id to a dynamic import, handed to `initLazyDashboards` (IntersectionObserver). U6's gate is not imported anywhere yet.
  - The hub `dashboard/index.html` is hand-kept: hero banner, `<main class="cia-dashboard rm-page rm-page--dashboard" id="main-dashboard">`, `section#hub-framework[data-rm-dashboard="hub"]`, `section#rm-specialised-dashboards` with 9 `a.dashboard-tile--hub[data-rm-dashboard-slug]` cards and `ul.rm-dashboard-tiles` with the 4 views, then `div#dashboard-content` with the "More charts" sections, loaded by `/src/browser/cia-entry.ts`. It also loads the legacy `dashboard/styles.css` (856 lines). It is not a table, has no access column and does not link the politician page.
  - `scripts/build-dashboard-pages.py` (990 lines) is run by hand only, not in `prebuild`; no Python tests exist.
  - Styles: `styles/foundation/dashboard.css` (`.rm-dashboard`, `.rm-dashboard-tiles`, `.chart-card`, `.hero-title`, `.rm-more-charts`), dashboard grids in `styles/foundation/layout.css` (about lines 84–136), `styles/components/dashboard.css` (panels, heat map, gauge), `.rm-gate*` in `styles/foundation/pages.css`.
  - Existing tests: `tests/dashboard-pages.test.js`, `tests/vite-config-page-sets.test.ts`, `tests/public-pages/dashboard-access-policy.test.ts`, `dashboard-gate.test.ts`, `dashboard-gate-page.test.ts`, `members-access.test.ts`, `tests/lazy-loader.test.js`, `tests/dashboard-bundle-integrity.test.ts`, `tests/design-foundation/frame-page-set.test.ts`; Cypress `all-dashboards.cy.js`, `dashboards.cy.js`, `dashboard-page.cy.js`, `dashboard-framework.cy.js`, `dashboards-no-scroll.cy.js`, `politician-dashboard.cy.js`, `dashboards-per-chart/*.cy.js`. None tests the gate on a real page.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "ui-redesign",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:5d34ddb73b62299c8c52ab0a067d12a9e806204c5986e1184b3b7b18ae9b5b3b",
  "contract_sha256": "sha256:f31f6343e5c0639cfb8301f1398c71abc9ae4a094f6f1a171b970088bb0cba77"
}
```

Layers that do not apply to U5: data model and API (the server and `GET /api/subscription-status` are unchanged). U5's testable layers are data access (the fresh check after sign-in in front of `readAccess`), business logic (the hub and page markup, the gate wiring in `main.ts`, the styles) and frontend behaviour (rendered pages).

## Steps

- [x] **Step 1. Structure and baseline.** Record in `tests/public-pages/dashboard-pages-hooks.json`, per page (the hub, the 13 `dashboards/` pages and `politician-dashboard.html`): the `data-rm-dashboard` slug, the container id, every canvas id, every CSV download link, every `data-i18n` key and the script tags; and for the hub, `#hub-framework`, `#dashboard-content` with its section ids and the `cia-entry.ts` script. Record a hash of each dashboard section's inner markup that the charts use (the container and its children). No product code changes.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/dashboard-pages.test.js tests/vite-config-page-sets.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/public-pages/dashboard-gate.test.ts tests/public-pages/dashboard-gate-page.test.ts tests/public-pages/members-access.test.ts tests/lazy-loader.test.js tests/dashboard-bundle-integrity.test.ts tests/design-foundation/frame-page-set.test.ts` runs green today, and record the unit-scoped command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: the hub (AC1.8.1).** New `tests/public-pages/dashboard-hub-direction-a.test.ts`, 7 tests on `dashboard/index.html`:
  - the page heading is "Dashboards" with one h1, and there is no hero banner picture or image
  - the dashboards are one `.rm-table` with a caption explaining the access marker, `th scope="col"` for Dashboard, What it shows and Access, and one `th scope="row"` per dashboard
  - the table has exactly 14 rows, the politician dashboard included, each linking its page, with the link carrying `data-testid`
  - parity: each row's Access cell says Free or Subscribers exactly as `DASHBOARD_ACCESS` says for that slug
  - the lock before "Subscribers" is decorative (`aria-hidden`), and Free is the word only, never colour or icon alone
  - every cell has a `data-label` with its column's `dashboardHub.*` text, so the rows stack on phone
  - `#hub-framework`, `#dashboard-content` with its "More charts" sections and the `cia-entry.ts` script are still present, as recorded in Step 1
- [x] **Step 4. Business logic, Green: the hub.** First (approved by the person 2026-12-07): Red, then Green in `tests/dashboard-framework/render.test.ts` (and `mount.test.ts` if needed) and `src/browser/dashboard-framework/render.ts`, so `adoptHeading` also reuses a static `:scope > h2` finding heading, creating an h1 only when the section has no static heading; the page name becomes the page's only h1 and the finding heading is an h2 in the HTML of the hub and every dashboard page. Update the h1 checks in `tests/dashboard-pages.test.js`, `cypress/e2e/dashboard-framework.cy.js` and `cypress/e2e/all-dashboards.cy.js` on purpose. Then change `dashboard/index.html`: remove the hero banner, replace the tile cards and `ul.rm-dashboard-tiles` with the table, keep "More charts" and every hook. Add the `dashboardHub.*` texts (title, caption, column labels, Free, Subscribers, and one "what it shows" sentence per dashboard, taken from the board) to the 14 locale files, AI-drafted. Delete the rules in `dashboard/styles.css` that only served the removed cards, banner or hero title, keeping what "More charts" still uses.
- [x] **Step 5. Business logic, Red: dashboard pages (AC1.8.2, ADR-006).** New `tests/public-pages/dashboard-pages-direction-a.test.ts`, 8 tests over the 13 `dashboards/` pages and the politician page:
  - no page has a hero banner picture or image, and each has exactly one h1
  - each page's order is back link, name (h1), summary, the dashboard area, then related dashboards
  - related dashboards use `.rm-card-grid` only, and each link carries `data-testid`
  - every hook in `dashboard-pages-hooks.json` is still present on its page, and each dashboard section's recorded inner-markup hash is unchanged
  - no inline `style` attribute and no `<style>` element in `<main>`
  - the 10 subscriber pages (per `DASHBOARD_ACCESS`) carry `[data-rm-gate="<slug>"]` with all six `[data-rm-gate-*]` parts, and their dashboard container sits inside `[data-rm-gate-dashboard]`, starting hidden
  - the 4 free pages carry no `data-rm-gate` at all
  - on every subscriber page the name, summary and a "What you get" block (the hub's sentence for that dashboard) are in the HTML outside the hidden area, so the page stays indexable
- [x] **Step 6. Business logic, Green: dashboard pages.** Change the 13 `dashboards/*.html` pages and, inside the dashboard section only, `politician-dashboard.html`: remove the banner markup together with the hero block before `<main>` (`.hero-header-text`, `.election-countdown`, `.hero-stats` with their `data-stat-id`; approved by the person 2026-12-07, so `initStats` in `main.ts` finds nothing on these pages and makes no stats request; remove `initStats` only if no other page uses it), put the framework section inside the gated area on subscriber pages with the page name as the visible h1 outside it, put the gate markup from U6's fixture around each subscriber dashboard (reusing the existing `dashboardGate.*` texts and the hub's per-dashboard sentence for "What you get"), and move related dashboards onto `.rm-card-grid` (on the 4 free pages that is `nav.rm-dashboard-related`; replace the whole-block `data-i18n-html` translations with per-link `dashboardHub.names.<slug>` keys in the 14 locale files). Keep every chart container, canvas, CSV link and script unchanged.
- [x] **Step 7. Business logic, Red: gate wiring (ADR-002).** New `tests/public-pages/dashboard-gate-wiring.test.ts`, 6 tests on the `main.ts` dashboard start-up with a stubbed `BillingFetch` and a spy in place of the lazy loader:
  - on a subscriber page the dashboard container is not handed to the lazy loader until the gate says "subscribed"
  - a subscribed visitor gets the container handed to the lazy loader exactly once, and the chart import runs as before
  - a signed-out visitor gets the "For subscribers" notice and the chart import never runs
  - a free page hands its container to the lazy loader at once and makes no status request
  - the politician page is gated the same way as the 9 subscriber pages
  - a page with no dashboard (the hub, the homepage) makes no status request and behaves as before
- [x] **Step 8. Business logic, Green: gate wiring.** In `src/browser/main.ts`, for each page with `[data-rm-gate]`, call `initDashboardGate` with a `mount` that hands the container to the existing lazy loader, and leave free and other pages on today's path. Keep `LAZY_DASHBOARDS` and the chart modules unchanged.
- [x] **Step 9. Data access, Red: fresh check after sign-in (U6 review finding).** Extend `tests/public-pages/members-access.test.ts` and `dashboard-gate.test.ts`, 4 tests:
  - `readAccess(fetchFn, { fresh: true })` ignores a cached answer, asks the server, and stores the new answer
  - without `fresh`, a cached answer within 5 minutes is still used, as today
  - the gate passes `fresh: true` when the page URL carries `rm-gate=signed-in`, so a visitor with a cached `signed-out` who has just signed in sees the dashboard
  - the gate removes `rm-gate=signed-in` from the address bar after reading it, so a reload uses the cache again
- [x] **Step 10. Data access, Green: fresh check.** Add the `fresh` option to `readAccess` in `src/browser/members/access.ts` and use it in `src/browser/dashboards/gate.ts`. No other change to either file.
- [x] **Step 11. Business logic, Red: dashboard styles (FR1.2–FR1.5, NFR6).** New `tests/public-pages/dashboard-styles.test.ts`, 6 tests on the stylesheets:
  - the dashboard, chart panel and hub rules use only `--rm-*` tokens for colour, space and type
  - no gradient, `url(`, glow or scan-line pattern in those rules, and none in what is left of `dashboard/styles.css`
  - chart panels and the hub table have no radius above 4 px
  - the hub table stacks below `--rm-stack-below`, and in right to left the stacked label and value swap sides
  - `dashboard/styles.css` no longer overrides the foundation's font, colour or table rules
  - CSS bytes for the hub and a dashboard page stay at or below `tests/design-foundation/css-baseline.json`
- [x] **Step 12. Business logic, Green: dashboard styles.** Change `styles/foundation/dashboard.css`, the dashboard rules in `styles/foundation/layout.css` and `dashboard/styles.css`. Delete the `.rm-dashboard-tiles` and hero-title rules once nothing uses them. No change to `styles/components/dashboard.css` beyond replacing hard-coded colours with tokens where a test finds them.
- [x] **Step 13. Business logic, Refactor.** Remove duplication in the gate wiring and the page markup, then re-run the Steps 3–12 tests.
- [x] **Step 14. Frontend behaviour, Red: rendered dashboards (AC1.8.1, AC1.8.2, NFR2).** New `cypress/e2e/dashboards-direction-a.cy.js` over the hub, a free dashboard (attendance), a subscriber dashboard (parties) and the politician dashboard, at 360 and 1600 px, in light and dark, with `/api/session` and `/api/subscription-status` stubbed:
  - headings compute to Source Serif 4 and body text to Public Sans, and every section shares the page edges, with no banner image
  - the hub table is ruled at 1600 px and stacked rows with labels at 360 px, with the access marker as drawn, and no sideways scrolling
  - the free dashboard draws its charts with no status request
  - signed out, the parties dashboard shows "For subscribers" with Subscribe, Sign in and the free links; subscribed, it draws its charts and its CSV download still works
  - coming back from sign-in with a cached signed-out answer shows the dashboard, not the notice
  - axe reports no contrast, table or landmark issue in either theme

  Build and preview from the files as they stand before Steps 4, 6 and 8 land if possible, so the Red is honest; otherwise record that it had no Red run.
- [x] **Step 15. Frontend behaviour, Green.** Fix what the spec finds, in the files of Steps 4–12 only.
- [x] **Step 16. Frontend behaviour, Refactor.** Re-run the Steps 3–15 tests, plus the existing dashboard specs: `all-dashboards.cy.js`, `dashboards.cy.js`, `dashboard-page.cy.js`, `dashboard-framework.cy.js`, `dashboards-no-scroll.cy.js`, `politician-dashboard.cy.js` and `dashboards-per-chart/*.cy.js`, one at a time. Those that open a subscriber dashboard are updated on purpose to stub an active subscription, since the charts now wait on the gate; none is deleted, and their chart checks stay as they are.
- [x] **Step 17. Build configuration.** Run `npx tsx scripts/normalize-static-html-chrome.ts` and `npx tsx scripts/i18n-static-pages.ts` on the dashboard pages and keep only their changes; confirm `npx tsx scripts/check-interface-text.ts` passes with the new texts, `npx tsc --noEmit -p tsconfig.browser.json` is clean, and `npx vite build` succeeds with every dashboard bundle (`tests/dashboard-bundle-integrity.test.ts`). Retire the old generator: first change the slug-exists test in `tests/vite-config-page-sets.test.ts` so its name and failure message point at the hand-kept `dashboards/` pages, not the script (Red: it still names the script), then delete `scripts/build-dashboard-pages.py` and `scripts/build-dashboard-pages.snapshot/`, update the comments naming it in `vite.config.js`, `tests/dashboard-pages.test.js` and `scripts/patch-dashboard-bootstrap.py`, and remove the now-unused `build-dashboard-pages.snapshot` entry from the skip lists in `scripts/fix-hreflang.ts` and `tests/hreflang-validation.test.ts`. Run `tests/vite-config-page-sets.test.ts`, `tests/hreflang-validation.test.ts` and `tests/dashboard-pages.test.js` after.
- [x] **Step 18. Documentation and traceability.** Update the `@module` headers of the changed browser files and note in `code-summary.md` that the dashboard pages are hand-kept and `scripts/build-dashboard-pages.py` was retired. Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story or decision | Steps |
|---|---|
| US1.8 AC1.8.1 (hub table) | 1, 3, 4, 11, 12, 14, 15 |
| US1.8 AC1.8.2 (dashboard pages, behaviour unchanged) | 1, 5, 6, 11, 12, 14, 15, 16 |
| ADR-002 (gate on the 10 subscriber dashboards) | 5, 6, 7, 8, 14 |
| ADR-006 (pages stay indexable) | 5, 6 |
| U6 review finding (fresh check after sign-in) | 9, 10, 14 |
| FR5.1 (hooks kept) | 1, 3, 5 |

## Files this unit changes

- **Changed:**
  - `dashboard/index.html`, `dashboard/styles.css`
  - `dashboards/*.html` (13 pages)
  - `politician-dashboard.html` (inside the dashboard section only)
  - `src/browser/main.ts` (gate wiring), `src/browser/members/access.ts` (`fresh` option), `src/browser/dashboards/gate.ts` (uses `fresh` after sign-in)
  - `styles/foundation/dashboard.css`, `styles/foundation/layout.css` (dashboard rules only), `styles/components/dashboard.css` (tokens only, where a test finds a hard-coded colour)
  - `src/browser/i18n/locales/*.json` (14 files, new `dashboardHub.*` keys only)
  - `tests/dashboard-pages.test.js`, `tests/public-pages/members-access.test.ts`, `tests/public-pages/dashboard-gate.test.ts`, and the existing dashboard Cypress specs, updated on purpose
- **New:**
  - `tests/public-pages/dashboard-pages-hooks.json`, `dashboard-hub-direction-a.test.ts`, `dashboard-pages-direction-a.test.ts`, `dashboard-gate-wiring.test.ts`, `dashboard-styles.test.ts`
  - `cypress/e2e/dashboards-direction-a.cy.js`
- **Deleted:** `scripts/build-dashboard-pages.py`, `scripts/build-dashboard-pages.snapshot/` (Step 17); comment or skip-list updates only in `vite.config.js`, `tests/dashboard-pages.test.js`, `tests/vite-config-page-sets.test.ts`, `tests/hreflang-validation.test.ts`, `scripts/fix-hreflang.ts`, `scripts/patch-dashboard-bootstrap.py`
- **No new Markdown files.** Also changed (approved 2026-12-07): `src/browser/dashboard-framework/render.ts` (`adoptHeading` reuses a static h2), `tests/dashboard-framework/render.test.ts`, and `src/browser/main.ts` `initStats` only if it is left unused. No other change to the chart modules, `LAZY_DASHBOARDS`, the server or `src/browser/billing/*`.

## Risks

- **Every subscriber dashboard now waits on the gate.** Existing Cypress specs that open one need a subscribed stub; Step 16 updates them on purpose and keeps their chart checks.
- **Hand-kept pages.** With the Python script retired, the HTML contract tests of Steps 3 and 5 are what keep the 14 pages in step.
- **Shared files.** The 14 locale files, `layout.css` and `politician-dashboard.html` were changed by earlier units; U5 adds only `dashboardHub.*` keys, the dashboard rules and the inside of the politician page's dashboard section.
- **Staleness after cancelling.** Up to 5 minutes after cancelling in another tab is still accepted (ADR-002); only the sign-in return is made fresh.

## Assumptions & Open Questions

- [assumption] The hub's "what it shows" sentences are taken from the `A-Dashboards-Hub` and `A-Dashboard-Gated` boards and reused as each subscriber page's "What you get" text, so no per-dashboard list of three items is written in 14 languages.
- [assumption] The fresh check after sign-in is in scope here because U5 wires the gate onto real pages, and the person agreed to carry on with it in this unit.
