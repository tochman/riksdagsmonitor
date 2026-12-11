# Code summary: U7 Committee workload (u7-committee-workload)

The maintainer approved this unit on the local preview on 2026-12-10.

## What was built

### The free Committee workload dashboard (US6.1)

- **Main chart:** one bar per standing committee for 2025, the newest full year, most reports first and equal counts in committee-code order, the value beside each bar. All fifteen match the board:
  - KU 37, JuU 32, SoU 30, FiU 29, MJU 29, UbU 27, SkU 24, CU 23, NU 21, SfU 18, TU 17, UU 16, FöU 12, AU 10, KrU 10.
  - Labels are the committee's name with its code, through U10's `committeeLabel`. The joint UFöU (3 reports) is left out. The values table under the chart gives each committee's reports.
- **Year:** chosen by rule as the newest full year; 2026 (partial, to 28 May) is passed over.
- **Finding:** "The Committee on the Constitution delivered the most reports in 2025: 37", computed with the committee's formal name (new `formalNames` keys in all 14 languages). A tie names the committee first by code.
- **Chart note:** "Committee reports published in 2025, per committee, as recorded in the CIA committee decisions export." It adds that the data date is the newest report of 2025, the newest full year, and that 2026 is not complete yet.
- **Data date:** 2025-12-29, the newest report of 2025, rule `newest-record` (was 2025-12-31 by `newest-full-year`), source `view_riksdagen_committee_decisions.csv`.
- **Removed:** the year picker and the two key figures, because this is a free board (FR3.1).
- **More charts:** "How much does each committee receive, and deliver?", with the board's line. One bar per standing committee of documents received, most first, each with "N reports delivered" under it; a year picker in this section only, 2025 back to 2000; a three-column table. Law (LU) and Housing (BoU) appear in the years they existed (to 2006).
- **More dashboards:** Committees, Attendance and Close votes.
- **TU name:** "Transport and Communications" in 13 languages; Swedish keeps "Trafikutskottet", already the official name. This also changes the TU label on the Committees page.

### Data

- `committee-workload.csv` is unchanged (435 rows, 6,684 bytes). Only its date and rule in `data-dates.json` change.
- The builder now checks both exports' columns with `requireColumns`.

## Maintainer decisions

- **At plan approval:** all six open points as proposed: the board's figures with "published in 2025", the data date 29 December 2025, the formal name in the finding, the 15 standing committees with TU renamed, received bars with delivered details and a year picker in "More charts" only, and "as recorded in the export".
- **At review:** approved as shown, with these differences from the board:
  - the date line reads "Data as of December 29, 2025.", and the board's "(2026 data runs to 28 May)" became "(2026 is not complete yet)" in the note, because the prepared file holds no 2026 date;
  - TU renamed in 13 languages, Swedish unchanged, also on the Committees page.

## Tests

- **Developer, red then green:**
  - Builder and dates: 3 failed, then 22 passed (3 files).
  - Views: failed on import, then 14 passed (2 files).
  - Page: 7 failed, then green with the page entry, `dashboard-pages.test.js` and the two Committees test files.
  - Unit command: 10 files, 308 passed.
- **Checks:** `tsc` (browser and scripts) and ESLint are clean. HTMLHint is clean and `check:interface-text` passed.
- **Cypress against a fresh build:**
  - `dashboards-direction-a.cy.js`: 36 of 36 passed, with axe in light and dark and the 360 px check.
  - `dashboard-framework.cy.js`: 54 passed, 6 pending, 1 failing. The failure is the known Risk every-page check, until U17.

## Deviations and notes

- **Two Committees test files edited:** `tests/dashboard-views/committees.test.ts` and `committees-more-charts.test.ts`, TU label only, because the rename broke them. They were not in the plan's file list; both were run by name.
- **`dashboard-pages.test.js`:** its "static lead under the heading" cases no longer apply now that all four free pages are on their boards. They were replaced by a check that each page has no lead and is on its board.
- **Page head text:** the meta description and JSON-LD are English only, as on U6.
- **Fixture left out of the commit:** `cypress/fixtures/csv-contracts.json` changes only by its build timestamp, so it is not committed.
- **Translations:** 12 of the 14 languages are drafts that still need a native review.
