# Unit test instructions: U4 Attendance (u4-attendance)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/public-pages/hemicycle.test.ts tests/dashboard-views/attendance.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/public-pages/hemicycle.test.ts`
- `tests/dashboard-summaries/attendance-module.test.ts`
- `tests/dashboard-summaries/summaries.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-views/attendance.test.ts`
- `tests/dashboard-views/attendance-member.test.ts`
- `tests/dashboard-views/attendance-years.test.ts`
- `tests/dashboard-views/pages.test.ts`
- `tests/public-pages/attendance-page.test.ts`
- the shared chart part's test file

Interface texts:

```bash
npm run check:interface-text
```

The Attendance Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder modules, the summary builders, the three views and the chart option reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state.
- **Member lookup:** the form is driven in happy-dom, with typed input and a submit event.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `data-builder.test.ts` does.
- **Seat diagram:** `renderHemicycle` is called directly with the full 349-seat split, and the circles are checked against the `viewBox`.
- **Page test:** parses `dashboards/attendance.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Party years:** fixture years with made-up counts, including a no-party row, an incomplete current year and a party with 0 votes.
- **Members:** made-up names and ids, including a member with 0 votes. No real member names in fixtures.
- **Real data:** the run against the real data (Step 6) is a check of the figures, not a test fixture.
