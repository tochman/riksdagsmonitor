# Unit test instructions: U6 Government alignment (u6-government-alignment)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/government-alignment.test.ts tests/dashboard-views/attendance.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/government-alignment-module.test.ts`
- `tests/dashboard-summaries/summaries.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/government-alignment.test.ts`
- `tests/dashboard-views/government-alignment-terms.test.ts`
- `tests/dashboard-views/pages.test.ts`
- `tests/public-pages/government-alignment-page.test.ts`
- `tests/dashboard-pages.test.js`

`tests/dashboard-views/attendance.test.ts` is also run by name in Step 8, because the Attendance views' import of `partyName` changes. The file itself is not edited.

Interface texts:

```bash
npm run check:interface-text
```

The Government alignment Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder module, the summary builder and the two views reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state.
- **Builder:** temporary directories with small CSV fixtures that use both exports' real headers, as `close-votes-module.test.ts` does.
- **Page test:** parses `dashboards/government-alignment.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Votes and roles:** fixture sessions with made-up ballots and minister roles. They include:
  - a full session and a later thin session;
  - a government of several parties;
  - a vote with a tied government side;
  - a "no party" row;
  - an opposition party that is both the largest and the most aligned (for the finding's other wording);
  - equal shares (for the code-order tie break);
  - terms with and without full records.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
