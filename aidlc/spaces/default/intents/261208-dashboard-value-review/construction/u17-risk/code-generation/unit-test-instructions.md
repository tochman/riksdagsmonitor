# Unit test instructions: U17 Risk (u17-risk)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts tests/dashboard-csv-integrity.test.js
```

This unit's Vitest files are only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/risk-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/risk.test.ts`
- `tests/dashboard-views/risk-more-charts.test.ts`
- `tests/dashboard-views/risk-page-entry.test.ts`
- `tests/dashboard-views/existing.test.ts`
- `tests/public-pages/risk-page.test.ts`
- `tests/dashboard-pages.test.js`
- `tests/dashboard-csv-integrity.test.js`
- `tests/dashboard-framework/chart-globals.test.ts`
- `tests/dashboards/no-invented-values.test.ts`
- any other test file edited only to drop its reference to the deleted module

Interface texts:

```bash
npm run check:interface-text
```

The Risk Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/risk.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js,cypress/e2e/dashboards.cy.js,cypress/e2e/dashboards-no-scroll.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and changed files:** the builder module, the summary parsers and the three views reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed loads:** a rejected table load is checked to give the framework's failed state, for the main chart and the drill-down panel.
- **Builder:** temporary directories with small CSV fixtures that use the export's real headers, as `politician-module.test.ts` does.
- **Page test:** parses `dashboards/risk.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Member risk summary:** fixture rows including serving members and substitutes, a member with no party, equal scores for the tie break, members at each level, warning counts whose kinds do not add up to the total, a person id with leading zeros, and bad records (empty person id, a score above 100, an unknown level, a person listed twice).
- **Profile index:** a serving member with a profile and a substitute without one.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
