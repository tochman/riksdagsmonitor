# Code Generation Plan: U3 u3-parliament-analytics

**Unit:** U3 `u3-parliament-analytics` (library). Components: ParliamentAnalytics, SiteSearch (`unit-of-work.md`).
**Stories:**
- US5.1: AC5.1.1 data, AC5.1.2.
- US5.2: AC5.2.1 data, AC5.2.2 link targets.
- US5.3: AC5.3.1 data, AC5.3.2 "no data".
- US5.4: AC5.4.1 data.
- US8.11: AC8.11.2 formula, AC8.11.3, AC8.11.4.
- US2.4: AC2.4.2 and AC2.4.3 matching.

The views that show these figures belong to U5 and U8, the search box to U4, and alert sending to U7. AC2.4.1, AC5.4.2 and AC8.11.1 are page-level and are checked in those units.

**Change class:** Standard (Hack23 `Change_Management.md`). It adds a public-data library and a build step, with no personal data, no secrets and no new runtime surface. It still needs human review and a DCO sign-off.

## Approach

- **Where it lives:** `src/browser/shared/analytics/`. The modules are pure and DOM-free, so the browser bundles import them and the Node build scripts do too (scripts already import from `src/browser`, for example `scripts/i18n-static-pages.ts`). They are covered by the existing `src/browser/**` coverage include and `tsconfig.browser.json`.
- **Input:** existing CIA CSV files read through the existing `parseCSV` in `src/browser/cia/csv-utils.ts`. Nothing in the CIA Data Library changes. Typed parsers turn rows into records and drop malformed rows with a counted reason instead of throwing.

| Figure | Source file | How it is worked out |
|---|---|---|
| Votes with the government | `view_riksdagen_committee_ballot_decision_party_summary.csv` plus `view_riksdagen_goverment_role_member_sample.csv` | Government parties on a vote date are the parties with an active minister role (`Statsråd` or `Statsminister`) on that date. The government side is yes if the government parties' combined yes votes exceed their no votes. A party is counted as with the government when its own yes-or-no majority matches that side. Ballots where the party cast no yes or no vote are left out. The result is a share per party, per session (`rm`) and per term. |
| Closest votes | the ballot summary | One row per `ballot_id`. Margin is the absolute difference between ballot yes and no votes, sorted smallest first. Each vote carries yes, no, margin, title and `committee_report`, so U5 can link to the vote details at `data.riksdagen.se`. |
| Attendance, by party | the ballot summary | Present share = 1 − party absent votes ÷ party total votes, weighted by votes, per period, with the number of votes counted. |
| Attendance, by member | `politician/view_politician_behavioral_trends_sample.csv` | `100 − avg_absence_rate` for the period. A member with no row, or with zero ballots, gives "no data" (`null`), never 0% (AC5.3.2). |
| Committee workload | `committee/distribution_annual_committee_documents.csv` (received) and `view_riksdagen_committee_decisions.csv` (reported, counted by `public_date` and `org`) | Received and reported counts per committee and period. |
| Committee forecasts | a `CommitteeMatter[]` input (`committee`, `receivedOn`, `reportedOn` or none) | The median handling days of the matters the committee reported this term. Expected report week = ISO week of `receivedOn` + median. With fewer than five reported matters, the result is `{ kind: 'too-little-data' }` (AC8.11.4). The result names its basis (median days, matters counted). |

- **Search index:**
  - A build step, `scripts/build-search-index.ts`, writes `data/search-index.json`. Its entries are `{ id, kind: 'member' | 'vote' | 'document', title, url, terms, publishedOn }`.
  - Sources:
    - members from `view_riksdagen_politician_sample.csv`;
    - votes from the ballot summary;
    - documents from the committee decisions.
  - Only the current and previous terms are indexed (from 2018-09-24) to keep the file small; the start date is a named constant.
