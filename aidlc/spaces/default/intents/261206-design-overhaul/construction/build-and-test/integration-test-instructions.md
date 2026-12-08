# Integration Test Instructions: US-0405 design overhaul

The key boundaries between the nine units, and how to test them on the assembled project. Standard strategy.

## Boundaries under test

| Boundary | Units | Where it is tested | Runs in |
|---|---|---|---|
| Foundation styles reach every page kind (fonts, edges, card grid, no old decorations, theme rule) | U1 → U3–U8 | `cypress/e2e/design-foundation.cy.js` (16 page kinds, 360 and 1600 px); `tests/design-foundation/*` | real browser (Chromium via Cypress); Node |
| One frame (header, tagline, 14-language footer row) on every page, including about 1,047 news pages | U2 → all pages | `tests/design-foundation/frame-page-set.test.ts`, `cypress/e2e/site-frame.cy.js`, `cypress/e2e/frame.cy.js` | Node; real browser |
| Subscriber gate wired into the 10 subscriber dashboards, free dashboards untouched | U6 → U5 | `tests/public-pages/dashboard-gate-wiring.test.ts`, `dashboard-gate-page.test.ts`; `cypress/e2e/dashboards-direction-a.cy.js` | Happy DOM; real browser |
| Access list in step with CSV contracts and `main.ts` container ids | U6 ↔ U5 | `tests/public-pages/dashboard-access-policy.test.ts` | Node |
| Fresh access check after sign-in, cache cleared on signed-out session | U6 ↔ U7 (sign-in) | `tests/public-pages/members-access.test.ts`, `dashboard-gate.test.ts`, `tests/design-foundation/session-state.test.ts`; `dashboards-direction-a.cy.js` | Happy DOM; real browser |
| Translated stacked-row labels (`data-label`) | U8 i18n → U5, U7, U8 tables | `tests/browser-i18n.test.ts`; `static-pages-direction-a.cy.js`, `member-pages-direction-a.cy.js` | Happy DOM; real browser |
| Existing behaviour kept: charts, filters, CSV downloads, billing, alerts, search | all | the existing Cypress specs (`all-dashboards`, `dashboards`, `dashboards-per-chart/*`, `members`, `homepage`, `news-*`, and the rest) | real browser |

## How to run

1. Build and preview as `build-instructions.md` says (`npm run build`, then `npx vite preview --port 4173`).
2. Full unit and integration suite with coverage, once:

   ```bash
   npm run test:coverage
   ```

3. Full Cypress suite against the preview:

   ```bash
   npm run cypress:run
   ```

   One spec: `npx cypress run --spec "cypress/e2e/<name>.cy.js"`.

## Coverage target

The project floor in `vitest.config.js` (lines 80, statements 80, functions 70, branches 70), measured on the full suite. It is never lowered.

## Test data and environment

- No external services: `/api/session` and `/api/subscription-status` are stubbed with `cy.intercept` (`cy.stubSubscriber()` for an active subscription). Billing calls are stubbed in Vitest with an injected `BillingFetch`.
- Dashboard specs read the CSVs that `postbuild` copies into `dist/cia-data`.
- `sessionStorage` is replaced with an in-memory stub in the access tests, because `tests/setup.ts` makes it a no-op.
