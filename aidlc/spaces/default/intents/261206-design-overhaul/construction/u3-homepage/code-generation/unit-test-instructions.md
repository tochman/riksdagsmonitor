# Unit Test Instructions: U3 u3-homepage

How to run U3's tests. Standard strategy: 6–7 tests per component, plus a Cypress check on the rendered homepage.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: `npx tsx scripts/generate-homepage.ts`, `npx vite build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/homepage-layout.test.ts tests/public-pages/homepage-styles.test.ts tests/public-pages/homepage-render.test.ts tests/public-pages/hemicycle.test.ts tests/public-pages/seats.test.ts tests/public-pages/this-week.test.ts tests/public-pages/home-search.test.ts tests/home/save-search.test.ts
```

Before Steps 3 and 7 create their files, run the same command without the two new files.

Baseline (Step 2, 2026-12-07, before any U3 change): `npx vitest run tests/public-pages/homepage-render.test.ts tests/public-pages/hemicycle.test.ts tests/public-pages/seats.test.ts tests/public-pages/this-week.test.ts tests/public-pages/home-search.test.ts tests/home/save-search.test.ts` gave 6 files, 50 tests, all passing.

## Rendered check (Steps 11–13)

```bash
npx cypress run --spec "cypress/e2e/homepage-direction-a.cy.js"
```

## Regression checks (Step 13)

```bash
npx cypress run --spec "cypress/e2e/homepage.cy.js,cypress/e2e/save-search.cy.js,cypress/e2e/public-pages.cy.js,cypress/e2e/accessibility.cy.js"
```

## Tests by component

| Component | File | Tests |
|---|---|---|
| Homepage markup and hooks | `tests/public-pages/homepage-layout.test.ts` | 7 |
| Hemicycle and seat list | `tests/public-pages/hemicycle.test.ts` | 6 new |
| Homepage styles | `tests/public-pages/homepage-styles.test.ts` | 6 |
| Rendered homepage | `cypress/e2e/homepage-direction-a.cy.js` | 6 checks × 2 widths × 2 themes |

Each component has the happy path and at least two edge cases: a missing hook, a missing party in the seat data, phone width, the dark theme.

## Mocking and test data

- Use the existing fixtures in `tests/fixtures/public-pages/` (`party-summary.csv`, `ballot-party-rows.csv`, `news/`) through `tests/public-pages/fixtures.ts`. Pass a fixed `today` to the generator so the output is the same on every run.
- No network mocking is needed: the homepage generator reads files only. In Cypress, `/api/session` and `/api/subscription-status` are stubbed with `cy.intercept` as in `homepage.cy.js`.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
