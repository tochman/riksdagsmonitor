# Code Generation Plan: U7 u7-email-and-alerts

**Unit:** U7 `u7-email-and-alerts` (service). Components: Notifier, SavedSearchAlerts, BriefingPublisher (`unit-of-work.md`, `components.md`).

**Stories:**
- US8.5: AC8.5.1 (publish and email; the members' area page that lists briefings is U8's), AC8.5.2, AC8.5.3.
- US8.12: AC8.12.1 (the save action and the API; the saved-searches list page in the members' area is U8's), AC8.12.2, AC8.12.3, AC8.12.4.

**Change class:** Normal (Hack23 `Change_Management.md`). It adds outbound email, two scheduled or dispatched workflows, and stores saved searches, so it needs the maintainer's review and a DCO sign-off.

## Approach

- **Same pattern as U1 and U6.** All logic lives in runtime-neutral modules under `supabase/functions/_shared/` (`notify/`, `alerts/`, `briefings/`), so they are easy to test.
  - The Edge Function and the two Node scripts are thin glue.
  - Supabase, Resend and the clock are passed in as ports, and Vitest tests everything with fakes.
  - Signed-in and active checks reuse U1's `AuthPort` and session cookie and U6's `isActive`; nothing is copied.
- **Email (Notifier):**
  - **Sending:** Resend is called with `fetch` (`POST https://api.resend.com/emails`, bearer `RESEND_API_KEY`), so there is no new dependency. Each send has a 10-second timeout and retries once on 5xx or a network error. 4xx answers are not retried.
  - **Logging:** every attempt is written to `email_deliveries`: kind, template, account id, status, error code and reason, time. Never the email address or the body. Failures are logged with the subscriber (account id) and the reason (AC8.5.3), and an `email` signal is recorded through U1's `recordSignal`.
  - **Templates:** they live in the repo as TypeScript modules returning subject, HTML and plain text, in English and Swedish. All inserted values are HTML-escaped. Every email has a footer explaining why it was sent, with a link to the account page.
- **Saved searches (`saved-searches` Edge Function):**
  - **Endpoints:**
    - `GET` lists the signed-in account's searches, with the number of new items and the last digest;
    - `POST {query, language}` saves one;
    - `DELETE ?id=` deletes one.
  - **Checks:**
    - a signed-in session is required (401 `session_expired`);
    - the subscription must be active (403 `subscription_ended`);
    - POST and DELETE need the U1 Origin check;
    - the query must be 2 to 200 characters after `normaliseText`, from U3;
    - the language is `en` or `sv`, and anything else falls back to `en`;
    - at most 25 searches per account (409 `too_many_searches`); a duplicate query returns the existing row.
  - **Ownership:** a DELETE of someone else's search id answers 404, the same as a missing one, so search ids reveal nothing.
- **Save button (AC8.12.1):** the homepage search (`src/browser/home/search.ts`) gets a "Save this search" button.
  - It shows only when the reader is signed in and active, using U6's `subscription-status`.
  - It posts to `saved-searches` and confirms "Saved — see your saved searches in the members' area" with a link to `/members/saved-searches/` (a U8 page).
  - Signed out, the button is replaced by a "Subscribers can get alerts for this search" link to Subscribe.
  - Its texts are in 14 locales.
