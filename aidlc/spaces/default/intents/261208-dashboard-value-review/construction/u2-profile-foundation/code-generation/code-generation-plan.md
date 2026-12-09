# Code Generation Plan: U2 Profile foundation (u2-profile-foundation)

## Summary

- Builds: one static profile page per current member of the Riksdag (349) and per current minister (24), as drawn on the shared Profile board. Each page has the free basics in its HTML, one free figure, and a subscriber container that the dashboard gate hands to a new ProfileView. A new builder module writes the profile index and the roles that the pages are written from.
- Touches: a new builder module (`profiles`), a new page generator (`scripts/generate-content-pages/profiles.ts`), a new `src/browser/profiles/` folder (ProfileView and the page entry), `src/browser/dashboards/access-policy.ts`, `src/browser/main.ts`, `vite.config.js` (one page set entry), the sitemap's public page list, and the 14 locale files
- Tests: about 36 new Vitest tests in 5 files, plus 1 new Cypress spec; the maintainer approves one member page and one minister page on the local preview

## Scope

**Story:** US1.5 (AC1.5.1–AC1.5.4). Requirements FR1.8, FR6.1, FR6.2, FR6.3, FR6.4, FR6.6, FR6.7, NFR6 and NFR7.

**Build reference:**
- The shared Profile board, `inception/refined-mockups/canvas/project/Profile.dc.html`.
- The member and minister boards beside it, `MemberProfile.dc.html` and `MinisterProfile.dc.html` (their `locked` versions are the free view).
- The dark and Arabic variants, `MemberProfileDark.dc.html` and `MemberProfileArabic.dc.html`.

The approved content rows are in `mockups.md`, under "Profiles".

**Components:**
- DashboardDataBuilder: a new `profiles` module writing the profile index and the profile roles.
- ProfilePageGenerator: new, in the content page generators.
- ProfileView: new, the subscriber part.
- DashboardAccessGate: gains the two profile kinds.

**Boundaries:**
- U2 delivers the layout, the free basics, the free figure, the gate, the subscriber container, ProfileView and the Votes tab.
- The subscriber figures come later. U11 adds the minister figures and the Bills tab. U12 adds the member figures and the "Votes against the party" tab.
- No dashboard links to a profile yet. U11, U12 and U17 add those links, using the profile index this unit writes.

### What the board shows (free view, in the page's HTML)

- **Breadcrumb:**
  - Members: Dashboards / Politician / name, where Politician links to `politician-dashboard.html`.
  - Ministers: Dashboards / Ministers / name, where Ministers links to `dashboards/ministers.html`.
- **Head:**
  - Initials on the party colour, using the party tokens U1 added (`--rm-party-<code>` and its `-ink`). There is no photo, and the initials block is `aria-hidden`.
  - The name as the `h1`.
  - The role line: "Member of the Riksdag", or the minister's title and ministry.
- **Facts:**
  - Members: Party and "Days in the Riksdag". See open point 2.
  - Ministers: Party, "Minister since" and "Days in office".
  - There is no constituency (FR6.6).
- **Free figure** (open point 4):
  - Members: "Free: attendance in the last year", for example "94 %", with its sentence and data date.
  - Ministers: "Free: bills since taking office", with its sentence and data date.
- **Committees and roles / Offices held:** the list on the board (open point 3).
- **Locked panel:** "Stats and voting record are for subscribers", with the board's list for each kind, Subscribe and "Already a subscriber? Sign in". It is the gate's existing for-subscribers part with a profile list, so it shows only when the gate says so.
- **On other dashboards:**
  - Members: Politician, Parties and Attendance.
  - Ministers: Ministers, Government alignment and Committees.

  These use the site's hub names, as on the boards.

### What subscribers see (ProfileView, after the gate)

- **The full layout, from a person figure file:** "In short", the key figures with Copy, the data date and citation line with Copy citation, the comparison bars, and Latest activity with its tabs.
  - ProfileView renders all of these from a person figure file, through the dashboard framework's parts.
  - It is tested on a fixture profile (AC1.5.3), because no real figure files exist until U11 and U12.
  - On a real page with no figure file, these sections are not shown, so nothing appears empty or with placeholder numbers (AC2.1.3).
