# Code Generation Plan: U8 u8-members-area

**Unit:** U8 `u8-members-area` (service). Components: MembersAccessGate, MembersContentBuilder, MembersArea, PersonalDataRequests (`unit-of-work.md`, `components.md`).

**Stories:**
- US8.4: AC8.4.1–AC8.4.4.
- US8.6: AC8.6.1, AC8.6.2.
- US8.11: AC8.11.1, AC8.11.2, AC8.11.4. AC8.11.3 is met by U3's `forecast.ts` tests; U8 only reuses it.
- US8.10: AC8.10.3, AC8.10.4. AC8.10.1 is U4's privacy page, and AC8.10.2 is covered by the U1, U6 and U7 migration tests.
- Finishes U7's AC8.5.1 and AC8.12.1–2 on the members' pages: the briefings list and the saved-searches list with new items marked.

**Change class:** Normal (Hack23 `Change_Management.md`). It adds access control, a private store, a scheduled workflow, data export and account deletion, so it needs the maintainer's review and a DCO sign-off.

## Approach

- **Private store: Supabase Storage, read through an Edge Function.** This settles the open assumption in `unit-of-work.md`.
  - **Bucket:** a private bucket `members`, created by migration with no public access, holds the members files.
  - **Access check:** an Edge Function `members-file` acts as the MembersAccessGate. It checks U1's session cookie and U6's `isActive` on every request, then streams the file.
  - **Why not CloudFront:** a Lambda@Edge function would need new AWS resources with no infrastructure-as-code in the repo, its own deploy path in us-east-1, and a network call per request to check active status. A CloudFront Function can't make that call at all. The Supabase route reuses U1 and U6 code and keeps the rule that the browser only calls our Edge Functions.
  - **The pages:** members pages are static shells with no members content in their HTML. Asking for a page or a file by its address never returns content without the check (AC8.4.1).
- **Access check answers (`members-file`, `GET ?path=`):**
  - no cookie or a signed-out session gives 401 `signed_out`, and the page sends the reader to sign in (AC8.4.1, AC8.4.3);
  - an expired session (past the 30-day limit, U1) gives 401 `session_expired`, and the page asks the reader to sign in again (AC8.4.4);
  - a lapsed subscription gives 403 `subscription_ended`, and the page links to renew (AC8.4.2);
  - a path outside an allow-list (`voting-history/<id>.json`, `voting-history/index.json`, `forecasts.json`) gives 400. This rules out `..`, absolute paths and any other prefix;
  - a missing file gives 404, and the store being down gives 503.
  - Answers carry `Cache-Control: private, no-store` and the U1 security headers.
- **Briefings and saved searches:** U7's `briefing_issues` gets a read endpoint, `members-briefings` (GET list and GET one), behind the same check. U7's `saved-searches` GET already lists searches with their new items.
- **Nightly members files (MembersContentBuilder):**
  - **Script:** `scripts/build-members-content.ts`, run by `.github/workflows/nightly-members-content.yml` (cron `30 4 * * *`, after the data refresh and before the 05:00 alerts, plus `workflow_dispatch`).
  - **Voting histories:** for each member seated in the current term (`view_riksdagen_politician_sample.csv` or the full politician file the CIA library loads), it fetches the member's votes for every session of the term from the public Riksdag open-data API. That is `https://data.riksdagen.se/voteringlista/?iid=<id>&rm=<session>&utformat=json&sz=10000`, with polite pacing (at most 4 requests a second) and one retry.
    - Each history lists every vote, newest first, with the date, the matter and the member's vote (AC8.6.1).
    - It records the first vote's date as `firstVoteDate` and the date the member took their seat (AC8.6.2).
    - It writes `voting-history/<id>.json`, plus `voting-history/index.json` (name, party, id) for the picker.
  - **Forecasts:** it reads `view_riksdagen_committee_decisions.csv` (U3 already maps it to `CommitteeMatter`) and calls U3's `forecastReportWeek` for each open matter, giving the expected week and its basis, or "too little data" (AC8.11.1, AC8.11.2, AC8.11.4). It writes `forecasts.json`.
  - **Upload:** it uploads through the Storage API with the service role. Each file is uploaded only after it is fully built, so a failed run leaves yesterday's files in place. The script exits non-zero when any member's history fails, and names the members that failed.
