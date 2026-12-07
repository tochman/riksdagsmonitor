# Unit Test Instructions: U1 u1-foundation

How to run U1's tests. Standard strategy: 6–7 tests per component, plus a Cypress check on rendered pages.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: `npm run build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts
```

## Rendered check (Steps 14–16)

```bash
npx cypress run --spec cypress/e2e/design-foundation.cy.js
```

## Regression checks for each page kind in Step 12

| Page kind | Spec |
|---|---|
| homepage | `npx cypress run --spec "cypress/e2e/homepage*.cy.js"` |
| news and article | `npx cypress run --spec "cypress/e2e/news*.cy.js"` |
| dashboard | `npx cypress run --spec "cypress/e2e/dashboard*.cy.js"` |

## Tests by component

| Component | File | Tests |
|---|---|---|
| Cascade layers | `tests/design-foundation/cascade-layers.test.ts` | 6, plus 1 build check (Step 17) |
| Theme bootstrap | `tests/design-foundation/theme-init.test.ts`, `tests/theme-init-ssot.test.ts` | 6 |
| Theme rule and tokens | `tests/design-foundation/theme-rule.test.ts`, `contrast.test.ts` | 6 |
| Card grid and tables | `tests/design-foundation/grid-tables.test.ts` | 6 |
| Older rules removed and CSS budget | `tests/design-foundation/legacy-removed.test.ts` | 7 |
| Rendered pages | `cypress/e2e/design-foundation.cy.js` | 5 checks × 4 pages × 2 widths |

Each component has the happy path and at least two edge cases. Examples: blocked storage, invalid stored value, long German words, phone width.

## Before the unit is done

The full suite runs once, near the end, with `npm run test:coverage`. Coverage stays at or above 80/80/70/70, and the thresholds are never lowered.
