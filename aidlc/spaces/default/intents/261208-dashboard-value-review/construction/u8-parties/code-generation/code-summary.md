# Code summary: U8 Parties (u8-parties)

The maintainer approved this unit on the local preview, free and subscribed, on 2026-12-10.

## What was built

### The Parties subscriber dashboard (US7.1)

- **Main chart:** one bar per party for the picked year, the share of votes it was on the winning side of, with a thin bar for the same year of the last term. Highest share first; equal shares larger party (by seats) first, then party code (maintainer, at review). Labels are full names with codes. All eight match the board:
  - 2025: M 99.1, L 99.1, KD 98.9, SD 74.1, S 52.4, C 52.2, V 44.7, MP 35.8.
  - 2021: M 55.7, L 68.2, KD 51.3, SD 47.4, S 90.5, C 73.1, V 66.2, MP 90.3.
- **Year picker:** "Year", the three newest full years (2025, 2024, 2023), each compared with the year four years before. 2026 (part year) is left out.
- **Summary and finding:** built from the numbers, including the government parties of the comparison year from the minister roles.
- **Key figures:** top share 99 % (the Moderates, the largest of the tied parties), 452 votes held, the largest fall MP −54 percentage points, chamber presence 85 %. Each has a Copy button; the citation line has one too.
- **Drill-down:** per party, "N members, current and former, have voted against the party line at least once." (M 195, KD 72, L 84, SD 97, S 341, C 79, V 84, MP 90), then the top 3 members by all-time votes against the party, with "former member, no profile" when there is no profile page. Names are plain text (AC7.1.4). The panel says "All-time totals from the voting anomaly export, which gives no date." The link goes to `/politician-dashboard.html`.
- **More charts (3), framework views:** "How has each party done since 2002?" (lines), "How often is each party present?" (lines, from `attendance.csv`), "Who is gaining ground?" (2022 → 2025, KD +42.5 … MP −38.4).
- **Removed:** the old module `src/browser/dashboards/party-dashboard.ts` with its four charts (effectiveness trends, party comparison, coalition alignment, momentum) and `tests/party-dashboard.test.js`; the "Votes recorded per party" view.
- **Page:** new head text, description, framework section, three "More charts" sections inside `#party-dashboard`, the Parties-specific locked-view list, and the related links Coalitions, Government alignment and Politician. `main.ts` loads the framework page entry.

### Data

- `parties-performance.csv` (184 rows, 7,597 bytes): year, party, votes held, votes won, winning share, participation, member votes, members, in government. Dated 2025-12-31, rule `newest-full-year`.
- `parties-rebels.csv` (32 rows, 1,258 bytes): a count row and the top members per party, with the profile flag. Dated by the source export's last refresh in the repository, new rule `export-refreshed`.
- Sources: `party/view_riksdagen_party_longitudinal_performance_sample.csv`, `voting/view_riksdagen_voting_anomaly_detection_sample.csv`, the government roles export and the profile index.

## Maintainer decisions

- **At plan approval:** all six open points as proposed (all-time drill-down counts, top 3 members, government parties from the roles, the seat tie-break in the figure, all three "More charts" with 2022–2025, the board's wording).
- **At review:** approved as shown, and asked for tied bars to be ordered larger party first (M before L), as on the board. Differences accepted: the comparison label "2021 (last term): 56%" instead of "was 56 %"; the fall "−54" with "percentage points" in the label; the drill-down link says "Politician dashboard" in English and the site's hub name in the other 13 languages.

## Tests

- **Developer, red then green:** builder 3 files then 32 passed; views 23 passed; page 7 of 11 failed then 14 passed; unit command over 13 new and edited files, 521 passed. `tsc`, ESLint, HTMLHint and `check:interface-text` clean.
- **Cypress against a fresh build:** `parties.cy.js` 10 of 10; `all-dashboards.cy.js` 53 of 53; `dashboard-framework.cy.js` 55 passed, 6 pending, 1 failing (the known Risk check, until U17).
- **Conductor:** `dashboards-direction-a.cy.js` still expected a canvas on Parties; it now expects the eight value bars, and its CIA file list names the two new files. Run against the build: 36 of 36.
- **Tie order at review:** `tests/dashboard-views/parties.test.ts` updated for M before L, 14 of 14 passed; ESLint and `tsc` clean. Cypress was not re-run for this order change; its Parties checks do not depend on bar order.

## Deviations and notes

- **CSV contracts:** the five old Parties contracts were moved to the dashboards that still read those files (cia-hub, coalitions, election-cycle); two new `parties` contracts cover the builder's exports. `tests/cia-csv-contracts.test.ts` and `tests/public-pages/dashboard-access-policy.test.ts` were not run, as unedited files.
- **Head text:** the JSON-LD Dataset keeps `isAccessibleForFree: true`, as before.
- **Old locale keys:** `dashboards.parties.*` are kept, as U10 did; only `page_title` changed.
- **Sources module:** the Parties sources live in `summaries/parties.ts` (the U10 pattern).
- **Fixture left out of the commit:** if `cypress/fixtures/csv-contracts.json` changes only by its build timestamp, it is not committed; here it was regenerated for the contract changes and is committed.
- **Translations:** 12 of the 14 languages are drafts that still need a native review.