- **Members pages (MembersArea):** static shells built by `scripts/generate-content-pages/`, following U6's pattern. One URL each, with interface text in 14 languages:
  - `/members/` is the hub: links to histories, forecasts, briefings and saved searches, with a count of new alert items;
  - `/members/voting-history/` has an accessible member search box (combobox with a list) and shows the chosen member's votes in a table, newest first, with "Took their seat on …" for mid-term members;
  - `/members/forecasts/` lists each committee's open matters with the expected week and "Based on the committee's median handling time this term (N matters)", or "Too little data to estimate";
  - `/members/briefings/` lists issues newest first and opens one;
  - `/members/saved-searches/` lists searches with new items marked "New", and has a delete button.
  - **Shared states:** every page uses one `members-gate.ts` that calls the API first and turns 401 or 403 into the sign-in, session-expired or renew notice. Content is never shown before the check passes.
- **Sign-in page:** `/sign-in/` does not exist yet, but U6 links to it. It gets an email form that calls U1's `auth-sign-in` with a `returnTo` the server already checks, and the browser checks it too (same-origin paths only). It shows "Check your email".
- **Data download (`account-export`, `GET`, signed in only):** it returns `riksdagsmonitor-data.json` with `Content-Disposition: attachment`, holding everything stored about the reader (AC8.10.3):
  - the account (email, created date);
  - the subscription row (plan, status, period end; no card data, which stays with Stripe);
  - saved searches, alert digests (item ids), email deliveries (kind, status, time);
  - the signal events tied to the account, if any.
  - It is built from one store method per table, so a new table needs a new line, and a test lists the tables keyed to the account.
