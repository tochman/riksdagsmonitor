# Unit test instructions: U10 Committees (u10-committees)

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
npx vitest run tests/dashboard-summaries/committees-module.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-views/committees.test.ts tests/dashboard-views/committees-more-charts.test.ts tests/dashboard-views/existing.test.ts tests/public-pages/committees-page.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-offer.test.ts tests/dashboard-csv-integrity.test.js tests/dashboard-cia-data-absolute-paths.test.ts tests/dashboards/no-invented-values.test.ts
```

Interface texts:

```bash
npm run check:interface-text
```

The Committees Cypress spec, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/committees.cy.js
```

Never run the full suite during the unit.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New files:** the builder module, the summary builders and the three views reach the floor through their own tests.
- **Old module:** it is deleted, so it leaves nothing to cover.

## Mocking and stubbing

- **Views:** test with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Drill-down:** `drill.load` is tested by resolving its promise with fixture rows.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `data-builder.test.ts` does.
- **Page test:** parses `dashboards/committees.html` with happy-dom's `DOMParser`.

## Test data

- **Committees:** fixture committees use the real committee codes (SoU, TU, KU and so on), which are public bodies, not people.
- **Reports:** fixture reports use made-up titles ("Report A"). No member names appear anywhere.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
