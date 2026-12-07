# Unit Test Instructions: U8 u8-static-pages

How to run U8's tests. Standard strategy: 6–8 tests per component, plus a Cypress check on the rendered pages.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: regenerate as in plan Step 12, `npx vite build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/open-data.test.ts tests/public-pages/privacy.test.ts tests/public-pages/long-text-pages.test.ts tests/public-pages/long-text-direction-a.test.ts tests/public-pages/no-board-pages.test.ts tests/public-pages/static-pages-styles.test.ts tests/generate-political-intelligence.test.ts tests/political-intelligence-leaf-modules.test.ts tests/generate-sitemap-html.test.ts tests/sitemap-html-leaf-modules.test.ts tests/dashboard-pages.test.js
```

Before a step creates its test file, run the same command without the files that do not exist yet.

## Rendered check (Steps 13–15)

```bash
npx cypress run --spec "cypress/e2e/static-pages-direction-a.cy.js"
```

## Regression checks (Step 15)

```bash
npx cypress run --spec "cypress/e2e/public-pages.cy.js,cypress/e2e/sitemap.cy.js,cypress/e2e/politician-dashboard.cy.js"
```

## Tests by component

| Component | File | Tests |
|---|---|---|
| Open data entries (`OpenDataEntry`) | `tests/public-pages/open-data.test.ts` | 6 new |
| Privacy and open data pages | `tests/public-pages/long-text-direction-a.test.ts` | 8 |
| Pages with no board | `tests/public-pages/no-board-pages.test.ts` | 7 |
| Styles | `tests/public-pages/static-pages-styles.test.ts` | 6 |
| Rendered pages | `cypress/e2e/static-pages-direction-a.cy.js` | 6 checks × 5 pages × 2 widths × 2 themes |

Each component has the happy path and at least two edge cases: a file missing from the manifest, an empty data folder, right to left, phone width, the dark theme.

## Mocking and test data

- Use a small fixture `cia-data/` folder under `tests/fixtures/public-pages/cia-data/` and pass a fixed `buildDate` to the open data generator, so the output is the same on every run.
- Political intelligence and sitemap tests use their existing fixtures and injected dates.
- No network mocking is needed, except the politician dashboard's data in Cypress, which loads as in `politician-dashboard.cy.js`.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
