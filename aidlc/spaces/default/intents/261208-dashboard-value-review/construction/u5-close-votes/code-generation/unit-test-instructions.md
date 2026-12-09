# Unit test instructions: U5 Close votes (u5-close-votes)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/close-votes.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-framework/render-parts.test.ts
```

This unit's Vitest files: only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/close-votes-module.test.ts`
- `tests/dashboard-summaries/summaries.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/close-votes.test.ts`
- `tests/dashboard-views/close-votes-sessions.test.ts`
- `tests/dashboard-views/pages.test.ts`
- `tests/dashboard-framework/render-parts.test.ts`
- `tests/public-pages/close-votes-page.test.ts`
- `tests/dashboard-pages.test.js`

Interface texts:

```bash
npm run check:interface-text
```

The Close votes Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboards-direction-a.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and rewritten files:** the builder module, the summary builder, the two views and the detail option reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed load:** a rejected table load is checked to give the framework's failed state.
- **Builder:** temporary directories with small CSV fixtures that use the export's real header, as `data-builder.test.ts` does.
- **Page test:** parses `dashboards/close-votes.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Votes:** fixture sessions with made-up ballots. They include:
  - a full session and a later thin session;
  - two votes with a margin of 1;
  - equal margins on different dates;
  - a vote where most members abstained;
  - a session with no single-vote margin.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