- **Votes tab (members):**
  - It reads `/api/members-file` with the path `voting-history/<person id>.json`, through `membersFileUrl` and `requestMembers` from `src/browser/members/gate.ts`. It never reads a public file (FR6.4, NFR7).
  - It lists each vote's title, date and how the member voted, newest first.
  - The tab has a loading state, a failed state with Try again, and an empty state with a reason.
  - A 401 or 403 shows the members' sign-in or renew notice in the tab only.
- **Checking or unreadable status (AC1.5.4):** while the subscription is being checked, or when it cannot be read, only the basics show. This is the gate's `checking` and `unavailable` states.

### Data

- **Current members:** `cia-data/view_riksdagen_politician_sample.csv`, rows with `active_parliament = t` (349, matching the 349 seats).
  - Columns used: `person_id`, `first_name`, `last_name`, `party` and `total_days_served_parliament`.
- **Current ministers:** `cia-data/view_riksdagen_goverment_role_member_sample.csv`, rows with `active = t` (24).
  - Columns used: `person_id`, `first_name`, `last_name`, `party`, `role_code` (title), `detail` (ministry), `from_date`, `to_date`, `total_days_served` and `total_government_bills`.
  - Every row of that person gives the "Offices held" list.
  - Note: `to_date` is never empty (active rows carry the snapshot date 2026-10-02), so `active` is the only reliable flag.
  - Note: one ministry title contains a quoted comma, so the file is read with the project's CSV parser, never split on commas.
- **Roles:** `cia-data/view_riksdagen_politician_experience_summary_sample.csv`, column `roles_json`. Each role has a type, role, organisation code and total days, and no dates.
- **Free figure:** `cia-data/risk/view_politician_risk_summary_sample.csv`, where `annual_absence_rate` gives a member's attendance in the last year (FR2.6).
- **Person ids:** opaque strings everywhere, in file names, links and joins (FR6.7). Every id starts with `0` and is 10 to 13 digits long. They are never parsed as numbers.

The `profiles` builder module writes:
- **`profile-index.csv`:** kind (`member` | `minister`), person id, path, name, party, role code, ministry code, since, days, free figure value and free figure reason. One row per profile page.
- **`profile-roles.csv`:** kind, person id, role type, role, organisation code, from, to and days. The committees and roles of members, and the offices held of ministers.

Both files are checked against the 1 MB limit and dated in `data-dates.json` (U1). Columns are checked with `requireColumns` (U1).

A record the build cannot use fails the step, naming the person id (NFR6). Examples are a missing name, an unknown party, or a duplicate id in one kind.

### Pages

- **One English page per person:** `profiles/members/<person id>.html` and `profiles/ministers/<person id>.html`. Each page is translated in the browser by the interface text layer into the chosen language, right to left for Arabic and Hebrew, as the dashboards are (domain-design [Q5], the one-page-per-URL rule).
- **The generator:** `scripts/generate-content-pages/profiles.ts` writes the pages from `profile-index.csv` and `profile-roles.csv`. It runs in the existing `generate-content-pages` step, after the builder in the prebuild chain, so `package.json` is unchanged.
  - It uses the same frame as the members pages: `renderBillingPage`, then `prepareUiPage` for canonical, hreflang and the language head script.
  - The pages are indexable (no `noindex`).
  - It logs "Wrote N profile pages (M members, K ministers)" and fails, naming the person id, on a record it cannot render.
- **Vite:** one page set entry, `{ path: 'profiles', recurse: true }`, in `vite.config.js`.
- **Sitemap:** the profile pages are added to the sitemap's public page entries, and only pages that exist are listed.
- **Build time:** the generator step's time is recorded in Step 15. The full build must stay inside the 90-minute timeout (NFR6).

### Open points for the maintainer (FR2.3, to settle at plan approval)

1. **Who has a profile.** Members are the 349 rows with `active_parliament = t`. The risk summary has 410 rows, which include 78 available substitutes. Ministers are the 24 with `active = t`. A person who is both gets both pages. The alternative is to follow the risk summary's 331 serving members.
2. **"In the Riksdag since".** The data has no start date for a member's current time in the Riksdag (only the first assignment of any kind). The plan shows "Days in the Riksdag" (`total_days_served_parliament`) and leaves out "since". The alternative is "First assignment: <year>" from `first_assignment_date`.
3. **Committees and roles.** `roles_json` holds every role a member ever had, with total days and no dates, so current and past roles cannot be told apart. The plan lists committees and other Riksdag bodies, and party roles, each with the role and total days, for example "Committee on Finance: member, 1,448 days in total". Above the list, a note says that dates are not in the data, as the board does. For ministers, "Offices held" comes from the government role file with from and to dates, newest first; the current office reads "Since 9 September 2025".
4. **The free figure in U2.** The unit says "the free figure slot". The plan fills it now, because the value is already in the data and sits in the page's HTML:
   - A member's attendance in the last year is 100 − `annual_absence_rate`, from the risk summary. A member not in the risk summary shows "n/a" with the reason.
   - A minister's bills since taking office is `total_government_bills` of the current role. Step 4 checks it against the board's example before it is used; if it does not hold up, it shows "n/a" with the reason and U11 replaces it.

   The alternative is to leave the slot hidden until U11 and U12.
