# Code summary: U9 Coalitions (u9-coalitions)

The maintainer approved this unit on the local subscriber preview on 2026-12-10, and asked for one change to the blocs chart, made after the review (see below).

## What was built

### The Coalitions subscriber dashboard (US8.1)

- **Main chart:** one bar per party pair, the top 10 of the 28 real pairs: the share of shared votes where both parties voted the same way, over all years. All ten match the board: KD and M 84 %, L and M 84 %, KD and L 84 %, C and L 77 %, C and KD 76 %, C and M 74 %, MP and S 70 %, MP and V 69 %, S and V 64 %, KD and SD 60 %. The share comes from the counts (agreed / shared), not the export's rounded rate. "No party" rows are left out.
- **No period picker and no comparison bar**, as drawn: the pairs export adds up all years and has no date.
- **Summary, finding and four key figures:**
  - 84 % for the closest pair.
  - 70 % for the closest pair on the left.
  - 60 % for the closest pair with SD.
  - 10,790 votes compared, with SD pairs' 7,522 named in the label.
  - Each has a Copy button; the citation line has one too.
  - Summary sentence 2 is worded so it reads in every language: "the closest partner of the Greens is the Social Democrats, ahead of the Left Party".
- **Drill-down:** per pair, the over-all-years counts and the session 2013/14 named side by side (R-03).
  - It shows up to 5 votes where the pair split in 2013/14, newest first, each with its report and each party's side, linked to the vote on data.riksdagen.se.
  - The six Alliance pairs never split in 2013/14 (479 of 479 votes alike). They get the empty state with the reason and their newest split in the records: the C pairs on 26 February 2025 (TU6), and KD and M on 21 April 2021 (FiU49).
  - "Open every vote where this pair split" links to the prepared splits file.
- **More charts (2), framework views:**
  - "Which parties vote alike, in every pair?": all 28 pairs as bars with a values table. The framework has no grid chart.
  - "Which blocs hold together?": per session 2002/03–2013/14, the average agreement between each pair of parties on the same side, for the government and for the opposition, with the government on each vote's date. 2002/03–2005/06 has no government line (S governed alone).
- **Removed:**
  - `src/browser/dashboards/coalition-dashboard.ts` with its five charts (network, voting anomaly scatter with its fixed invented date, heat map, behavioural patterns, decision trends), and `tests/coalition-dashboard.test.js`.
  - The unused `scripts/coalition-dashboard.ts` and its folder, with their configuration entries.
  - The old Coalitions chart styles.
- **Page:** new head text, the board's description, the framework section, two "More charts" sections inside `#coalition-dashboard`, the Coalitions locked-view list, and the related links Parties, Government alignment and Close votes. `main.ts` loads the framework page entry.

### Data

- `coalitions-pairs.csv`: 28 rows, 701 bytes, from `party/distribution_coalition_alignment.csv`. Dated 2026-06-30, rule `export-refreshed`.
- `coalitions-splits.csv`: 4,576 rows, 555 KB, from the vote-by-vote ballot export (14 MB, read only at build time). It holds every split in session 2013/14 (481 votes, newest 2014-06-25) plus each pair's newest split in the records. Dated 2014-06-25, rule `newest-record`.
- `coalitions-blocs.csv`: 20 rows, 933 bytes; pooled pair agreement per session and side. Dated 2014-06-25, rule `newest-record`.
- **2013/14 splits:** MP–S 147, MP–V 78, S–V 113, KD–SD 172, the Alliance pairs 0, as in the research.

## Maintainer decisions

- **At plan approval:** all eight open points as proposed:
  - keep 2013/14 with the empty state;
  - bars for every pair;
  - each pair's own vote count and 28 pairs;
  - blocs per session;
  - the export-refreshed date;
  - no comparison bar;
  - the file link;
  - deleting the unused script.
- **At review:** approved, with the blocs chart changed from "every party on the side voted alike", which gave about 100 % against 1–7 %, to the average agreement between each pair of parties on the same side.
  - Government: 100 % in every session (99.9 % in 2011/12).
  - Opposition: 53–55 % in 2002–06, rising from 54 % to 78 % in 2006–10, and 45–48 % from 2010.
  - The blocs table headings now read "Agreement among government parties" and "Agreement among opposition parties".

## Tests

- **Developer, red then green:**
  - Builder: 3 files, 33 passed.
  - Views: 51 passed.
  - Page: 11 of 405 failed, then 503 passed.
  - Unit command with the direction-a test: 14 files, 578 passed.
  - `tsc`, ESLint, HTMLHint and `check:interface-text` clean.
- **Cypress against a fresh build:**
  - `coalitions.cy.js`: 10 of 10 (0 of 10 red on the old build).
  - `all-dashboards.cy.js`: 37 of 37.
  - `dashboard-framework.cy.js`: 55 passed, 6 pending, 1 failing (the known Risk check, until U17).
- **Blocs change after the review:**
  - Red: 2 failed, 14 passed. Green: 16 passed.
  - Heading change: red 1 failed, then green.
  - Unit command: 13 files, 484 passed. `tsc`, ESLint and `check:interface-text` clean.
  - Cypress was not re-run for this change; its Coalitions checks only check that the blocs chart draws.

## Deviations and notes

- **Shared rule exported:** `majority` and `Side` are now exported from `src/browser/shared/analytics/alignment.ts`, so the builder reuses the same yes/no rule.
- **Splits file:**
  - It keeps every split of the session, not just 5, so the "every vote" link lists them all.
  - Its `vote_id` is the ballot id.
  - `sub_title` and `embedded_id_issue` are not read; the item title is the report title, as on Close votes.
- **Data reads:** the main view also reads the blocs file, to name the drill-down's session.
- **Dates:** written English-style ("April 21, 2021"). The data-date line is the framework's own; the "no date column" note is in the explainer.
- **Old locale keys:** `dashboards.coalitions.*` are kept, as in U8 and U10; only `page_title` changed.
- **Markup and styles:** `#coalition-dashboard` lost its `dashboard-container` class, as `#party-dashboard` did. The old chart styles were removed from `styles/foundation/dashboard.css`, with a check in `dashboard-styles.test.ts`.
- **CSV contracts:**
  - The momentum and alignment contracts moved to `cia-hub`, which still reads them.
  - The three read only by the old module were removed.
  - New `coalitions` contracts cover the ballot and government-roles exports.
  - `cypress/fixtures/csv-contracts.json` was regenerated and is committed.
- **Edits outside the plan's file list:**
  - `tests/dashboard-framework/helpers.ts` (fixture copier).
  - The Coalitions entry in `tests/public-pages/dashboard-pages-hooks.json`, re-recorded with its reason.
  - An extra check in `all-dashboards.cy.js` that the page draws its ten bars.
- **Not changed:** `cia-data/data-manifest.json` still names `scripts/coalition-dashboard.js`. U8 left the same kind of entry for Parties.
- **Translations:** 12 of the 14 languages are drafts that still need a native review.
