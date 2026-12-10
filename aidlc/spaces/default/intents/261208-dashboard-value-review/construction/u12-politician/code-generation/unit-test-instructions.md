# Unit test instructions: U12 Politician (u12-politician)

## Framework and setup

- **Vitest 5** with happy-dom, the `forks` pool, `maxWorkers: 1`, and mocks reset per test (`vitest.config.js`, unchanged). No new dependency.
- **Cypress 16** against `vite preview` on port 4173 after `npm run build`.
- **Type check:** `npx tsc --noEmit -p tsconfig.browser.json` and `npx tsc --noEmit -p tsconfig.scripts.json`.

## Run this unit's tests

Baseline, on the unchanged tree:

```bash
npx vitest run tests/dashboard-views/existing.test.ts tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/dashboard-pages.test.js tests/dashboard-framework/chart-globals.test.ts tests/profiles/profile-view.test.ts
```

plus the existing Attendance lookup and Parties view test files.

This unit's Vitest files are only the files it adds or edits (the project's hard rule). The checkpoint picks them from the working tree:

```bash
files=$(git ls-files --modified --others --exclude-standard -- 'tests/*.test.ts' 'tests/*.test.js'); test -n "$files" && npx vitest run $files
```

The planned list is:

- `tests/dashboard-summaries/politician-module.test.ts`
- `tests/dashboard-summaries/data-builder.test.ts`
- `tests/dashboard-summaries/build-script.test.ts`
- `tests/dashboard-views/politician.test.ts`
- `tests/dashboard-views/politician-more-charts.test.ts`
- `tests/dashboard-views/politician-page-entry.test.ts`
- `tests/dashboard-views/existing.test.ts`
- `tests/profiles/profile-view.test.ts` (member figures)
- the Attendance lookup and Parties view tests (profile links)
- `tests/generate-content-pages/profiles.test.ts` (member locked list)
- `tests/public-pages/politician-page.test.ts`
- `tests/dashboard-pages.test.js`
- `tests/dashboard-csv-integrity.test.js`
- `tests/dashboard-cia-data-absolute-paths.test.ts`
- `tests/dashboard-framework/chart-globals.test.ts`
- `tests/dashboards/no-invented-values.test.ts`
- any other test file edited only to drop its reference to the deleted module

Interface texts:

```bash
npm run check:interface-text
```

The Politician Cypress tests, after `npm run build`, with the preview running on port 4173:

```bash
npx cypress run --spec cypress/e2e/dashboards-per-chart/politician.cy.js,cypress/e2e/dashboard-framework.cy.js,cypress/e2e/all-dashboards.cy.js,cypress/e2e/profiles.cy.js
```

Never run the full suite during the unit. It runs once, at the end of the intent.

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Build and Test checks it on the full suite, and it is never lowered.
- **New and changed files:** the builder module, the summary sources, the four views, `member-figures.ts` and the changed profile view reach the floor through their own tests.

## Mocking and stubbing

- **Views:** tested with fixture tables passed straight to `prepare` and `build`. No fetch is needed.
- **Failed loads:** a rejected table load is checked to give the framework's failed state, for the main chart, the drill-down panel and the profile figures.
- **Builder:** temporary directories with small CSV fixtures that use the exports' real headers, as `ministers-module.test.ts` does.
- **Profile view:** `fetch` is stubbed; the test checks that no request goes to the old per-member JSON path and that the members' file is asked for only after the subscriber gate.
- **Page test:** parses `politician-dashboard.html` with happy-dom's `DOMParser`.
- **Page entry:** the framework's mount functions are mocked, and the test checks which views are mounted where.

## Test data

- **Politician export:** fixture rows including serving and former members, a member with no party (`-`), a person id with leading zeros, equal document counts for the tie break, and a bad record (empty person id, a member listed twice).
- **Member risk summary:** fixture rows including a member with fewer than 971 votes, a serving member who is missing from it, and a non-zero `annual_rebel_rate`; its `documents_last_year` column holds zeros so a test can show it is not read.
- **Attendance:** fixture party and chamber rows for 2025.
- **Profile index:** a member with a profile and a former member without one, for the Attendance and Parties links.
- **Real data:** the run against the real data (Step 4) is a check of the figures, not a test fixture.
