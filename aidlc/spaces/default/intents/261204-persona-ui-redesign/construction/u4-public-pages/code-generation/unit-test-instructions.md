# Unit Test Instructions: U4 u4-public-pages

## Command

```
npx vitest run tests/public-pages tests/analytics/records.test.ts tests/generate-news-indexes tests/render-lib.test.ts tests/render-lib-architecture.test.ts tests/generate-political-intelligence.test.ts tests/generate-sitemap-html.test.ts tests/dashboard-csv-integrity.test.js tests/dashboard-pages.test.js tests/design-foundation/footer.test.ts tests/i18n-static-pages.test.ts
```

Run it from the project root. It needs no setup beyond `npm ci`. The generator tests read small fixture CSVs, article files and lesson files from `tests/fixtures/public-pages/`, and the search tests stub `fetch`. The existing news, article, long-page, dashboard-integrity, footer and i18n test files are in the command because this unit changes the behaviour they check.

## Frontend behaviour (Cypress)

```
npm run build
```

```
npx start-server-and-test 'npx vite preview --port 4173' http://localhost:4173 'npx cypress run --spec cypress/e2e/click-paths.cy.js,cypress/e2e/public-pages.cy.js,cypress/e2e/homepage.cy.js,cypress/e2e/news-page.cy.js,cypress/e2e/frame.cy.js'
```

The build runs the full prebuild chain (over 15 minutes). If `start-server-and-test` is not installed, start `npx vite preview --port 4173` in one terminal and run the `npx cypress run --spec …` part in another.

## Lighthouse (AC1.7.1)

With `npx vite preview --port 4173` running, for each of `/`, `/news/`, one article, `/learn/` and `/privacy.html`:

```
npx --yes lighthouse@12 http://localhost:4173/ --form-factor=mobile --only-categories=performance,accessibility --budget-path=budget.json --output=json --quiet --chrome-flags=--headless
```

Record each page's performance and accessibility scores (target 90 or more) and any budget overrun.

## Separate checks

- `npx tsc -p tsconfig.browser.json --noEmit`
- `npx tsc -p tsconfig.scripts.json --noEmit`
- `npx eslint scripts/generate-homepage scripts/generate-homepage.ts scripts/generate-content-pages scripts/generate-content-pages.ts scripts/generate-learn scripts/generate-learn.ts scripts/generate-news-indexes scripts/render-lib src/browser/home src/browser/news tests/public-pages`
- `npm run check:interface-text` (build mode, expected to pass)

## Expected tests

| File | Tests (about) | What it covers |
|---|---|---|
| `seats.test.ts` | 5 | seats per party, independents, vacant, total 349 (AC2.2.3) |
| `hemicycle.test.ts` | 5 | 349 seats, party order, vacant grey, text alternative (AC2.2.1, AC2.2.2) |
| `learn-content.test.ts` | 6 | five lessons per language, required titles, votes in this term, discussion questions (AC9.1.1, AC9.1.2, AC9.2.1, AC9.2.2) |
| `this-week.test.ts` | 5 | last seven days, newest first, recess fallback, per language (AC2.1.1, AC2.1.3) |
| `article-votes.test.ts` | 5 | yes/no/abstain per party, unknown id fails, no section without votes (AC3.3.2) |
| `open-data.test.ts` | 4 | CSV list with size and link, missing folder fails (AC2.4.1) |
| `homepage-render.test.ts` | 7 | section order, headings, no audience headings, links (AC2.1.1, AC2.1.2, AC2.3.2, AC2.5.1) |
| `news-list.test.ts` | 6 | item fields, newest first, kind counts, empty-state counts, clear search (AC3.1.1–AC3.1.3, AC3.2.1, AC3.2.2) |
| `article-layout.test.ts` | 5 | order of parts, vote table as text, dashboard default (AC3.3.1, AC3.3.2) |
| `long-text-pages.test.ts` | 4 | heading, contents list, long-text class, no inline width (AC6.1.1) |
| `privacy.test.ts` | 4 | what, why, how long; footer link (AC8.10.1) |
| `learn-render.test.ts` | 5 | index for en/sv, empty state, lesson page vote and questions (AC9.1.1, AC9.2.1, AC9.2.2, AC9.3.1) |
| `home-search.test.ts` | 6 | lazy fetch, results per kind, no match, fetch failure (AC2.4.2, AC2.4.3) |
| `article-language.test.ts` | 4 | note shown, hidden on match, unknown language (AC3.2.3) |
| `cypress/e2e/click-paths.cy.js` | 5 | article ≤ 2, CSV ≤ 3, lesson ≤ 2 by two routes (AC2.3.1, AC2.4.1, AC2.5.1) |
| `cypress/e2e/public-pages.cy.js` | 9 | seats, kind filter, empty states, language note, 360 px, panels stack, axe, signed out (AC2.2.1, AC2.2.3, AC3.1.2, AC3.2.1–AC3.2.3, AC9.3.1, AC1.7.2, AC1.7.3, AC8.9.1) |

## Coverage

The project floor (lines 80 / statements 80 / functions 70 / branches 70) is checked on the full suite by Build and Test. This unit targets at least 90% lines and 80% branches on `scripts/generate-homepage/**`, `scripts/generate-content-pages/**`, `scripts/generate-learn/**`, `src/browser/home/**` and `src/browser/news/**`.

## Mocking and test data

- `fetch` is stubbed per test for `data/search-index.json`.
- Generators take their input folders as parameters; tests point them at `tests/fixtures/public-pages/` (party summary, ballot party rows, articles, lessons, CSV folder) and write to a temporary directory.
- "Today" is passed in as a parameter (or set with fake timers) so the seven-day window and the current term are fixed in tests.
