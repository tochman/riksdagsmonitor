# Unit test instructions: U1 dashboard framework (u1-dashboard-framework)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173, `retries: 0`, with the axe check already used by `cypress/e2e/accessibility.cy.js`.
- **Type check:** `npx tsc --noEmit -p tsconfig.json` for browser code, and the scripts project's tsconfig for the builder.

## Run this unit's tests

Baseline before the first Red step, on the unchanged tree:

```bash
npx vitest run tests/dashboard-framework/render.test.ts tests/dashboard-summaries/build-script.test.ts
```

This unit's Vitest files (new and existing ones the unit changes):

```bash
npx vitest run tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-summaries/summaries.test.ts tests/dashboard-framework/ tests/design-foundation/dashboard-tokens.test.ts tests/public-pages/dashboard-gate-offer.test.ts tests/public-pages/dashboard-gate-page.test.ts tests/dashboard-views/
```

Interface texts in 14 languages:

```bash
npm run check:interface-text
```

This unit's Cypress spec. It needs a running preview, as in CI: build first, then run the spec on its own:

```bash
npx cypress run --spec cypress/e2e/dashboard-framework.cy.js
```

Never run the full suite during the unit; the full run happens once, before merge.

## Expected coverage targets

- The project floor is lines 80, statements 80, functions 70 and branches 70 (`vitest.config.js`). Build and Test checks it on the full suite, not on this unit's run, and it is never lowered.
- Every new file this unit adds (`data-dates.ts`, `copy.ts`, `drill.ts`, `parts.ts`, the builder modules and the summary files) should reach the floor through its own tests. A file well below it is a gap to report, not a reason to change a threshold.
- No coverage command is part of this unit's run.

## Mocking and stubbing

- **Clipboard:** stub `navigator.clipboard.writeText` per test; one test removes it to cover the fallback.
- **Loading:** pass the `load` option of `RenderOptions` (already injectable) with fixture tables. The dates file is loaded through the same injected loader; one test makes it fail.
- **Drill items:** a view's `drill.load` returns a promise that the test resolves, rejects or leaves pending, to reach ready, failed and loading.
- **Timers:** fake timers for the 2-second "Copied" state.
- **Chart.js:** the existing tests already run without it (values stay as text). The bar-row buttons are DOM, not canvas, so they test without Chart.js.
- **Builder:** temporary directories with small CSV fixtures, as `build-script.test.ts` does today. The 1 MB check uses a fixture module that writes 1,048,577 bytes.

## Test data

- Fixtures live beside the tests (`tests/dashboard-framework/helpers.ts` and new fixture builders in the test files). No real member names; placeholders as on the boards.
- The builder fixtures reuse the existing CSV snippets in `tests/dashboard-summaries/`, so today's summaries can be compared byte for byte.
