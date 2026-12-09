# Code summary: U5 Close votes (u5-close-votes)

The maintainer approved this unit on the local preview on 2026-12-09.

## What was built

### The free Close votes dashboard (US4.1)

- **Main chart:** the seven closest votes of session 2013/14, smallest margin first, with equal margins newest first. Each bar has its margin beside it and "yes N, no N" under it. All seven match the board:
  - FiU14 1, FiU15 1, TU17 3, CU10 3, FiU16 3, AU5 4, UU20 14.
- **Session:** chosen by rule as the newest session with at least 200 recorded votes. It is 2013/14, with 488 votes; no later session has more than 46. If no session reaches 200, the session with the most votes is used.
- **Finding:** "In 2013/14, two votes were decided by a single vote", computed with plural forms. With no single-vote margin, it names the closest margin instead.
- **Left-out votes:** a vote where fewer than half the seats voted yes or no is left out (open point 1, choice A).
  - The note is computed from the data: "Votes where fewer than half the members voted yes or no are left out (12 this session); the closest, FiU18 (21–18), had 268 members abstaining."
  - The maintainer asked for this rewording at review, replacing the approved fixed sentence "One vote … is left out".
  - The conductor wrote "where fewer than half the members voted yes or no" rather than the proposed "where most members abstained". Only FiU18 had a majority abstaining; the other 11 had 108–140 abstaining, with many absent.
- **Data date:** 2014-06-25, the last vote of the chosen session. The longer wording is in "What this shows".
- **Removed:** the session picker and the three key figures, because this is a free board (FR3.1).
- **More charts:** "How many votes were close in each session?", with one bar per full-records session from 2002/03 to 2013/14. The counts are 10, 14, 21, 23, 50, 89, 108, 173, 12, 7, 7 and 6.
- **More dashboards:** Attendance, Government alignment and Coalitions.
- **Shared value bars:** a new optional `details` text per bar.

### Data

- `close-votes.csv` has 7 rows: the chosen session's closest votes.
- `close-votes-sessions.csv` has 19 rows: every session's votes, close votes (margin under 10), full-records flag, left-out count and closest left-out vote (report, yes, no, abstain).
- Both are dated 2014-06-25.
- `party_abstain_votes` is now a required export column.

## Maintainer decisions

- **At plan approval:** all four open points as proposed: choice A for FiU18, source titles as they are, only full-record sessions in "More charts", and seven bars.
- **At review:** approved as shown, with three differences from the board:
  - the margin beside each bar, with yes and no under it;
  - the site's English date style;
  - 6 close votes for 2013/14, not 7.

  The maintainer also asked for the left-out note to count the left-out votes (see above).

## Tests

- **Developer, red then green:**
  - Builder: 11 failed, then 53 passed.
  - Views and detail option: failed on import and 2 failures, then 27 passed.
  - Page: 7 failed, then 251 passed (3 files).
  - Unit command: 10 files, 331 passed.
- **Note rewording, red then green:** 6 failed, then 45 passed (4 files).
- **Checks:** `tsc` (browser and scripts) and ESLint are clean. HTMLHint is clean and `check:interface-text` passed.
- **Cypress against a fresh build (before the note rewording):**
  - `dashboards-direction-a.cy.js`: 28 of 28 passed.
  - `dashboard-framework.cy.js`: 48 passed, 6 pending, 1 failing. The failure is the known Risk every-page check, until U17.
  - No Cypress test checks the note text, so the rewording was checked by unit tests and the real-data run, without another build.

## Deviations and notes

- **Developer rule slips:** one test edit made with a `python3` script instead of the file tools, and a build stderr log written to `builds/`, then deleted.
- **Unused shared text:** `dashboardFramework.figure.smallestMargin` is no longer used. It was kept because it is shared framework text.
- **Fixture left out of the commit:** `cypress/fixtures/csv-contracts.json` changes only by its build timestamp, so it is not committed.
- **Translations:** 12 of the 14 languages are drafts that still need a native review. The vote titles stay in Swedish in every language.
