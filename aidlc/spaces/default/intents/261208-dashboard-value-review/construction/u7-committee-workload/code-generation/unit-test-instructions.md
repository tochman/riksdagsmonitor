# Unit test instructions: U7 Committee workload (u7-committee-workload)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/committee-workload.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-framework/data-dates.test.ts tests/dashboard-views/pages.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/committee-workload-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-framework/data-dates.test.ts`
- `tests/dashboard-views/committee-workload.test.ts`
- `tests/dashboard-views/committee-workload-years.test.ts`
- `tests/dashboard-views/pages.test.ts`
- `tests/public-pages/committee-workload-page.test.ts`
- `tests/dashboard-pages.test.js`

If `committeeLabel` moves to the shared helpers in Step 8, the Committees view's own test file is also run by name, because its import changes.

Interface texts:

```bash
npm run check:interface-text
```

The Committee workload Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder module and the two views reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state.
- **Builder:** temporary directories with small CSV fixtures that use both exports' real headers, as `close-votes-module.test.ts` does.
- **Page test:** parses `dashboards/committee-workload.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Reports and documents:** fixture years with made-up counts. They include:
  - a full year and a later partial year;
  - UFöU, to check it is left out;
  - upper-case export codes (FIU, JUU, FÖU), to check the labels;
  - equal counts, for the code-order tie break;
  - reports with a later publication date in the full year, to check the data date.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