- **Delete account (`account-delete`, `POST`, signed in only, Origin check, body `{confirm: "DELETE"}`):**
  1. It cancels any Stripe subscription at once (`DELETE /v1/subscriptions/:id`, a new `cancelSubscription` on U6's `StripePort`). If Stripe fails, it stops with 503 and deletes nothing.
  2. It deletes the auth user through the admin API. Foreign keys cascade to the subscription, saved searches, digests and deliveries.
  3. It removes the reader's members-store files (none today; future-proof).
  4. It clears the session cookies (U1) and returns 200 (AC8.10.4).
  - A replay after the account is gone answers 401.
  - The account page (U6's `account.ts`) gets the "Download my data" and "Delete my account" controls. Delete opens a confirm dialog (native `<dialog>`, focus trapped, the reader types DELETE) and lands on the homepage with a "Your account has been deleted" notice.
- **Workflow:** SHA-pinned, `step-security/harden-runner` first, `permissions: contents: read`, secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` only.

## Files

New:
- **Migration:** `supabase/migrations/20261206000002_members_store.sql` (the private `members` bucket and its policy: service role only).
- **Shared modules in `supabase/functions/_shared/`:**
  - `members/gate.ts`: the session and active check, giving a typed outcome;
  - `members/paths.ts`: the allow-list;
  - `members/storage.ts`: the Storage port and adapter;
  - `members/handlers.ts`: the `members-file` and `members-briefings` handlers;
  - `privacy/export.ts`, `privacy/delete.ts` and `privacy/store.ts`.
- **Edge Functions:** `supabase/functions/{members-file,members-briefings,account-export,account-delete}/index.ts`.
- **Script:** `scripts/build-members-content.ts` (shim) with its folder `scripts/build-members-content/`: `riksdag-votes.ts` (API client), `histories.ts`, `forecasts.ts`, `upload.ts`, `cli.ts`, `index.ts`.
- **Workflow:** `.github/workflows/nightly-members-content.yml`.
- **Browser:** `src/browser/members/{gate,hub,voting-history,forecasts,briefings,saved-searches}.ts` and `src/browser/sign-in/sign-in.ts`.
- **Page generators:** `scripts/generate-content-pages/{members,sign-in}.ts`, producing `members/index.html`, `members/voting-history/index.html`, `members/forecasts/index.html`, `members/briefings/index.html`, `members/saved-searches/index.html` and `sign-in/index.html`.
- **Unit tests:**
  - `tests/supabase/migrations/members-store.test.ts`;
  - `tests/supabase/members/{gate,paths,handlers}.test.ts`;
  - `tests/supabase/privacy/{export,delete}.test.ts`;
  - `tests/scripts/build-members-content/{riksdag-votes,histories,forecasts,upload}.test.ts`;
  - `tests/members/{gate,voting-history,forecasts,saved-searches}.test.ts`, `tests/sign-in/sign-in.test.ts` and `tests/billing/account-privacy.test.ts`;
  - `tests/workflows/members-workflow.test.ts`.
- **Cypress:** `cypress/e2e/members.cy.js`, with `/api/*` intercepted: signed out, expired, lapsed and active; delete account.
- **Fixtures:** `tests/fixtures/members/` (a small `voteringlista` reply, a mid-term member, committee matters).

Changed:
- **U6 billing:** `supabase/functions/_shared/billing/stripe.ts` (`cancelSubscription`) and its test; `src/browser/billing/account.ts` (the two controls).
- **Page generation and config:** `scripts/generate-content-pages/{cli,index}.ts`, `vite.config.js` and its page-set test, `scripts/sitemap-xml/render/sitemap.ts` (members and sign-in pages kept out of the sitemap, `noindex`), `supabase/config.toml`.
- **Text and styles:** the 14 locale files (`members.*`, `signIn.*`, `privacy.account.*`), `i18n/text-rules.json`, `.rm-members-*` in `styles/foundation/pages.css`.
- **Docs:** `ARCHITECTURE.md` (the members access flow and the private store), `TRANSLATION_GUIDE.md`, and `SECURITY_ARCHITECTURE.md` (access gate, deletion; extended, never removed).

No new npm dependency. `vitest.config.js` thresholds and exclusions stay as they are.

## Steps

- [x] **Step 1** Project structure and configuration skeleton: empty modules, `config.toml` entries, the workflow skeleton and page-set entries. (all)
- [x] **Step 2** Verify the runner and record the unit-scoped command from `unit-test-instructions.md`. It runs with zero matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `members-store.test.ts` checks the bucket is private (`public = false`), the policy allows the service role only, and there is no grant to `anon` or `authenticated`. Record the failing output. (AC8.4.1)
- [x] **Step 4** Data model, Green: the migration.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red. Each fails as `unavailable` when its service is down.
  - **Storage adapter:** download streams, missing gives `not_found`, upload replaces the file only once it is complete.
  - **`riksdag-votes.ts`:** URL and parameters, paging, the pacing limit, one retry, a malformed reply rejected.
  - **`privacy/store.ts`:** one read per account table, delete of the auth user.
  - **`cancelSubscription`:** the request shape, and an already-cancelled subscription treated as success.

  (AC8.6.1, AC8.10.3, AC8.10.4)
- [x] **Step 7** Data access, Green.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red:
  - **`gate.ts`:** no cookie gives `signed_out`, an expired session gives `session_expired`, and a lapsed subscription gives `subscription_ended`. Active passes, and so does `past_due` within its period (U6 rule). (AC8.4.1–4)
  - **`paths.ts`:** the allowed paths, and rejecting `..`, `/`, `%2e%2e`, other prefixes and the empty path.
  - **`histories.ts`:** every vote of the term newest first, with date, matter and vote (AC8.6.1). A mid-term member's history starts at their first vote, with the seat date (AC8.6.2). Duplicates across pages are removed.
  - **`forecasts.ts`:** open matters per committee, and the week and basis from `forecastReportWeek`. Fewer than five reported matters gives too little data. (AC8.11.1, 2, 4)
  - **`export.ts`:** every account table is included, and nothing belonging to another account. (AC8.10.3)
  - **`delete.ts`:**
    - the order: Stripe, then user, then files;
    - a Stripe failure deletes nothing;
    - no subscription skips Stripe;
    - a replay answers `signed_out`.

    (AC8.10.4)
- [x] **Step 10** Business logic, Green.
- [x] **Step 11** Business logic, Refactor while green.
- [x] **Step 12** API and job entry points, Red:
  - **`members-file`:** 401 signed out (AC8.4.1), 401 after sign-out (AC8.4.3), 401 `session_expired` (AC8.4.4), 403 lapsed (AC8.4.2), 400 bad path, 404, 503, 200 with `private, no-store`.
  - **`members-briefings`:** the same check, list newest first, one issue.
  - **`account-export`:** 401, 200 with an attachment header and JSON.
  - **`account-delete`:** 401, 403 for a foreign Origin, 400 without the DELETE confirmation, 503 when Stripe is down, 200 that clears cookies.
  - **`build-members-content` CLI:** writes all files, a member's failure gives a non-zero exit with the names, and nothing is uploaded half-built.

  Record the failing output.
- [x] **Step 13** API and job entry points, Green: the handlers, the Deno entry points, the CLI and the workflow.
- [x] **Step 14** API and job entry points, Refactor while green: U1 and U6 code reused, not copied.
- [x] **Step 15** Frontend behaviour, Red:
  - **`members/gate.ts`:** the signed-out notice and sign-in link with `returnTo`, the session-expired notice, the lapsed notice and renew link, and no content rendered before the check.
  - **Voting history:** the combobox (keyboard and ARIA), the table newest first, and the seat date.
  - **Forecasts:** the week and basis text, and the too-little-data text.
  - **Saved searches:** "New" marks and delete.
  - **Sign-in:** posting the email, refusing a cross-origin `returnTo`, the sent state.
  - **Account:** download triggers the file; delete needs the typed DELETE, then shows the deleted notice.
  - **Text:** key parity in 14 locales.
  - **Workflow contract test.**
  - **`members.cy.js`:** the four access states, delete, and axe.

  Record the failing output.
- [x] **Step 16** Frontend behaviour, Green: pages, generators, styles and texts (English and Swedish by hand; the other 12 as drafts marked for a native check).
- [x] **Step 17** Frontend behaviour, Refactor while green.
- [x] **Step 18** Environment and build configuration: secret names in `config.toml` comments and the workflow `env:`; members and sign-in pages `noindex` and out of the sitemap; `npx tsc` and `npx eslint` on touched paths; the unit-scoped tests and `members.cy.js` only. The full suite runs once at Build and Test.
- [x] **Step 19** Documentation and traceability:
  - `@module` headers;
  - `ARCHITECTURE.md`, `SECURITY_ARCHITECTURE.md` and `TRANSLATION_GUIDE.md`;
  - `code-summary.md`, including the maintainer setup: the Storage bucket check, the GitHub secrets and the first manual run;
  - `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | all (setup) |
| 3–5 | AC8.4.1 |
| 6–8 | AC8.6.1, AC8.10.3, AC8.10.4 |
| 9–11 | AC8.4.1–4, AC8.6.1–2, AC8.11.1–2, AC8.11.4, AC8.10.3–4 |
| 12–14 | AC8.4.1–4, AC8.10.3–4, AC8.6.1 |
| 15–17 | AC8.4.1–4, AC8.6.1–2, AC8.11.1–2, AC8.11.4, AC8.10.3–4, AC8.5.1, AC8.12.1–2 |
| 18, 19 | all |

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

- `unit-of-work.md` (U8 and its private-store assumption), `components.md` (MembersAccessGate, MembersContentBuilder, MembersArea, PersonalDataRequests), `stories.md` (US8.4, US8.6, US8.10, US8.11)
- U1, U3, U6 and U7 code (session cookies, `isActive`, `StripePort`, `forecastReportWeek`, `briefing_issues`, `saved-searches`, `signInHref` → `/sign-in/`)
- Person's instruction on 2026-12-06: "act on assumptions and your own recommendations"

## Assumptions & Open Questions

- [assumption] Members files live in a private Supabase Storage bucket, served through the `members-file` Edge Function, not behind a CloudFront edge function.
  - It settles the open assumption in `unit-of-work.md`.
  - It needs no new AWS resources and no infrastructure-as-code.
- [assumption] Per-member votes come from the public Riksdag open-data `voteringlista` API in the nightly job. The CIA CSVs in the repo hold only party-level ballot summaries.
- [assumption] Committee forecasts use `view_riksdagen_committee_decisions.csv`, mapped by U3.
- [assumption] Deleting an account cancels the Stripe subscription at once, with no refund handling in the site. Stripe keeps its own billing records as the law requires. The privacy page (U4) already says so.
- [assumption] The download is one JSON file. Card data is never stored by the site, so it is not in it.
- [assumption] `/sign-in/` is added here because U6 links to it and no unit owned it.
