# Unit test instructions: U16 Anomaly detection (u16-anomaly-detection)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts
```

This unit's Vitest files:

```bash
npx vitest run tests/dashboard-summaries/anomaly-detection-module.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-views/anomaly-detection.test.ts tests/dashboard-views/anomaly-detection-timeline.test.ts tests/dashboard-views/anomaly-detection-page-entry.test.ts tests/dashboard-views/existing.test.ts tests/public-pages/anomaly-detection-page.test.ts tests/public-pages/dashboard-pages-direction-a.test.ts tests/public-pages/dashboard-gate-offer.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/dashboard-csv-integrity.test.js tests/dashboard-cia-data-absolute-paths.test.ts tests/dashboard-pages.test.js tests/dashboard-bundle-integrity.test.ts tests/dashboards/no-invented-values.test.ts
```

Interface texts:

```bash
npm run check:interface-text
```

The Anomaly detection Cypress spec, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/anomaly-detection.cy.js
```

Never run the full suite during the unit.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New files:** the builder module, the summary builders, the two views and the page entry reach the floor through their own tests.
- **Old module:** it is deleted, so it leaves nothing to cover.

## Mocking and stubbing

- **Views:** test with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Drill-down:** `drill.load` is tested by resolving its promise with fixture rows.
- **Failed load:** a rejected table load is checked to give the framework's failed state, with no quarter drawn.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `data-builder.test.ts` does.
- **Page test:** parses `dashboards/anomaly-detection.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Quarters and timeline:** fixture years use made-up counts and distances. They include a `NO_ANOMALY` quarter, a period with no attendance-driven quarter, and an attendance-driven quarter outside 2020–2021. No member names appear anywhere.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