- **Nightly alerts:**
  - **Script:** `scripts/send-alerts.ts` runs in a new scheduled workflow `.github/workflows/nightly-alerts.yml` (cron `0 5 * * *`, after the 03:30 data refresh, plus `workflow_dispatch`).
  - **Matching:** it reads `data/search-index.json` (U3's build output) and loads every saved search whose owner is active now (AC8.12.4). It matches each search with U3's `matchQuery` against index entries with a date after the search's `last_matched_at`.
  - **Sending:** one email per saved search per day lists the new items (AC8.12.3), and a digest row is written (unique per search and day, so a re-run never sends twice). Then `last_matched_at` moves forward and the item ids are stored so the members' area can mark them new (AC8.12.2).
  - **No sends:** searches with no new items, deleted searches and lapsed accounts get nothing.
  - **24-hour window:** the daily run gives at most 24 hours from when an item reaches the published index to the alert. The plan treats publication as the moment the item is in the deployed index; this is an assumption.
- **Weekly briefing (BriefingPublisher):**
  - **Command:** `scripts/publish-briefing.ts --file <markdown> --week <YYYY-Www>` runs in a new `workflow_dispatch` workflow `.github/workflows/publish-briefing.yml` (maintainer only, with environment protection). The markdown has front matter for `title_en` and `title_sv` and the two bodies.
  - **Publishing:**
    1. It inserts a `briefing_issues` row (published at now), which U8's members' area lists (AC8.5.1).
    2. It loads the subscribers active at that moment (AC8.5.2) and emails each one in English, with a link to the Swedish version in the members' area.
    3. Deliveries are unique per issue and account, so a re-run only retries the failed or unsent ones.
    4. A summary (sent, failed, skipped) is printed and returned as the exit status: 0 when every delivery succeeded, 2 when some failed (logged).
  - **Recipient emails:** they come from Supabase Auth through the service role, inside the script only.
- **Database:** migration `20261206000001_email_alerts.sql`.
  - Tables: `saved_searches`, `alert_digests`, `email_deliveries` and `briefing_issues`.
  - Foreign keys to `auth.users` cascade on delete, so U8's account deletion removes them.
  - RLS on, with no grants to `anon` or `authenticated`.
  - The `signal_events` kind check is extended with `email` and `alert`.
- **Workflows:**
  - both pin every action to a full commit SHA, with `step-security/harden-runner` as the first step;
  - `permissions: contents: read`;
  - secrets only: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_ORIGIN`;
  - no new third-party actions beyond checkout and setup-node, which the repo already pins.
- **Language:** alerts are sent in the language saved with each search (the page language when saved: `sv` stays Swedish, all others get English). Briefings go out in English with a Swedish link. Emails are English and Swedish only, like articles (the i18n direction). The account record stays as AC8.10.2 says: email, plan, status, saved searches.

## Files

New:
- **Migration:** `supabase/migrations/20261206000001_email_alerts.sql`.
- **Shared modules in `supabase/functions/_shared/`:**
  - `notify/resend.ts`: the port and the fetch adapter;
  - `notify/notifier.ts`: send, retry and log;
  - `notify/templates/{alert-digest,briefing}.ts` and `notify/escape.ts`;
  - `alerts/store.ts`, `alerts/handlers.ts` (the saved-searches API) and `alerts/digest.ts` (the pure matching and grouping);
  - `briefings/parse.ts` (front matter and validation), `briefings/store.ts` and `briefings/publish.ts`.
- **Edge Function:** `supabase/functions/saved-searches/index.ts`.
- **Scripts:** `scripts/send-alerts.ts` and `scripts/publish-briefing.ts` (shims) with their folders `scripts/send-alerts/` and `scripts/publish-briefing/` (cli, index).
- **Workflows:** `.github/workflows/nightly-alerts.yml` and `.github/workflows/publish-briefing.yml`.
- **Browser:** `src/browser/home/save-search.ts`.
- **Unit tests:**
  - `tests/supabase/migrations/email-alerts.test.ts`;
  - `tests/supabase/notify/{resend,notifier,templates}.test.ts`;
  - `tests/supabase/alerts/{store,handlers,digest}.test.ts`;
  - `tests/supabase/briefings/{parse,publish}.test.ts`;
  - `tests/scripts/{send-alerts,publish-briefing}.test.ts`;
  - `tests/home/save-search.test.ts`;
  - `tests/workflows/email-workflows.test.ts`, which checks the SHA pins, harden-runner first, permissions, and secrets only.
- **Cypress:** `cypress/e2e/save-search.cy.js`, with `/api/*` intercepted.

Changed (named because the work can't be built without them):
- **U1 signal kinds:** `supabase/functions/_shared/ops/signals.ts` (new kinds) and its parity test.
- **Supabase config:** `supabase/config.toml` (the function entry, and the secret names in comments).
- **Homepage search:** `src/browser/home/search.ts` mounts the save button. This touches U4's file, through one hook call only.
- **Text:** the 14 locale files (`alerts.*`) and `i18n/text-rules.json`.
- **Docs:** `ARCHITECTURE.md` (email, alerts and briefing flow) and `TRANSLATION_GUIDE.md`.

`vitest.config.js` already covers `supabase/functions/_shared/**` and `scripts/**`, and its thresholds and exclusions are unchanged. No new npm dependency.

## Steps

- [x] **Step 1** Project structure and configuration skeleton: empty modules, the `config.toml` entry, secret names listed in comments, and workflow skeletons. (US8.5, US8.12)
- [x] **Step 2** Verify the runner and record the unit-scoped command from `unit-test-instructions.md`. It runs with zero matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `email-alerts.test.ts` checks:
  - the four tables, their checks and the unique keys (one digest per search and day; one delivery per issue and account);
  - cascades from `auth.users`;
  - RLS on, with no grants to `anon` or `authenticated`;
  - no email-address or body column in `email_deliveries` (AC8.10.2 boundary);
  - the extended kind check matches `SIGNAL_KINDS`.

  Record the failing output.
- [x] **Step 4** Data model, Green: write the migration and extend `SIGNAL_KINDS`.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red:
  - **Resend adapter:** request shape, auth header, timeout, 5xx and network failures retried once, 4xx not retried, and errors typed with the code and a short reason.
  - **Alerts store:** list, save, delete by owner, duplicate query, limit, load active owners' searches, write a digest once per day, advance `last_matched_at`.
  - **Briefings store:** insert an issue, list active subscribers at a given time, upsert a delivery, list unsent and failed deliveries.

  Each store maps database errors to `unavailable`.

  (AC8.5.2, AC8.5.3, AC8.12.3, AC8.12.4)
- [x] **Step 7** Data access, Green.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red:
  - **`digest.ts`:**
    - groups new matches per search;
    - one digest per search per day, even with many items (AC8.12.3);
    - only entries after `last_matched_at`;
    - no digest when there are no new items;
    - lapsed owners and deleted searches are excluded (AC8.12.4).
  - **Templates:**
    - the English and Swedish subjects;
    - every inserted value is escaped, including `<script>` in a query or title;
    - the plain-text part is present;
    - the footer link points to `/account/`.
  - **`briefings/parse.ts`:** valid front matter; missing titles or bodies rejected with the field named; the week format.
  - **Notifier:**
    - a send success is logged as `sent`;
    - a failure is logged with the account id and reason and a signal is recorded (AC8.5.3);
    - nothing in the log or signal contains an email address.
- [x] **Step 10** Business logic, Green.
- [x] **Step 11** Business logic, Refactor while green.
- [x] **Step 12** API and job entry points, Red.
  - **`saved-searches` handlers:**
    - signed out gives 401;
    - signed in but lapsed gives 403;
    - a foreign Origin on POST or DELETE gives 403;
    - a valid save returns the row (AC8.12.1);
    - a too-short query gives 400;
    - the 26th search gives 409;
    - a duplicate returns the existing row;
    - deleting another account's id gives 404;
    - GET lists only the reader's own searches, with new-item counts;
    - the store down gives 503.
  - **`send-alerts` job, with fake ports and index:**
    - one email per search per day (AC8.12.2, AC8.12.3);
    - a re-run the same day sends nothing;
    - a lapsed subscriber gets nothing, and a deleted search gets nothing (AC8.12.4);
    - an email failure is logged and the run continues;
    - the exit code reports failures.
  - **`publish-briefing` job:**
    - publishes the issue (AC8.5.1);
    - emails only subscribers active at publish time, not one who lapsed before it (AC8.5.2);
    - a failed send is logged with the subscriber and reason and gives exit code 2 (AC8.5.3);
    - a re-run retries only the failed deliveries;
    - a bad file fails before anything is published.

  Record the failing output.
- [x] **Step 13** API and job entry points, Green: the handlers, the Deno entry point, the two CLIs and the two workflows.
- [x] **Step 14** API and job entry points, Refactor while green: shared error codes, and U1 and U6 code reused rather than copied.
- [x] **Step 15** Frontend behaviour, Red.
  - **`tests/home/save-search.test.ts`:**
    - signed in and active, the button shows, posts the query and the page language, and confirms with the members' area link;
    - signed out, it shows the Subscribe link instead;
    - lapsed, it shows the renew message;
    - a 409 at the limit shows its message;
    - a network failure shows a retry message;
    - a Swedish page saves `sv`, and any other language saves `en`.
  - **Workflow contract test:** SHA pins, harden-runner first, `contents: read`, no inline secrets.
  - **`save-search.cy.js`:** search, save, confirmation, and an axe check.
  - **Text:** `alerts.*` key parity across the 14 locales.

  Record the failing output.
- [x] **Step 16** Frontend behaviour, Green: the button, the texts (English and Swedish written by hand, the other 12 AI drafts marked for a native check), and the hook in `search.ts`.
- [x] **Step 17** Frontend behaviour, Refactor while green.
- [x] **Step 18** Environment and build configuration:
  - add the secret names to `config.toml` comments and to the workflow `env:` blocks, without values;
  - run `npx tsc` (browser and scripts) and `npx eslint` on the touched paths;
  - run the unit-scoped tests and `save-search.cy.js` only. The full suite runs once near the end of the intent.
- [x] **Step 19** Documentation and traceability:
  - `@module` headers;
  - `ARCHITECTURE.md` and `TRANSLATION_GUIDE.md`;
  - `code-summary.md`, including the maintainer setup: the Resend domain and DNS (SPF, DKIM), the `EMAIL_FROM` address, the GitHub secrets and the environment protection for `publish-briefing`;
  - `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | US8.5, US8.12 (setup) |
| 3–5 | AC8.10.2 boundary, NFR9 signals |
| 6–8 | AC8.5.2, AC8.5.3, AC8.12.3, AC8.12.4 |
| 9–11 | AC8.5.3, AC8.12.2–4, security (escaping) |
| 12–14 | AC8.5.1–3, AC8.12.1–4 |
| 15–17 | AC8.12.1, workflow rules |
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

- `unit-of-work.md` (U7), `components.md` (Notifier, SavedSearchAlerts, BriefingPublisher, EmailDelivery, SavedSearch, AlertDigest, BriefingIssue), `stories.md` (US8.5, US8.12), `domain-design-questions.md` (Resend [Q3])
- U1, U3 and U6 code (`AuthPort`, session cookies, `http.ts`, signals, `matchQuery`, `normaliseText`, `data/search-index.json`, `isActive`)
- Person's instruction on 2026-12-06: "act on assumptions and your own recommendations"

## Assumptions & Open Questions

- [assumption] Emails are sent in English or Swedish only, the same rule as articles.
  - Alerts use the language saved with each search.
  - Briefings go out in English with a link to the Swedish version.
  - No language column is added to the account, so AC8.10.2 holds.
- [assumption] "Publication" for AC8.12.2 is the moment an item is in the deployed search index. The daily 05:00 UTC run then alerts within 24 hours.
- [assumption] The briefing is written by the maintainer as one markdown file with English and Swedish parts, and published by a manually dispatched workflow behind GitHub environment protection.
- [assumption] At most 25 saved searches per account. A query must be 2 to 200 characters.
- [assumption] The members' area pages that list briefings and saved searches belong to U8. U7 provides the data and the API.
- [assumption] The maintainer sets up the Resend sending domain (SPF and DKIM), `EMAIL_FROM` and the GitHub secrets outside the repo.
