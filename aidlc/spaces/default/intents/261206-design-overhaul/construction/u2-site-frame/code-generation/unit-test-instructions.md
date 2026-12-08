# Unit Test Instructions: U2 u2-site-frame

How to run U2's tests. Standard strategy: 6–7 tests per component, plus a Cypress check on rendered pages.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: `npm run build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/design-foundation tests/chrome-harmonisation.test.js tests/render-lib.test.ts tests/chrome-decomposition.test.ts
```

## Rendered check (Steps 12–14)

```bash
npx cypress run --spec "cypress/e2e/site-frame.cy.js,cypress/e2e/design-foundation.cy.js"
```

## Regression checks (Step 14)

```bash
npx cypress run --spec "cypress/e2e/homepage*.cy.js,cypress/e2e/news*.cy.js,cypress/e2e/frame*.cy.js,cypress/e2e/public-pages*.cy.js,cypress/e2e/accessibility*.cy.js"
```

## Tests by component

| Component | File | Tests |
|---|---|---|
| Frame texts (InterfaceTexts) | `tests/design-foundation/frame-locales.test.ts`, `interface-text-checks.test.ts` | 6 |
| Header and footer (SiteFrame) | `tests/design-foundation/header.test.ts`, `footer.test.ts` | 7 |
| Older news frame (FrameNormaliser) | `tests/design-foundation/normalize-older-news.test.ts` | 7 |
| Every page framed once | the same file, page-set check | 1 |
| Rendered frame | `cypress/e2e/site-frame.cy.js` | 6 checks × 4 pages × 2 widths |

Each component has the happy path and at least two edge cases. Examples: a missing translation, Arabic right to left, a page with no `<header>`, a page that already has the frame, and running the normaliser twice.

## Before the unit is done

The full suite runs once, near the end, with `npm run test:coverage`. Coverage stays at or above 80/80/70/70, and the thresholds are never lowered.
