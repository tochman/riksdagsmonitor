# Unit test instructions: U11 Ministers (u11-ministers)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts
```

plus the existing profile-view and profiles-module test files.

This unit's Vitest files are only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/ministers-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- the profiles-module test (minister free figure)
- `tests/dashboard-views/ministers.test.ts`
- `tests/dashboard-views/ministers-more-charts.test.ts`
- `tests/dashboard-views/ministers-page-entry.test.ts`
- `tests/dashboard-views/existing.test.ts`
- the profile-view test (minister figures)
- `tests/public-pages/ministers-page.test.ts`
- `tests/dashboard-pages.test.js`
- `tests/dashboard-csv-integrity.test.js`
- `tests/dashboard-cia-data-absolute-paths.test.ts`
- `tests/dashboard-framework/chart-globals.test.ts`
- `tests/dashboards/no-invented-values.test.ts`
- any other test file edited only to drop its reference to the deleted module

Interface texts:

```bash
npm run check:interface-text
```

The Ministers Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/ministers.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js
```

plus the minister profile spec.

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and changed files:** the builder module, the summary builders, the three views and the changed profile view reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed loads:** a rejected table load is checked to give the framework's failed state, for the main chart, the drill-down panel and the profile figures.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `coalitions-module.test.ts` does.
- **Page test:** parses `dashboards/ministers.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Ministry bills:** fixture ministries by year, including:
  - a partial first year and a partial last year;
  - equal counts for the tie break;
  - a `government_bills` column of zeros.
- **Ministers:** fixture role rows, including:
  - current and past ministers;
  - a minister with several posts;
  - a person id with leading zeros;
  - a bad record (empty person id);
  - a minister in a ministry outside the five busiest.
- **Annual documents:** fixture ministry and committee rows, including a renamed ministry and a partial first year.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
