# Unit test instructions: U8 Parties (u8-parties)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged apart from the deleted module's exclusion). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-views/pages.test.ts tests/public-pages/dashboard-gate-wiring.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/parties-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/parties.test.ts`
- `tests/dashboard-views/parties-more-charts.test.ts`
- `tests/dashboard-views/parties-page-entry.test.ts`
- `tests/dashboard-views/existing.test.ts`
- `tests/dashboard-views/pages.test.ts`
- `tests/public-pages/parties-page.test.ts`
- `tests/public-pages/dashboard-gate-wiring.test.ts`
- `tests/dashboards/no-invented-values.test.ts`
- any other test file edited only to drop its reference to the deleted module

Interface texts:

```bash
npm run check:interface-text
```

The Parties Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/parties.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder module, the summary builders and the four views reach the floor through their own tests. The deleted old module leaves the exclusion list.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state, for the main chart and the drill-down panel.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `close-votes-module.test.ts` does.
- **Page test:** parses `dashboards/parties.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Party years:** fixture parties and years with made-up votes held and won. They include:
  - three full years and a later part year;
  - a comparison year four years earlier, and a party with no row in it (SD before 2010);
  - two parties tied at the top share, of different seat counts;
  - a "no party" row;
  - government roles for the comparison year, including a party that left government late in the year.
- **Members:** fixture members with votes against the party, including ties, a member under "no party", members with and without a profile page.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