- **Matching:** a pure `matchQuery(index, query)`.
  - Text is case-folded with whitespace collapsed, and å, ä and ö are kept. Every query word must prefix-match a term.
  - A document number such as `FiU23` or `2024/25:FiU23` matches exactly.
  - Results come grouped by kind, capped per kind. With no matches the result is `{ matches: [], noMatches: true }` and carries the fallback links (dashboards and open data) (AC2.4.3).
  - U7 reuses the same function for saved-search alerts.
- **Errors:** parsers count and skip bad rows. The build step fails with a clear message when a source file is missing or yields zero valid rows, so a broken data refresh never publishes an empty index.

## Files

New:
- `src/browser/shared/analytics/records.ts`: record types and row parsers (ballot party rows, committee decisions, government roles, member behaviour, annual committee documents, politicians).
- `src/browser/shared/analytics/periods.ts`: session and term helpers (term start dates as constants, ISO week).
- `src/browser/shared/analytics/alignment.ts`, `close-votes.ts`, `attendance.ts`, `workload.ts`, `forecast.ts`: the figures.
- `src/browser/shared/analytics/search.ts`: `buildSearchIndex` and `matchQuery`.
- `src/browser/shared/analytics/index.ts`: the public surface.
- `scripts/build-search-index.ts`: the build step (reads `cia-data/`, writes `data/search-index.json`).
- Fixtures: `tests/fixtures/analytics/` (small hand-built CSV files with precomputed expected values).
- Tests: `tests/analytics/records.test.ts`, `periods.test.ts`, `alignment.test.ts`, `close-votes.test.ts`, `attendance.test.ts`, `workload.test.ts`, `forecast.test.ts`, `search.test.ts`, `build-search-index.test.ts`.

