# Code summary: U6 Government alignment (u6-government-alignment)

The maintainer approved this unit on the local preview on 2026-12-10.

## What was built

### The free Government alignment dashboard (US5.1)

- **Main chart:** one bar per party for session 2013/14, highest share first, equal shares in party-code order. Each bar has the party's full name with its code and the whole percent beside it. All eight match the board:
  - C, KD, L and M 100 % (479 of 479), SD 61 % (265 of 437), S 53 % (236 of 449), MP 52 % (216 of 417), V 37 % (140 of 376).
  - The export's "no party" row is left out. The table under the chart keeps one decimal, with votes with the government and votes counted.
- **Session:** chosen by rule as the newest session with at least 200 counted votes. It is 2013/14, with 479 counted votes; ties on the government side are skipped (2 of 481).
- **Finding:** "In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did", computed: the most-aligned opposition party against the largest opposition party by seats. When they are the same party, it says that party sided with the government most often of the opposition (open point 1).
- **Chart note:** names the session and the government parties from the data, by seat count: "M, L, C and KD".
- **Data date:** 2014-06-25, the last vote of the chosen session. The vote count is in "What this shows".
- **Removed:** the session/term picker and the three key figures, because this is a free board (FR3.1).
- **More charts:** "How has each party's alignment changed term by term?", one line per party across the full-record terms 2002–2006, 2006–2010 and 2010–2014, with a values table. The note names each run of governments: "S alone in 2002–2006; M, L, C and KD in 2006–2014". The later terms (49, 39 and 9 counted votes) are left out (open point 4).
- **More dashboards:** Attendance, Close votes and Parties.
- **Name:** "Government alignment" in all 14 languages, as page title, pageTitle and the dashboards list names (it was "Votes with the government" outside English).
- **Shared view helpers:** `partyName` moved from the Attendance view to `shared.ts`, with new `partyFullName` and `listText`. Attendance only changes its import.

### Data

- `government-alignment.csv` has 8 rows (295 bytes): the chosen session's parties with counts, government flag and seats.
- `government-alignment-terms.csv` (new) has 46 rows (1,585 bytes): every term's counts per party, the full-records flag, and `in_government` and `seats` for the government-change note.
- Both are dated 2014-06-25 in `data-dates.json`.

## Maintainer decisions

- **At plan approval:** all five open points as proposed: the finding's rule, whole percent in bars and finding with one decimal in the table, "L" not "FP/L", only full-record terms in "More charts", and each page explaining its own vote count (479 here, 488 on Close votes).
- **At review:** approved as shown, with these differences from the board:
  - English "100%" rather than "100 %" (the site's English number format);
  - the vote count moved from the date line into "What this shows";
  - the government parties listed by seat count, "M, L, C and KD" (the maintainer chose seat order over the board's "M, C, L and KD").

## Tests

- **Developer, red then green:**
  - Builder: 11 failed, then 55 passed (4 files).
  - Views: failed on import, then 22 passed (3 files, Attendance included because its import changed).
  - Page: 7 failed, then 250 passed (3 files).
  - Unit command: 9 files, 318 passed.
- **After the 14-language rename:** `check:interface-text` passed, and the 4 Government alignment view and page test files passed (27 tests).
- **Checks:** `tsc` (browser and scripts) and ESLint are clean. HTMLHint is clean.
- **Cypress against a fresh build (before the rename in the other 13 languages):**
  - `dashboards-direction-a.cy.js`: 32 of 32 passed.
  - `dashboard-framework.cy.js`: 51 passed, 6 pending, 1 failing. The failure is the known Risk every-page check, until U17.
  - All 8 Government alignment tests pass in every theme, with axe and the 360 px check.

## Deviations and notes

- **Rename in 13 languages done by the conductor:** the developer renamed the page only in English; the plan says all 14. The conductor renamed title, pageTitle and the two dashboards-list names in the other 13 locales, after the build, and re-ran the text check and the page tests.
- **Developer rule slips:** `tests/dashboard-views/attendance-years.test.ts` was run once although not edited; a build log was written to `builds/`, then deleted.
- **Summaries test fixture:** the 2006–2010 fixture term has no counted votes, so the assertion expects only the terms with counted votes.
- **Fixture left out of the commit:** `cypress/fixtures/csv-contracts.json` changes only by its build timestamp, so it is not committed.
- **Translations:** 12 of the 14 languages are drafts that still need a native review.