5. **Titles in 14 languages.** The data has Swedish titles, ministry names and committee codes (`Finansminister`, `Finansdepartementet`, `FiU`). The plan adds text keys for the current ministers' titles and ministries, and reuses the committee name keys from Committees (U10). A code with no key shows its Swedish text.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "ui-redesign",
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
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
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
  "input_sha256": "sha256:5d34ddb73b62299c8c52ab0a067d12a9e806204c5986e1184b3b7b18ae9b5b3b",
  "contract_sha256": "sha256:f31f6343e5c0639cfb8301f1398c71abc9ae4a094f6f1a171b970088bb0cba77"
}
```

Layers that apply here:
- **Data access:** the build-time builder module.
- **Business logic:** the page generator, which turns records into page HTML.
- **API boundary:** the members' file read in the Votes tab. It is the existing endpoint; nothing on the server changes.
- **Frontend behaviour:** the gate, ProfileView and the pages in the browser.

## Steps

### Runner

- [x] **Step 1: Runner.** On the unchanged tree, run `npx vitest run tests/dashboard-summaries/data-builder.test.ts tests/dashboard-summaries/build-script.test.ts tests/public-pages/dashboard-access-policy.test.ts tests/public-pages/dashboard-gate-offer.test.ts` and record the baseline. Story: US1.5.

### Data access: the profiles builder module

- [x] **Step 2: Red.** Write `tests/dashboard-summaries/profiles-module.test.ts` (8 tests) against small fixtures with the real column names, and record the failing output. The tests check:
  - The module is found by file pattern and writes its 2 files.
  - Members are the `active_parliament = t` rows, and ministers the `active = t` rows, including a ministry title with a quoted comma.
  - Person ids keep their leading zeros and length in every column and path (FR6.7).
  - The roles file holds each member's roles from `roles_json`, and each minister's offices with from and to dates.
  - The free figures: attendance is 100 − `annual_absence_rate`; a member missing from the risk summary gets an empty value with a reason code, never 0 (FR6.6); the minister figure is the current role's bills.
  - A record with a missing name, an unknown party or a duplicate id fails the build, naming the person id (NFR6).
  - Each file is under 1 MB.
  - `data-dates.json` gets each file's date.

  Update `tests/dashboard-summaries/data-builder.test.ts` (module list) and `tests/dashboard-summaries/build-script.test.ts` (the log count gains this module's 2 outputs). Story: US1.5 (AC1.5.1).
- [x] **Step 3: Green.** Write `scripts/build-dashboard-summaries/modules/profiles.ts`, with the file names, the row types and a `profilePath(kind, personId)` helper in `src/browser/dashboard-views/summaries/profiles.ts`, for the later units' links. Shared builder files are not edited. Story: US1.5.
- [x] **Step 4: Refactor.** Tidy with the tests green. Run `npx tsx scripts/build-dashboard-summaries.ts` once on the real data, and record:
  - the counts (349 members, 24 ministers) and both files' sizes;
  - three sample rows checked against the source exports;
  - the minister bills figure checked against the board's example (open point 4).

  Any difference is written down for the maintainer (FR2.3). Story: US1.5.

### Business logic: the page generator

- [x] **Step 5: Red.** Write `tests/generate-content-pages/profiles.test.ts` (9 tests) on fixture index and roles rows, and record the failing output. The tests check:
  - One page is written per index row, at `profiles/members/<id>.html` or `profiles/ministers/<id>.html`, and no other page.
  - The free basics are in the HTML: the breadcrumb with its parent link, the name as the `h1`, the initials on the party token, the role line, the facts and the roles or offices list (AC1.5.1).
  - The free figure has its sentence and data date, and an empty value shows "n/a" with its reason.
  - No subscriber figure, summary, comparison bar or activity item is in the HTML (AC1.5.2).
  - The gate markup is present: `data-rm-gate="profile-member"` (or `profile-minister`), the subscriber container, and the locked list with each kind's items, Subscribe and Sign in.
  - Labels carry `data-i18n` keys. Names, parties and dates are data, not keys.
  - The page has a canonical link, hreflang alternates and the language head script, through `prepareUiPage`. It is not `noindex`.
  - The step reports how many pages it wrote, by kind.
  - A record it cannot render fails, naming the person id.

  Story: US1.5 (AC1.5.1, AC1.5.2).
- [x] **Step 6: Green.**
  - Write `scripts/generate-content-pages/profiles.ts`, and call it from `runGenerateContentPages` in `scripts/generate-content-pages/cli.ts`; export it from `index.ts`.
  - Add `{ path: 'profiles', recurse: true }` to the page sets in `vite.config.js`.
  - Add the profile pages to the sitemap's public page entries, with a test in the sitemap's existing test file.

  Story: US1.5.
- [x] **Step 7: Refactor.** Tidy with the tests green. ESLint and `tsc` must be clean. Story: US1.5.

### API boundary and frontend behaviour: the gate and ProfileView

- [x] **Step 8: Red.** Write `tests/profiles/profile-view.test.ts` (10 tests) on a fixture profile, and record the failing output. The tests check:
  - With a fixture person figure file, ProfileView renders "In short", the key figures with Copy, the data date, the citation line with Copy citation, the comparison bars and Latest activity (AC1.5.3).
  - With no figure file (a 404), those sections are not rendered, and nothing is shown empty.
  - The Votes tab requests `/api/members-file?path=voting-history%2F<id>.json` with credentials, keeping the id's leading zeros (FR6.4, FR6.7).
  - It lists the votes newest first, with title, date and how the member voted.
  - A 401 shows the sign-in notice in the tab, and a 403 shows the renew notice. The rest of the profile is unchanged.
  - The tab has loading, failed with Try again (which retries), and empty with a reason.
  - The tab buttons have `aria-pressed` and a `data-testid`.
  - Minister profiles have no Votes tab.
  - Nothing is rendered through `innerHTML` with data.

  Story: US1.5 (AC1.5.3).
- [x] **Step 9: Red.** Write `tests/profiles/profile-gate.test.ts` (6 tests) and record the failing output. The tests check:
  - The access policy lists the kinds `profile-member` and `profile-minister`, both for subscribers, with their container id.
  - In `checking` and `unavailable`, only the basics show (AC1.5.4).
  - In `subscribed`, the container is handed to ProfileView once, through a dynamic import, and the locked panel is hidden (AC1.5.3).
  - In `for-subscribers` and `ended`, the locked panel shows and ProfileView is never loaded (AC1.5.2, NFR7).
  - The page entry mounts ProfileView with the person id and kind read from the page.
  - The existing dashboard access contract still holds for the 14 dashboards.

  Story: US1.5 (AC1.5.2, AC1.5.4).
- [x] **Step 10: Green.**
  - Write `src/browser/profiles/profile-view.ts`, `src/browser/profiles/votes-tab.ts` and the page entry `src/browser/profiles/page.ts`, using the dashboard framework's parts.
  - Add the two profile kinds to `src/browser/dashboards/access-policy.ts`, and a lazy entry to `src/browser/main.ts`. The contract test is updated so profile kinds sit beside the dashboard slugs, not inside them.
  - Add every new text key under `profiles.*` in all 14 locale files: the labels, the locked lists, the notices, the titles and ministries (open point 5) and the reasons. English and Swedish are written; the other 12 are drafted and marked for review.

  Story: US1.5.
- [x] **Step 11: Refactor.** Remove duplication with the tests green. ESLint and `tsc` must be clean. Story: US1.5.

### Frontend behaviour: the pages in the browser

- [x] **Step 12: Red.** Write `cypress/e2e/profiles.cy.js` and record its failing run against the existing build. It checks one member page and one minister page:
  - Free: the basics and the locked panel, with no subscriber section in the page.
  - Subscribed, with `/api/subscription-status` and `/api/members-file` stubbed: the locked panel is gone and the Votes tab lists the stubbed votes.
  - Axe in light and dark, Arabic right to left, and 360 px with no sideways scrolling.

  Story: US1.5 (AC1.5.1–AC1.5.4).
- [x] **Step 13: Green.** Fix what the spec finds, and run HTMLHint on two generated pages and `npm run check:interface-text`. Story: US1.5.

### Build, preview and the maintainer's review

- [x] **Step 14: Unit tests.** Run the unit command from `unit-test-instructions.md`, `tsc` for the browser and scripts projects, and ESLint on the touched files. Story: US1.5.
- [x] **Step 15: Preview build.** Run `npm run build`. Record:
  - the generator's page count and the time its step takes;
  - the total build time against the 90-minute timeout (NFR6).

  Then run `npx cypress run --spec cypress/e2e/profiles.cy.js` against the preview and record the green run. Story: US1.5.
- [x] **Step 16: Maintainer review.** Show the maintainer one member page and one minister page on the local subscriber preview (`builds/local-subscriber-preview.mjs`, port 4180), free and subscribed. Any value that differs from the board is listed first (FR2.3). Changes the maintainer asks for are made and re-tested before approval. Story: US1.5.
- [x] **Step 17: Story records.**
  - Mark the profile foundation approved in `docs/features/epic-01-parliament-dashboards.md` under US-0106. US-0106 stays 🚧 In progress.
  - Update the `@module` headers of the new files.

  Story: US1.5.

## Story traceability

| Story | Plan steps |
|---|---|
| US1.5 AC1.5.1 | 2–7, 12, 13, 15, 16 |
| US1.5 AC1.5.2 | 5, 9, 12 |
| US1.5 AC1.5.3 | 8, 10, 12, 16 |
| US1.5 AC1.5.4 | 9, 12 |

## Files

| Action | Path |
|---|---|
| create | `scripts/build-dashboard-summaries/modules/profiles.ts`, `src/browser/dashboard-views/summaries/profiles.ts` |
| create | `scripts/generate-content-pages/profiles.ts` |
| modify | `scripts/generate-content-pages/cli.ts`, `scripts/generate-content-pages/index.ts`, `vite.config.js` (one page set entry), the sitemap's public page list (`scripts/sitemap-xml/render/sitemap.ts`) |
| create | `src/browser/profiles/profile-view.ts`, `src/browser/profiles/votes-tab.ts`, `src/browser/profiles/page.ts` |
| modify | `src/browser/dashboards/access-policy.ts` (profile kinds), `src/browser/main.ts` (one lazy entry), `src/browser/i18n/locales/*.json` (14) |
| create | `tests/dashboard-summaries/profiles-module.test.ts`, `tests/generate-content-pages/profiles.test.ts`, `tests/profiles/profile-view.test.ts`, `tests/profiles/profile-gate.test.ts`, `cypress/e2e/profiles.cy.js` |
| modify | `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-summaries/build-script.test.ts`, `tests/public-pages/dashboard-access-policy.test.ts`, the sitemap's test file (profile entries only), `docs/features/epic-01-parliament-dashboards.md` (profile foundation status only) |
| generated | `cia-data/summaries/profile-index.csv`, `cia-data/summaries/profile-roles.csv`, `cia-data/summaries/data-dates.json`, `profiles/members/*.html`, `profiles/ministers/*.html`, `sitemap.xml` |

## Style and coverage

- **Style:** follows `team.md`: strict TypeScript, no `any`, DOM methods only, `data-testid` on new interactive elements, and 14 languages.
- **Coverage:** the new builder module, generator and browser files reach 80/80/70/70 through their own tests. Build and Test checks the floor on the full suite.
- **Generated pages:** like the members pages and the build output, the generated profile pages are written by the build. Whether they are committed follows how the members pages are handled. The developer checks `.gitignore` and the existing generated pages, and reports which.

## Assumptions & Open Questions

- [assumption] One English page per person, translated in the browser, is the site's one-page-per-URL rule (domain-design [Q5]). FR6.1 says "per person and language", which predates that decision.
- [assumption] The page URL ends in `.html` (`profiles/members/<id>.html`), as the dashboards do, because a folder URL depends on how the host resolves index files. The test fixtures' `/profiles/members/0123` shape is updated in U11 and U12, when links are added.
- [assumption] The free figure's data date is the risk summary's date for members, and the government role file's date for ministers.
- [assumption] Voting record files exist only on the server. Locally, the preview's members-file stub answers for the review.
- The five open points above are settled at plan approval.
