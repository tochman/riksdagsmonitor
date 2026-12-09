# Unit test instructions: U15 Seasonal patterns (u15-seasonal-patterns)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts
```

This unit's Vitest files:

```bash
npx vitest run tests/dashboard-summaries/seasonal-patterns-module.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-views/seasonal-patterns.test.ts tests/dashboard-views/seasonal-patterns-page-entry.test.ts tests/dashboard-views/existing.test.ts tests/public-pages/seasonal-patterns-page.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-offer.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/dashboard-csv-integrity.test.js tests/dashboard-cia-data-absolute-paths.test.ts tests/dashboard-pages.test.js tests/dashboard-bundle-integrity.test.ts tests/dashboards/no-invented-values.test.ts
```

Interface texts:

```bash
npm run check:interface-text
```

The Seasonal patterns Cypress spec, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/seasonal-patterns.cy.js
```

Never run the full suite during the unit.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New files:** the builder module, the summary builder, the view and the page entry reach the floor through their own tests.
- **Old module:** it is deleted, so it leaves nothing to cover.

## Mocking and stubbing

- **View:** test with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Drill-down:** `drill.load` is tested by resolving its promise with fixture rows.
- **Builder:** temporary directories with small CSV fixtures that use the export's real headers, as `data-builder.test.ts` does.
- **Page test:** parses `dashboards/seasonal-patterns.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount function is mocked, and the test checks which view is mounted where.

## Test data

- **Quarters:** fixture years use made-up counts, including a year with no July–September row and a partial newest year. No member names appear anywhere.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
