# Unit Test Instructions: U7 u7-member-pages

How to run U7's tests. Standard strategy: 6–8 tests per page kind, plus a Cypress check on the rendered pages.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: regenerate as in plan Step 12, `npx vite build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/learn-direction-a.test.ts tests/public-pages/subscribe-direction-a.test.ts tests/public-pages/sign-in-direction-a.test.ts tests/public-pages/account-members-direction-a.test.ts tests/public-pages/learn-content.test.ts tests/public-pages/learn-render.test.ts tests/billing tests/sign-in tests/members
```

Before a step creates its test file, run the same command without the files that do not exist yet.

Baseline (plan Step 2, 2026-12-07), before any U7 change:

```bash
npx vitest run tests/public-pages/learn-content.test.ts tests/public-pages/learn-render.test.ts tests/billing tests/sign-in tests/members
```

Result: 10 files, 84 tests, all passed.

## Rendered check (Steps 13–15)

```bash
npx cypress run --spec "cypress/e2e/member-pages-direction-a.cy.js"
```

## Regression checks (Step 15)

```bash
npx cypress run --spec "cypress/e2e/members.cy.js,cypress/e2e/subscribe.cy.js,cypress/e2e/public-pages.cy.js"
```

## Tests by component

| Component | File | Tests |
|---|---|---|
| Learn | `tests/public-pages/learn-direction-a.test.ts` | 6 |
| Subscribe | `tests/public-pages/subscribe-direction-a.test.ts` | 6 |
| Sign-in | `tests/public-pages/sign-in-direction-a.test.ts` | 6 |
| Account and members' area | `tests/public-pages/account-members-direction-a.test.ts` | 8 |
| Behaviour unchanged | `tests/billing`, `tests/sign-in`, `tests/members` | existing |
| Rendered pages | `cypress/e2e/member-pages-direction-a.cy.js` | 7 checks × 6 pages × 2 widths × 2 themes |

Each component has the happy path and at least two edge cases: an address without "@", an expired link, each members' state, the delete confirmation before and after DELETE is typed, the dark theme, phone width.

## Mocking and test data

- Build the page bodies from the generators (`renderSubscribeBody`, `renderSignInBody`, `renderAccountBody`, `renderMembersBody`, `renderLearnIndex`) and load them into happy-dom.
- Behaviour tests keep their existing injected `BillingFetch` stubs.
- In Cypress, stub `/api/session` and `/api/subscription-status` with `cy.intercept`, as `members.cy.js` does, and visit with `visitClean`.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
