# Unit Test Instructions: U5 u5-dashboards

How to run U5's tests. Standard strategy: 6–8 tests per component, plus a Cypress check on the rendered hub and dashboards.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: `npx vite build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/dashboard-hub-direction-a.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-wiring.test.ts tests/public-pages/dashboard-styles.test.ts tests/public-pages/members-access.test.ts tests/public-pages/dashboard-gate.test.ts tests/public-pages/dashboard-gate-page.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/dashboard-pages.test.js tests/vite-config-page-sets.test.ts tests/lazy-loader.test.js tests/dashboard-bundle-integrity.test.ts tests/design-foundation/frame-page-set.test.ts
```

Before a step creates its test file, run the same command without the files that do not exist yet.

## Rendered check (Steps 14–16)

```bash
npx cypress run --spec "cypress/e2e/dashboards-direction-a.cy.js"
```

## Regression checks (Step 16), one at a time

```bash
npx cypress run --spec "cypress/e2e/all-dashboards.cy.js"
npx cypress run --spec "cypress/e2e/dashboards.cy.js"
npx cypress run --spec "cypress/e2e/dashboard-page.cy.js"
npx cypress run --spec "cypress/e2e/dashboard-framework.cy.js"
npx cypress run --spec "cypress/e2e/dashboards-no-scroll.cy.js"
npx cypress run --spec "cypress/e2e/politician-dashboard.cy.js"
npx cypress run --spec "cypress/e2e/dashboards-per-chart/*.cy.js"
```

## Tests by component

| Component | File | Tests |
|---|---|---|
| Hub table | `tests/public-pages/dashboard-hub-direction-a.test.ts` | 7 |
| Dashboard pages | `tests/public-pages/dashboard-pages-direction-a.test.ts` | 8 |
| Gate wiring in `main.ts` | `tests/public-pages/dashboard-gate-wiring.test.ts` | 6 |
| Fresh check after sign-in | `members-access.test.ts`, `dashboard-gate.test.ts` | 4 new |
| Dashboard styles | `tests/public-pages/dashboard-styles.test.ts` | 6 |
| Rendered pages | `cypress/e2e/dashboards-direction-a.cy.js` | 6 checks × 4 pages × 2 widths × 2 themes |

Each component has the happy path and at least two edge cases: a free page, a subscriber page signed out and subscribed, the politician page, a cached signed-out answer after sign-in, phone width, right to left, the dark theme.

## Mocking and test data

- Inject a `vi.fn<BillingFetch>` as `stubFetch` does in `tests/members/gate.test.ts`, with the exact answer shapes from `supabase/functions/_shared/billing/handlers.ts`.
- Use the in-memory `sessionStorage` stub from `tests/public-pages/members-access.test.ts` (`tests/setup.ts` replaces it with a no-op), and `vi.useFakeTimers()` for the 5-minute cache.
- Replace the lazy loader with a spy in the wiring tests, so no chart module loads in happy-dom.
- In Cypress, stub `/api/session` and `/api/subscription-status` with `cy.intercept`, as `members.cy.js` does. Specs that open a subscriber dashboard stub an active subscription.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
