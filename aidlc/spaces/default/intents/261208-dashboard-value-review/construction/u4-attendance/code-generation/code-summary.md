# Code summary: U4 Attendance (u4-attendance)

The maintainer approved this unit on the local preview on 2026-12-09.

## What was built

### Homepage seat diagram (the maintainer's request, 2026-12-09)

- **Cause:** the outer row's top seats sat 2 from the top of the drawing area with a radius of 7.2, so about 5 of each was cut off.
- **Fix:** `VIEW_BOX` in `scripts/generate-homepage/hemicycle.ts` is now `0 -10 820 440`, and nothing else moved. `index.html` was regenerated; only its `viewBox` line changed.
- **Test:** a new test checks that all 349 seats sit fully inside the drawing area.

### The free Attendance dashboard (US3.1)

- **Main chart:** one bar per party for 2025, highest first, with the value beside each bar: S 87, M 87, SD 86, C 84, KD 83, V 82, MP 82, L 81. All eight match the board.
- **Finding:** "Every party was present for at least 81% of the chamber's votes in 2025", computed from the data.
- **Data date:** 2025-12-31 (`newest-full-year`). The board's longer wording about the newest full year is in "What this shows".
- **Removed:** the session picker and the three key figures, because this is a free board (FR3.1).
- **More charts:**
  - "How often was one member present?" is the member lookup. It reads the member risk summary (410 members) and shows attendance in the last year, the same figure as the profile pages.
  - "How has each party's attendance changed since 2002?" is a line per party from 2002 to 2025.
- **More dashboards:** Close votes, Government alignment and Parties.
- **Shared chart part:** a new `valuesBesideBars` option, so a free bar chart can show its values beside the bars.

### Data

- `attendance.csv` (184 rows) comes from `party/distribution_annual_party_votes.csv`. It holds full years only, 2002–2025, and leaves out the no-party row.
- `attendance-members.csv` (410 rows) comes from `risk/view_politician_risk_summary_sample.csv`. 52 rows have no votes; all of them are available substitutes, who have no profile page. The 6 profiles that show 100 % are serving members with votes and no absence, not missing data.
- Attendance no longer reads the per-vote ballot export or the behavioural trends export.

## Maintainer decisions

- **At plan approval:** all four open points as proposed: 2025 per [Q8], the year-by-year line stops at 2025, the pandemic note is a fixed sentence, and the values-beside-bars option.
- **At review:**
  - The dashboard was approved as shown, with three small differences from the board: "87%" against the board's "87 %", a static "Period 2025" line, and the shorter date line.
  - The every-page Cypress check was updated to match the approved boards.
  - The old helpers `partyAttendance` and `memberAttendance` were removed. This is a breaking change for the npm package's `shared/analytics` export.

## Tests

- **Red, then green:**
  - Seat diagram: 1 failed, then 16 passed.
  - Builder modules: 30 failed, then 51 passed.
  - Views and chart option: failed on import and 2 failures, then 30 passed.
  - Page: 7 failed, then 14 passed.
- **All new and edited unit test files:** 444 passed. The `analytics/index.test.ts` edit added 2 more, which passed. `tsc` (browser and scripts) and ESLint are clean. HTMLHint is clean and `check:interface-text` passed.
- **Cypress against a fresh build:**
  - `dashboards-direction-a.cy.js`: 24 of 24 passed.
  - `dashboard-framework.cy.js`: 46 of 47 run passed (6 pending).
    - The one failure is `risk.html`: its old anomaly chart has no values table. Risk is rebuilt in U17.
    - The every-page check also failed on 5 pages from earlier units, which put the summary and key figures above the period picker, and on Seasonal patterns' canvas-free value bars. At the maintainer's request it now expects the approved order when a summary is present, and accepts a page with no canvas.

## Deviations and notes

- **Build interrupted:** the developer's first preview build was interrupted by a status message from the conductor. The conductor then ran the build and both Cypress specs itself.
- **Fixture left out of the commit:** `cypress/fixtures/csv-contracts.json` changes only by its build timestamp, so it is not committed.
- **Translations:** 12 of the 14 languages are drafts that still need a native review, as on earlier units.
