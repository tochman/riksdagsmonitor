# Unit Test Instructions: U9 u9-conformance

How to run U9's tests. Standard strategy: 6–7 tests per component, plus the cross-page Cypress conformance check and a sample Lighthouse run.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once (installs the pinned `lighthouse` dev dependency).
- For Cypress and Lighthouse: `npm run build` (the full build, so `dist/cia-data` is copied), then `npx vite preview --port 4173` in a second terminal for Cypress. The Lighthouse batch starts its own server on port 4174.
- Chrome or Chromium installed (Cypress and Lighthouse both use it).

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/conformance tests/design-foundation tests/public-pages tests/chrome-decomposition.test.ts tests/render-lib.test.ts
```

Before a step creates its test file, run the same command; Vitest skips folders and files that do not exist yet.

## Copy rules (Steps 9–10)

```bash
npx tsx scripts/check-interface-text.ts
```

## Rendered check (Steps 14–16)

```bash
npx cypress run --spec "cypress/e2e/design-foundation.cy.js"
```

Then, one at a time:

```bash
npx cypress run --spec "cypress/e2e/homepage-direction-a.cy.js"
npx cypress run --spec "cypress/e2e/news-direction-a.cy.js"
npx cypress run --spec "cypress/e2e/dashboards-direction-a.cy.js"
npx cypress run --spec "cypress/e2e/member-pages-direction-a.cy.js"
npx cypress run --spec "cypress/e2e/static-pages-direction-a.cy.js"
npx cypress run --spec "cypress/e2e/site-frame.cy.js"
npx cypress run --spec "cypress/e2e/frame.cy.js"
npx cypress run --spec "cypress/e2e/click-paths.cy.js"
npx cypress run --spec "cypress/e2e/politician-dashboard.cy.js"
```

## Lighthouse (Step 17)

```bash
npm run lighthouse:batch -- --sample
npm run side-by-side
```

The full batch (`npm run lighthouse:batch -- --all`, about 4.5 hours) runs in the `lighthouse-batch.yml` workflow, dispatched by the maintainer. It is not part of this unit's run.

## Tests by component

| Component | File | Tests |
|---|---|---|
| Lighthouse result and baseline | `tests/conformance/lighthouse-result.test.ts` | 6 |
| Built page list | `tests/conformance/page-list.test.ts` | 6 |
| Batch runner | `tests/conformance/lighthouse-batch.test.ts` | 6 |
| Side-by-side checklist and copy rules | `tests/conformance/side-by-side.test.ts` | 7 |
| Old-frame tests (updated on purpose) | `tests/chrome-decomposition.test.ts`, `tests/render-lib.test.ts` | 2 changed |
| Cross-page conformance | `cypress/e2e/design-foundation.cy.js` | 7 checks × 16 page kinds × 2 widths |

Each component has the happy path and at least two edge cases: a missing category, a page with no baseline, a missing `dist`, a page that fails to load, a page kind with no board, phone width, the dark theme.

## Mocking and test data

- Replace Lighthouse and the static server with `vi.fn` stubs in the batch tests; feed `toLighthouseResult` trimmed real report JSON kept under `tests/fixtures/conformance/`.
- Use a small fixture `dist` folder under `tests/fixtures/conformance/` for the page list.
- In Cypress, stub `/api/session` and `/api/subscription-status` with `cy.intercept` (`cy.stubSubscriber()` for the subscribed state).

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
