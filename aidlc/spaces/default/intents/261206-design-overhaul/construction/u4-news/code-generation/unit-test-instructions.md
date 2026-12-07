# Unit Test Instructions: U4 u4-news

How to run U4's tests. Standard strategy: 6–7 tests per component, plus a Cypress check on the rendered news pages.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once.
- For the Cypress check: regenerate as in plan Step 12, `npx vite build`, then `npx vite preview --port 4173` in a second terminal.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/article-layout.test.ts tests/public-pages/article-votes.test.ts tests/public-pages/article-language.test.ts tests/public-pages/news-list.test.ts tests/public-pages/news-styles.test.ts tests/article-pipeline.test.ts tests/generate-news-indexes tests/design-foundation/normalize-older-news.test.ts
```

Before Step 9 creates `news-styles.test.ts`, run the same command without it.

## Shared-renderer check (Step 6)

```bash
npx vitest run tests/public-pages/learn-render.test.ts tests/public-pages/homepage-render.test.ts
```

## Rendered check (Steps 13–15)

```bash
npx cypress run --spec "cypress/e2e/news-direction-a.cy.js"
```

## Regression checks (Step 15)

```bash
npx cypress run --spec "cypress/e2e/news-page.cy.js"
npx cypress run --spec "cypress/e2e/news-articles.cy.js"
```

Run the two specs one at a time: run together, Cypress crashed in `news-page.cy.js` during U2 with a runner error.

## Tests by component

| Component | File | Tests |
|---|---|---|
| Article reading column | `tests/public-pages/article-layout.test.ts` | 7 new |
| Vote table | `tests/public-pages/article-votes.test.ts` | 7 new |
| News list | `tests/public-pages/news-list.test.ts` | 6 new |
| News and article styles | `tests/public-pages/news-styles.test.ts` | 6 |
| Older page bodies unchanged | `tests/design-foundation/normalize-older-news.test.ts` | existing |
| Rendered pages | `cypress/e2e/news-direction-a.cy.js` | 7 checks × 3 pages × 2 widths × 2 themes |

Each component has the happy path and at least two edge cases: a Swedish article, an article without votes, an unknown vote id, an older page with a bare table, phone width.

## Mocking and test data

- Use the fixtures in `tests/fixtures/public-pages/` (`news/`, `ballot-party-rows.csv`, `ballot-old-term.csv`) through `tests/public-pages/fixtures.ts`.
- `renderArticleHtml` writes the current time into the modified date. Tests compare visible text and structure, never whole-file bytes, so the time does not matter.
- No network mocking is needed.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
