# Integration Test Instructions: 261204-persona-ui-redesign

The Standard strategy calls for tests of the key boundaries and the cross-unit interactions. The units meet at these boundaries:

| Boundary | Units | Covered by |
|---|---|---|
| Session cookie → signed-in state in the frame | U1 → U2 | `tests/supabase/accounts/*`, `tests/design-foundation/session-state.test.ts` |
| Session → active subscription check | U1 → U6 | `tests/supabase/billing/handlers.test.ts` (`resolveSession`, `isActive`) |
| Sign in before paying, then checkout and return | U1 → U6 | `tests/supabase/billing/handlers.test.ts`, `cypress/e2e/subscribe.cy.js` |
| Search index → homepage search → saved-search matching | U3 → U4 → U7 | `tests/public-pages/home-search.test.ts`, `tests/supabase/alerts/digest.test.ts` (with the `normaliseText` parity test) |
| Figures → dashboard views and summary CSVs | U3 → U5 | `tests/dashboard-views/*`, `tests/dashboard-summaries/*` |
| Forecasts → members files | U3 → U8 | `tests/scripts/build-members-content/forecasts.test.ts` (with the forecast parity test) |
| Active subscription → alerts, briefings and members access | U6 → U7, U8 | `tests/supabase/alerts/handlers.test.ts`, `tests/supabase/briefings/publish.test.ts`, `tests/supabase/members/gate.test.ts` |
| Briefing issues and saved searches → members pages | U7 → U8 | `tests/members/gate.test.ts`, `tests/members/saved-searches.test.ts` |
| Account deletion cascade across U1, U6 and U7 tables | U8 → U1, U6, U7 | `tests/supabase/privacy/{export,delete}.test.ts`, which ties the table list to the migrations |
| Frame and pages in a real browser | U2, U4, U5, U6, U7, U8 | the full Cypress suite against `vite preview` (Chromium-based Electron), with axe |

## Setup

- `npm ci`. The unit and integration tests need no services: Supabase, Stripe, Resend and the Riksdag API are replaced by in-memory ports.
- Cypress needs the built site: run `npm run build`, then `npx vite preview --port 4173`.

## How to run

```bash
# All Vitest tests, unit and integration, with the coverage floor
npm run test:coverage

# Real browser: the full Cypress suite against the built site
npx start-server-and-test 'npx vite preview --port 4173' http://localhost:4173 'npx cypress run --config video=false'
```

## Coverage

- **Project floor:** lines 80, statements 80, functions 70, branches 70 (`vitest.config.js`). It must never be lowered.
- **Each unit's own modules:** at least 90% lines and 80% branches. This is read from the full-suite `coverage/coverage-summary.json`, filtered to the unit's paths.

## Test data

- Fixtures live under `tests/fixtures/`. They use fake addresses (`reader@example.org`), fake ids (`acct-1`, `sub_test_1`) and public Riksdag data.
- No real keys anywhere.
