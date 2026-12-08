# Unit Test Instructions: U5 u5-dashboards

## Command

```
npx vitest run tests/dashboard-framework tests/dashboard-views tests/dashboard-pages.test.js tests/design-foundation/tokens.test.ts tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/party-dashboard.test.js tests/committees-dashboard.test.js tests/dashboard-csv-integrity.test.js tests/dashboard-bundle-integrity.test.ts tests/i18n-static-pages.test.ts tests/generate-sitemap.test.ts
```

Run it from the project root. It needs no setup beyond `npm ci`. The new tests read small fixture CSVs from `tests/fixtures/dashboard-views/` (and U3's fixtures in `tests/fixtures/analytics/`) and stub `fetch` and Chart.js. The command also runs the existing dashboard, page, i18n and sitemap tests, because this unit changes what they check.

## Frontend behaviour (Cypress)

```
npm run build
```

```
npx start-server-and-test 'npx vite preview --port 4173' http://localhost:4173 'npx cypress run --spec cypress/e2e/dashboard-framework.cy.js,cypress/e2e/dashboard-page.cy.js,cypress/e2e/dashboards.cy.js,cypress/e2e/all-dashboards.cy.js,cypress/e2e/politician-dashboard.cy.js,cypress/e2e/dashboards-no-scroll.cy.js'
```

The build runs the full prebuild chain, which takes over 15 minutes. If `start-server-and-test` is not installed, start `npx vite preview --port 4173` in one terminal and run the `npx cypress run --spec …` part in another.

## Lighthouse (AC1.7.1)

With `npx vite preview --port 4173` running, run this for `/dashboard/`, `/dashboards/parties.html` and `/dashboards/government-alignment.html`:

```
npx --yes lighthouse@12 http://localhost:4173/dashboard/ --form-factor=mobile --only-categories=performance,accessibility --output=json --quiet --chrome-flags=--headless
```

For each page, record the performance and accessibility scores (target 90 or more). Lighthouse 12 has no budget audits, so compare the report's timings and transfer sizes with `budget.json` by hand.

## Separate checks

- `npx tsc -p tsconfig.browser.json --noEmit`
- `npx tsc -p tsconfig.scripts.json --noEmit`
- `npx eslint src/browser/dashboard-framework src/browser/dashboard-views src/browser/dashboards src/browser/shared/chart-factory.ts tests/dashboard-framework tests/dashboard-views`
- `npm run check:interface-text` (build mode, expected to pass)

## Expected tests

| File | Tests (about) | What it covers |
|---|---|---|
| `dashboard-framework/load.test.ts` | 6 | parse, empty file, failed fetch named and logged, several CSVs, download path (AC4.3.1, AC4.4.2) |
| `dashboard-framework/model.test.ts` | 7 | finding and fallback, figure change with and without an earlier period, empty result (AC4.1.1, AC4.4.1) |
| `dashboard-framework/periods.test.ts` | 5 | term, session and year options, `?period=` parsing, single period (AC4.1.2) |
| `dashboard-framework/chart-table.test.ts` | 6 | every value of line and bar charts in the table, several series, labels (AC4.2.1) |
| `dashboard-framework/patterns.test.ts` | 5 | a distinct dash and point style per series, direct labels (AC4.2.2) |
| `dashboard-framework/render.test.ts` | 8 | order, period change re-renders all parts, download link, missing data, load failure and Try again, no canvas when failed (AC4.1.1, AC4.1.2, AC4.3.1, AC4.4.1, AC4.4.2) |
| `dashboard-framework/secondary-charts.test.ts` | 5 | `createChart` values table and patterns, `d3ValuesTable` (AC4.2.1, AC4.2.2) |
| `dashboard-views/government-alignment.test.ts` | 6 | shares match U3's fixture for session and term, highest and lowest figures, empty (AC5.1.1, AC5.1.2) |
| `dashboard-views/close-votes.test.ts` | 6 | smallest margin first, yes/no/margin, article link or Riksdagen link (AC5.2.1, AC5.2.2) |
| `dashboard-views/attendance.test.ts` | 6 | percentage by party, member lookup, no votes shown as "no recorded votes" not 0% (AC5.3.1, AC5.3.2) |
| `dashboard-views/committee-workload.test.ts` | 5 | received and reported per committee per year, year options, empty (AC5.4.1) |
| `dashboard-views/existing.test.ts` | 55 | 11 view definitions × about 5 cases each: finding, figures, table, CSV path, empty (AC4.1.1, AC4.2.1, AC4.3.1, AC4.4.1) |
| `dashboard-pages.test.js` (extended) | +10 | the four new pages and every page with `main.rm-page--dashboard`, the framework container first and no sign-in (AC5.4.2, AC8.9.1) |
| `cypress/e2e/dashboard-framework.cy.js` | about 25 | all 15 pages: section order, CSV link 200, a values table for every chart, axe, 360 px; the new views' interactions; failure and empty states via intercepts (AC4.1–AC4.4, AC5.1–AC5.4, AC1.7.2, AC1.7.3) |

## Coverage

The project floor of lines 80, statements 80, functions 70 and branches 70 applies to the whole project. Build and Test checks it on the full suite. Do not change the thresholds or the exclusion list in `vitest.config.js`.

This unit's own target is at least 90% lines and 80% branches on `src/browser/dashboard-framework/**` and `src/browser/dashboard-views/**`. Check it with a separate diagnostic run:

```
npx vitest run tests/dashboard-framework tests/dashboard-views --coverage --coverage.include='src/browser/dashboard-framework/**' --coverage.include='src/browser/dashboard-views/**'
```

A non-zero exit from this run that comes only from the project-wide thresholds, with every test passing, is not a failed test. Record it with the results.

## Mocking and test data

- `fetch` is stubbed per test. A failed CSV is a rejected promise or a 500 response, and an empty CSV is a header line only.
- Chart.js is replaced by a stub that records the config it was given, so tests check the datasets, patterns and labels without a canvas.
- The fixture CSVs in `tests/fixtures/dashboard-views/` are small extracts with known totals. The alignment view reuses U3's `tests/fixtures/analytics/` fixture, so AC5.1.2's expected values come from one source.
- "Today" and the period are passed in as parameters, so session and term boundaries are fixed in tests.