Changed (named here because the work can't be built without them):
- `package.json`: add `npx tsx scripts/build-search-index.ts` to `prebuild` after `scripts/build-csv-contracts-fixture.ts`. No new dependency.
- `.gitignore`: ignore the generated `data/search-index.json`, which is rebuilt on every build.

## Steps

- [x] **Step 1** Project structure and configuration: empty module files under `src/browser/shared/analytics/`, the fixtures folder, `scripts/build-search-index.ts`, plus the `package.json` and `.gitignore` additions above. (all)
- [x] **Step 2** Verify the existing test runner and record the exact unit-scoped command from `unit-test-instructions.md`; it runs with zero matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `records.test.ts` and `periods.test.ts`.
  - Each parser maps a fixture row to its typed record.
  - Bad rows are skipped and counted: a missing `ballot_id`, non-numeric votes, and an unparseable date.
  - The government-party set for a date includes parties with an active minister on that date and excludes ended roles.
  - Session and term are assigned for dates on either side of a term start, and ISO weeks are right at the turn of the year.

  Record the failing output. (US5.1–US5.4, US8.11)
- [x] **Step 4** Data model, Green.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red: `build-search-index.test.ts`, with a temporary directory holding fixture CSV files.
  - The step reads the sources and writes the index file with the expected entry count and shape.
  - A missing source file or zero valid rows exits non-zero with the file named, and writes no file.
  - Entries before the index start date are left out.

  Record the failing output. (US2.4)
- [x] **Step 7** Data access, Green.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red, each against fixtures with precomputed expected values:
  - `alignment.test.ts`: shares per party, per session and per term match the fixture (AC5.1.2); a party absent from a ballot is left out of that ballot; with no government data for a date, that ballot is skipped and counted.
  - `close-votes.test.ts`: smallest margin first; ties broken by date, newest first; yes, no, margin, title and report present (AC5.2.1); duplicate party rows of one ballot count once.
  - `attendance.test.ts`: party percentages weighted by votes; a member with no row or zero ballots returns `null`, not 0 (AC5.3.2).
  - `workload.test.ts`: received and reported per committee and period (AC5.4.1); a committee with no reports in the period shows 0 reported.
  - `forecast.test.ts`: expected weeks match the fixture (AC8.11.3); fewer than five reported matters gives too little data (AC8.11.4); the basis is returned (AC8.11.2); an even count uses the mean of the two middle values; matters reported before the term are ignored.

  Record the failing output.
- [x] **Step 10** Business logic, Green.
- [x] **Step 11** Business logic, Refactor while green: shared grouping helpers and no duplicated period logic.
- [x] **Step 12** API, Red, `search.test.ts` and the public surface:
  - Search by a member's name returns that member's entry, by a vote title that vote, and by a document number (`FiU23`, `2024/25:FiU23`) that document (AC2.4.2).
  - Matching is case-insensitive and keeps å, ä and ö.
  - Multi-word queries need every word.
  - Results are capped per kind.
  - No matches gives `noMatches: true` with the fallback links (AC2.4.3).
  - An empty or whitespace query returns no results without throwing.
  - `index.ts` exports every figure and the matcher.

  Record the failing output.
- [x] **Step 13** API, Green.
- [x] **Step 14** API, Refactor while green.
- [x] **Step 15** Frontend behaviour: none in this unit. U4 builds the search box and U5 the views.
- [x] **Step 16** Environment and build configuration: run `npx tsx scripts/build-search-index.ts` against the real `cia-data/` and record the entry counts and file size; run `npx tsc -p tsconfig.browser.json --noEmit`, `npx tsc -p tsconfig.scripts.json --noEmit` and `npx eslint src/browser/shared/analytics scripts/build-search-index.ts tests/analytics`.
- [x] **Step 17** Documentation and traceability: `@module` headers on every new module, plus `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | all (setup) |
| 3–5 | US5.1–US5.4, US8.11 (records, periods) |
| 6–8 | US2.4 (index build) |
| 9–11 | US5.1 (AC5.1.2), US5.2 (AC5.2.1), US5.3 (AC5.3.2), US5.4 (AC5.4.1), US8.11 (AC8.11.2–AC8.11.4) |
| 12–14 | US2.4 (AC2.4.2, AC2.4.3) |
| 16, 17 | all |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "bugfix",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:38b2b4bc870b124bb4b4eb3996038ea4590e45ca861d9d9aa11e746b4d7dc32c",
  "contract_sha256": "sha256:d308174cb9dd79d018fd809aa12a3ba277e80ce92cbc3f9c73e3036047adae67"
}
```

## Sources

- `unit-of-work.md` (U3, CIA Data Library unchanged), `components.md` (ParliamentAnalytics, SiteSearch), `requirements.md` (FR2.1, FR2.2, FR5.1–FR5.4, FR8.6), `stories.md` (US2.4, US5.1–US5.4, US8.11)
- Data files inspected: `cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv` (39,973 rows), `cia-data/view_riksdagen_committee_decisions.csv` (50,080), `cia-data/view_riksdagen_goverment_role_member_sample.csv` (503 roles, 272 ministers), `cia-data/politician/view_politician_behavioral_trends_sample.csv` (26 members), `cia-data/committee/distribution_annual_committee_documents.csv`

## Assumptions & Open Questions

- [assumption] **Attendance by member has data for only 26 members.** The CIA export holds member attendance only in a 26-row sample. Every other member shows "no data" until the export grows. Party attendance is complete.
- [assumption] **No open matters for forecasts.** The CIA exports contain only decided committee reports, with no matters still being handled. The forecast function is built and tested against fixtures now (AC8.11.2–AC8.11.4), but real open matters must come from somewhere else. That is decided in U8's plan, for example the Riksdag's own open data at data.riksdagen.se.
- [assumption] **"Received" per committee** is the yearly document count in `distribution_annual_committee_documents.csv`, so the workload period is a year.
- [assumption] **The government side of a vote** is the combined yes-or-no majority of the parties holding ministers on the vote date. Support parties outside government (such as SD from 2022) are not counted as government.
- [assumption] **The search index covers the current and previous terms (from 2018-09-24)** to keep the file small for the homepage. The start date is one constant.
