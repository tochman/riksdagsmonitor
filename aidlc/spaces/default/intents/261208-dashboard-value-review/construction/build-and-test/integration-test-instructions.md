# Integration test instructions: US-0106 dashboard value review

The units of this work meet at four boundaries. Each has its own checks.

## Boundaries

| Boundary | Units | Where it is checked |
|---|---|---|
| Prepared summaries → views | builder modules (U3–U17) → framework views | `tests/dashboard-summaries/*` (each module against fixtures with the real headers), `tests/dashboard-csv-integrity.test.js`, the CSV contracts in `src/browser/cia/csv-contracts.ts` and `cypress/e2e/dashboards-per-chart/csv-contracts.cy.js` |
| Framework → dashboard pages | U1 framework → the 14 pages | `tests/dashboard-framework/*`, `tests/dashboard-views/*-page-entry.test.ts`, `tests/public-pages/*-page.test.ts`, `cypress/e2e/dashboard-framework.cy.js` |
| Dashboard gate → subscriber parts | U1/U5 gate → every subscriber page | `tests/public-pages/dashboard-gate-offer.test.ts`, `tests/dashboard-access-policy.test.ts`, the free-visitor case in every per-chart spec |
| Dashboards → profile pages | U2 profiles ← links from Attendance, Parties, Ministers, Politician, Risk | `tests/generate-content-pages/profiles.test.ts`, the drill-down link checks in the per-chart specs, `cypress/e2e/profiles.cy.js` |

## Where the checks run

- **Vitest** (Node with Happy DOM): the summaries, the views, the page HTML and the entry modules. This is integration evidence, not browser evidence.
- **Cypress** (Electron, a real Chromium engine) against `vite preview` on port 4173 after `npm run build`: the pages as a visitor sees them, the gate, the drill-downs, axe in light and dark, 360 px, right to left.

## Commands

The full Vitest suite with coverage, once:

```bash
npm run test:coverage
```

The full Cypress suite, once, against the built site:

```bash
npm run build
npx vite preview --port 4173 --strictPort &
npx cypress run --config video=false
```

Stop the preview afterwards.

## Coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70 (`vitest.config.js`), from the full run. It is never lowered.
- **Files this work changed:** counted in coverage, except the browser-only loaders the configuration excludes on purpose.

## Test data

- **Vitest:** small CSV fixtures with the exports' real headers, under `tests/fixtures/`.
- **Cypress:** the committed `cia-data/` and the prepared summaries built from it. `cy.stubSubscriber()` makes the visitor a subscriber; without it the visitor is free.
