# Code summary: U12 Politician (u12-politician)

The maintainer approved this unit on the local subscriber preview on 2026-12-11 (the dashboard and the Ulrika Liljeberg member profile, free and subscribed), with no changes.

## What was built

### The Politician subscriber dashboard (US11.1)

- **Main chart:** the ten serving members highest on the picked measure, most first, ties in name order, the value beside each bar, labelled "<name> (<party>)", a member with no party as "(independent)". Documents: 205, 192, 184, 150, 139, 136, 127, 104, 103, 101, as on the board (Sten Bergheden (M) first).
- **Measure switch:** Documents (default), Votes cast, Absence, on the framework's period control. Absence is led by Jimmie Åkesson (SD), 79.6 %. No comparison bar.
- **Summary, finding and four key figures:**
  - "68 of 349 members wrote half of them, and the typical member wrote 22"; six of the ten most active writers are MP members (the board says five).
  - The finding: "Ten members wrote 14 % of the Riksdag's documents last year" (1,441 of 9,978; the board's "one in seven" is the same share). The approved plan said 15 % (1,541), an arithmetic error in the plan; the built figure is computed from the data.
  - Key figures 22, 68, 10 and 349, each with Copy; the citation line has Copy too.
- **Drill-down per member:** documents last year, documents in all, absent from votes in the last year, votes in the last year, and "Open this member's profile". Votes and absence come from the member risk summary; the 18 serving members not in it show "n/a" with the reason. The panel has its own loading, failed and empty states.
- **More charts (3), framework views:** members by documents last year in bands (0, 1–9, 10–24, 25–49, 50–99, 100+); "Look up a member", a name field with suggestions whose match links to the profile; members by years in the Riksdag (0–3, 4–7, 8–11, 12–15, 16+).
- **Removed:** `src/browser/dashboards/politician-dashboard.ts` with its four top-10 lists, career trajectory, bubble and Chart.js experience charts; the "Members per risk level" framework view; the "Work In Progress - Demo Data" banner; `cypress/e2e/politician-dashboard.cy.js` and the fixture `tests/fixtures/dashboard-views/politician-risk.csv`.
- **Page:** `politician-dashboard.html` keeps its address. New head text (title, description, keywords, og/twitter, JSON-LD), the board's description, the framework section and three "More charts" sections, the Politician locked-view list, and the related links Parties, Risk and Ministers. `main.ts` loads the new page entry.

### The member profiles (US11.2)

- **Free figure:** attendance in the last year, unchanged from U2.
- **Subscriber view:** a summary, four key figures (votes present for, the rate of votes against the party line in the last year, the member's own votes in the last year, documents last year against the typical member's 22), and bars comparing the member's attendance with the party's and the chamber's in 2025. Liljeberg: 85 % present, 0.2 % against the party line, 971 votes, 30 documents; Centre Party 84 %.
- **One set of files for all 14 languages:** `member-figures.ts` builds the figures in the browser from `politician-members.csv` and `attendance.csv`, with text from locale keys. `profile-view.ts` no longer asks for `/cia-data/summaries/people/members/<id>.json`.
- **Left out:** the "Votes against the party" tab; the locked item reads "How often they vote against the party line". The Votes tab still reads the server-checked members' file for subscribers only.

### Member names elsewhere (AC11.2.5)

- The Attendance lookup's result and the Parties "voted against the party" drill-down link to the member's profile when one exists (`../profiles/members/<id>.html`); a former member stays plain text, marked "former member, no profile".

### Data

- `politician-members.csv`: 349 rows, 26,254 bytes, from `view_riksdagen_politician_sample.csv` (documents, days) and `risk/view_politician_risk_summary_sample.csv` (votes, absence, rebel rate). Dated 2026-08-29, rule `newest-record`. It has one column beyond the plan's list, `last_document`.
- A bad record (empty or malformed person id, unknown party, a member listed twice) fails the build, naming the person id. Person ids keep their leading zeros.

## Maintainer decisions

- **At plan approval:** all nine open points as proposed: the 29 August 2026 date with the documents note; the counts built from the data; each member's own vote count with "n/a" for the 18; the "Votes cast" measure kept as drawn; the rebel figure as a rate; no "Votes against the party" tab; profile figures from one file; the page keeps its address.
- **At review:** approved with no changes.

## Tests

- **Developer, red then green:**
  - Builder module and views: red recorded (the new view tests failed to load, then 11 of 22 and 3 of 32 failed), green 7 files, 86 passed; refactor 8 files, 94 passed.
  - Page and contract tests: red 13 failed, 412 passed; green 13 files, 624 passed.
  - Unit command (this unit's new and edited test files only): 21 files, 657 passed.
  - `tsc` (browser and scripts), ESLint on the touched files, HTMLHint on `politician-dashboard.html` and `check:interface-text` clean.
- **Build:** `npm run build` exited 0 and wrote 373 profile pages (349 members, 24 ministers). Its run time was not measured, so the 90-minute CI limit (AC11.2.1) is not shown by this run.
- **Cypress against a fresh build:**
  - `dashboards-per-chart/politician.cy.js`: 9 of 9 (0 of 9 on the old build).
  - `profiles.cy.js`: 13 of 13, including the member figures and the Parties-to-profile link.
  - `all-dashboards.cy.js`: 20 of 20.
  - `dashboards-per-chart/parties.cy.js`: 10 of 10.
  - `dashboard-framework.cy.js`: 55 passed, 6 pending, 1 failing (the known Risk check, until U17).
- **Not run in this stage:** the full unit suite and coverage (by the project's rule, once at the end of the intent); the edited `cypress/e2e/static-pages-direction-a.cy.js` and `dashboards-direction-a.cy.js`; a red run of `profiles.cy.js`.

## Deviations and notes

- **Edits outside the plan's file list:**
  - `.github/workflows/test-dashboard.yml` and `release.yml`: the deleted spec `cypress/e2e/politician-dashboard.cy.js` replaced by `cypress/e2e/dashboards-per-chart/politician.cy.js` (paths only; not a CEO-gated file).
  - `src/browser/dashboard-framework/parts.ts`: a map of pages at the site root, so the citation line links to `/politician-dashboard.html`; tested in `tests/dashboard-framework/contract-parts.test.ts`.
  - `src/browser/dashboard-views/summaries/profiles.ts` and `src/browser/profiles/minister-figures.ts` (shared formatting helpers).
  - `tests/dashboard-views/attendance.test.ts`, `tests/dashboard-framework/helpers.ts`, `tests/profiles/fixtures.ts`, two new fixtures under `tests/fixtures/analytics/`.
  - `tests/public-pages/dashboard-pages-direction-a.test.ts` and `no-board-pages.test.ts` (a page's own name key for its heading), and the Politician entries re-recorded in `dashboard-pages-hooks.json` and `static-pages-hooks.json`.
  - `cypress/e2e/dashboards-per-chart/parties.cy.js`, `static-pages-direction-a.cy.js` and `dashboards-direction-a.cy.js`.
- **Heading:** the page's h1 is "Politician" (its own name key), while the hub calls the dashboard "Members".
- **Links:** Politician drill-down links are relative to the site root (`profiles/members/<id>.html`), since the page sits at the root; Attendance and Parties use `../profiles/members/<id>.html`.
- **Profile generator:** needed no code change for the new locked-list wording; it reads the text from `en.json`.
- **CSV contracts:** the member export is added under the Politician page; the influence-metrics file is attributed to the hub, which still reads it. `cypress/fixtures/csv-contracts.json` was regenerated.
- **Process:** the developer made two test edits with a shell heredoc instead of the file tools, briefly wrote a build log into the project (deleted), and removed three planned files with `rm`. The resulting files are as planned.
- **After the review:** the code review found the page's keywords meta still carried the old wording ("MP productivity, career trajectory"), failing one page test (1 failed, 656 passed). The keywords were rewritten; the page tests then passed (248), and the unit check passed with 21 files, 657 tests.
- **Translations:** 12 of the 14 languages are drafts that still need a native review.
