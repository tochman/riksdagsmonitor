# Code summary: U11 Ministers (u11-ministers)

The maintainer approved this unit on the local subscriber preview on 2026-12-10 (dashboard and the Camilla Waltersson Grönvall profile, free and subscribed), with no changes.

## What was built

### The Ministers subscriber dashboard (US10.1)

- **Main chart:** one bar per ministry for the year picked: the government bills (the export's `propositions`) it sent to the Riksdag. All 11 ministries are shown, most bills first. 2025: Finance 65, Justice 45, Health and Social Affairs 27, Rural Affairs and Infrastructure 22, Climate and Enterprise 17, Defence 10, Education and Research 10, Foreign Affairs 8, Culture 5, Employment 4, Prime Minister's Office 3, 216 in all. The nine bars the board drew match it.
- **Year picker:** 2025 and 2024, the full years in the ministry export. 2024 has 183 bills (Finance 54, Justice 42, 52 %). No comparison bar: the export starts in September 2023.
- **Summary, finding and four key figures** (216, 65, 45, 24 ministers), each with Copy, plus the citation line with Copy.
- **Drill-down per ministry:** the ministers who held office in it that year, from the role dates, each with "bills as a minister" (every post they have held) and the date they took the post. Each name links to `../profiles/ministers/<person id>.html`; a past minister without a page is plain text. Health and Social Affairs, 2025: Forssmed 30, Tenje 28, Waltersson Grönvall 17, Lann 6. "Open every minister in this ministry" links to the prepared file. The panel has its own loading, failed and empty states.
- **More charts (2), framework views:**
  - "How many bills has each ministry sent since 2015?": one line per ministry, 2015–2025, from the annual documents export, under the names the ministries had then.
  - "Which ministers have put the most bills to the Riksdag?": the current ministers with the most bills as a minister, the tie at tenth included (11 bars, Forssmed and Forssell on 30), and the Prime Minister (563) kept.
- **Removed:** `src/browser/dashboards/ministry-dashboard.ts` with its four charts (risk heat map, influence ranking, productivity, decision impact), and its fixture `tests/fixtures/dashboard-views/ministry-effectiveness.csv`.
- **Page:** new head text (title, description, keywords, JSON-LD), the board's description, the framework section and two "More charts" sections, the Ministers locked-view list, and the related links Committees, Government alignment and Politician. `main.ts` loads the new page entry.

### The minister profiles (US10.2)

- **Free figure:** the minister's bills as a minister, written into `profile-index.csv` from `total_propositions`, replacing U2's placeholder.
- **Subscriber view:** a summary built from the numbers, four key figures (bills as a minister, documents in the last year, days in the current post, bills from the ministry in 2025), the data date and citation, and bars comparing the ministry with the five busiest in 2025, the minister's own marked. Waltersson Grönvall: 17, 8, 355, 27, as on the board.
- **One set of files for all 14 languages:** `profile-view.ts` builds the minister figures in the browser (new `src/browser/profiles/minister-figures.ts`) from `ministers-people.csv`, `ministers-bills.csv` and `data-dates.json`, with all text from locale keys (open point 10, a change to U2's contract).
- **Left out:** the "Bills" tab, because no export lists bill titles per minister. The locked item now reads "Every post they have held".

### Data

- `ministers-bills.csv`: 22 rows, 913 bytes, from `ministry/distribution_ministry_productivity_matrix.csv`. Dated 2025-12-31, rule `newest-full-year`.
- `ministers-history.csv`: 126 rows, 3,950 bytes, from `distribution_annual_committee_documents.csv`. Dated 2025-12-31, rule `newest-full-year`.
- `ministers-people.csv`: 106 rows (one per post), 12,176 bytes, from `view_riksdagen_goverment_role_member_sample.csv`. Dated 2026-08-30, new rule `days-served` (the date the export's days in office run to).
- A bad minister record (empty or malformed person id, unknown ministry) fails the build, naming the person id. Person ids are read as text, so leading zeros are kept.

## Maintainer decisions

- **At plan approval:** all twelve open points as proposed: no comparison against last term; all 11 ministries; picker years 2025 and 2024; "bills as a minister"; propositions as government bills; the drill-down lists that year's ministers; the minister figures dated 30 August 2026; history since 2015; the top-ministers tie included and the Prime Minister kept; profile figures from one file with text keys; no "Bills" tab; the requirement text updated.
- **At review:** approved with no changes.

## Tests

- **Developer, red then green:**
  - Builder module: red recorded, then green; 4 files, 44 passed.
  - Views (main view and the two "More charts"): red recorded, then green.
  - Profile view: red recorded (6 failed of 16), then green.
  - Page and contract tests: red 12 failed, 410 passed; green 425 passed.
  - Unit command (this unit's new and edited test files only): 16 files, 520 passed at the unit checkpoint (2026-12-10). The developer's earlier run during the build reported 18 files, 622 passed; the working tree then held 2 more changed test files.
  - `tsc` (browser and scripts), ESLint on the touched files, HTMLHint on `dashboards/ministers.html` and `check:interface-text` clean.
- **Cypress against a fresh build:**
  - `dashboards-per-chart/ministers.cy.js`: 9 of 9.
  - `all-dashboards.cy.js`: 20 of 20.
  - `profiles.cy.js`: 11 of 11 (a subscriber sees the four figures and the bars, a free visitor the free figure only).
  - `dashboard-framework.cy.js`: 55 passed, 6 pending, 1 failing (the known Risk check, until U17).
- **Not run in this stage:** the full unit suite and coverage, by the project's rule that the full suite runs once at the end of the intent.

## Deviations and notes

- **Edits outside the plan's file list:**
  - `scripts/build-dashboard-summaries/module-api.ts` and `dates.ts` (the `days-served` rule and module registration).
  - `scripts/generate-content-pages/profiles.ts` and its test (the locked list and the U11 free-figure contract; the generator test's index fixture still had U2's placeholder).
  - `src/browser/dashboard-views/summaries/profiles.ts`, `tests/profiles/fixtures.ts`, `tests/dashboard-framework/helpers.ts`.
  - Test fixtures `tests/fixtures/analytics/government-roles.csv`, `ministry-productivity-matrix.csv`, `ministry-productivity-sample.csv`, and `tests/fixtures/public-pages/profiles/profile-index.csv`.
- **New file:** `src/browser/profiles/minister-figures.ts`, split out of `profile-view.ts` to keep that module small.
- **CSV contracts:** `src/browser/cia/csv-contracts.ts` updated for the ministry exports; `cypress/fixtures/csv-contracts.json` regenerated and committed.
- **Translations:** new ministry names (short and long, including the older names in the history chart) and the page and profile keys in all 14 languages; 12 of them are drafts that still need a native review.
- **Requirement text:** FR6.3 and AC1.5.2 now allow the one free figure; US10.1 and US10.2 carry the criteria settled in the review.
