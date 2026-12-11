# Unit test instructions: U9 Coalitions (u9-coalitions)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged apart from the deleted script's entries). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboards/no-invented-values.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/coalitions-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/coalitions.test.ts`
- `tests/dashboard-views/coalitions-more-charts.test.ts`
- `tests/dashboard-views/coalitions-page-entry.test.ts`
- `tests/dashboard-views/existing.test.ts`
- `tests/public-pages/coalitions-page.test.ts`
- `tests/dashboard-pages.test.js`
- `tests/dashboards/no-invented-values.test.ts`
- `tests/public-pages/dashboard-styles.test.ts`
- `tests/dashboard-csv-integrity.test.js`
- `tests/dashboard-cia-data-absolute-paths.test.ts`
- any other test file edited only to drop its reference to the deleted module or script

Interface texts:

```bash
npm run check:interface-text
```

The Coalitions Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/coalitions.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder module, the summary builders and the three views reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state, for the main chart and the drill-down panel.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `close-votes-module.test.ts` and `parties-module.test.ts` do.
- **Page test:** parses `dashboards/coalitions.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Pairs:** fixture pairs with made-up counts, including "no party" pairs, pairs with a smaller shared count (as SD's), and equal shares for the tie break.
- **Votes:** fixture sessions with made-up ballots per party. They include:
  - a full session and a later thin session;
  - pairs that split and pairs that never split in the chosen session, with an older split;
  - a party with a tied yes/no side;
  - government roles that change between sessions.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
