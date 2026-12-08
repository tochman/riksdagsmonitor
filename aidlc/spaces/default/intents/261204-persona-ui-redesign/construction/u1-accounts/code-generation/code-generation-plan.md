# Code Generation Plan: U1 u1-accounts

**Unit:** U1 `u1-accounts` (service). Components: AccountSession, OpsSignals (`unit-of-work.md`).
**Stories:** US8.3 (AC8.3.1, AC8.3.2 server side), US8.4 (AC8.4.3, AC8.4.4), US8.8 (sign-in failures, AC8.8.1 server side). The header rendering for AC8.3.2 and the translated message texts for AC8.8.2 belong to U2. AC8.4.1 and AC8.4.2 belong to U8, the access check.
**Change class:** Normal (Hack23 `Change_Management.md`). It adds a new server-side surface and handles personal data (email), so it needs the maintainer's review and a DCO sign-off.

## Approach

- **Runtime:** Supabase Edge Functions (Deno), served under the site's own domain at `riksdagsmonitor.com/api/<function>` through a CloudFront route, so the HttpOnly session cookie reaches them.
- **Browser rule:** the browser calls only these functions. Supabase keys live in the functions' secrets.
- **Testable core, thin entry points:** all logic lives in runtime-neutral modules under `supabase/functions/_shared/` that use only Web-standard `Request` and `Response`. Supabase and the signal store are passed in through small interfaces, so Vitest tests the logic on Node with fakes. Each `supabase/functions/<name>/index.ts` only builds the real Supabase client from environment secrets and calls `Deno.serve(handler)`.
- **Sign-in:** an email link (Supabase OTP / magic link). The site keeps no passwords. The account record is the Supabase Auth user, which holds only the email.
- **Session:**
  - Cookie `rm_access`: the Supabase access token, HttpOnly, Secure, SameSite=Lax, Path=/, one-hour lifetime. The U8 edge check verifies it.
  - Cookie `rm_refresh`: the refresh token, HttpOnly, Secure, SameSite=Strict, Path=/api/, Max-Age 30 days.
  - Each `session` call refreshes the tokens and renews the 30-day Max-Age, so 30 days without use ends the session (AC8.4.4). The 30-day inactivity timeout is also set on the Supabase side.
- **Security:**
  - POST functions require an `Origin` header equal to the site origin, against cross-site requests.
  - `returnTo` accepts only same-site relative paths, against open redirects.
  - Sign-in always answers the same way whether or not the email has an account, so no one can test which emails are registered.
  - Inputs are validated at the boundary, and no secrets are in code.
- **Errors:** functions return stable error codes (`invalid_email`, `signin_failed`, `link_expired`, `signin_unavailable`, `session_expired`, `forbidden_origin`). U2 maps each code to a translated message with a next step. When Supabase can't be reached, the functions answer 503 with `signin_unavailable` and the free site keeps working (NFR8).
- **OpsSignals:**
  - Every sign-in and sign-up outcome is recorded as a `SignalEvent` (kind, outcome, time; never an email or token).
  - A pure function computes success and error rates over a window, and an `ops-health` function reports them.
  - The `ops-health` function is protected by a bearer token from secrets. It logs an error-level alert when the error rate is over the threshold.
  - The threshold is `SIGNAL_ERROR_RATE_THRESHOLD`, default 0.05 over 60 minutes, because no NFR Design stage set it [assumption].

## Files

New:
- `supabase/config.toml`: function settings (`verify_jwt = false` for the cookie-based functions) and auth settings (site URL, redirect allow-list, 30-day inactivity timeout).
- `supabase/migrations/20261204000001_accounts_signals.sql`: `public.signal_events` with row-level security on and no policies for `anon` or `authenticated`, so only the service role reads or writes it.
- `supabase/functions/_shared/http.ts`: JSON responses, cookie parsing and serialising, the origin check, the safe return path.
- `supabase/functions/_shared/accounts/ports.ts`: the `AuthPort` interface, and an adapter over the Supabase client using a minimal structural type (no new npm dependency).
- `supabase/functions/_shared/accounts/session-cookies.ts`: building and clearing the two session cookies.
- `supabase/functions/_shared/accounts/handlers.ts`: `handleSignIn`, `handleCallback`, `handleSignOut`, `handleSession`.
- `supabase/functions/_shared/ops/signals.ts`: `SignalStore` port, `recordSignal`, `computeRates`, `evaluateAlert`, and the `ops-health` handler.
- `supabase/functions/{auth-sign-in,auth-callback,auth-sign-out,session,ops-health}/index.ts`: Deno entry points.
- `supabase/functions/deno.json`: an import map pinning `npm:@supabase/supabase-js@2`.
- Tests: `tests/supabase/shared/http.test.ts`, `tests/supabase/accounts/session-cookies.test.ts`, `tests/supabase/accounts/handlers.test.ts`, `tests/supabase/ops/signals.test.ts`, `tests/supabase/migrations/accounts-signals.test.ts`.

Changed (named here because the work can't be built without them):
- `vitest.config.js`: add `supabase/functions/_shared/**/*.ts` to coverage `include`, and exclude the Deno entry points `supabase/functions/*/index.ts`, which are glue like the existing CLI-shim exclusions. Thresholds are unchanged.
- `tsconfig.scripts.json`: add `supabase/functions/_shared/**/*.ts` to `include`. The Deno entry points stay outside the Node type check.

## Steps

- [x] **Step 1** Project structure and production configuration skeleton: `supabase/config.toml`, `supabase/functions/deno.json`, empty module files, and the `vitest.config.js` and `tsconfig.scripts.json` additions above. (US8.3, US8.4)
- [x] **Step 2** Verify the existing test runner and record the exact unit-scoped command from `unit-test-instructions.md`; it runs with zero matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `tests/supabase/migrations/accounts-signals.test.ts` asserts the migration creates `signal_events` (event_id uuid primary key, kind and outcome with check constraints, at timestamptz), enables row-level security, grants nothing to `anon` or `authenticated`, and stores no email column. Record the failing output. (US8.10 AC8.10.2 boundary, NFR9)
- [x] **Step 4** Data model, Green: write the migration SQL until the test passes.
- [x] **Step 5** Data model, Refactor: tidy the SQL comments while green.
- [x] **Step 6** Data access, Red: tests for `recordSignal` with a fake `SignalStore`. It stores kind, outcome and time only; it rejects unknown kinds; a store failure is logged and never thrown to the caller, so a signal outage doesn't break sign-in. Tests for the `AuthPort` Supabase adapter with a fake client: it maps OTP send, OTP verify, refresh, user lookup and sign-out, and turns network errors into `unavailable`. (NFR9, US8.8)
- [x] **Step 7** Data access, Green: implement `recordSignal` and the adapter.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red:
  - `http.ts` tests: the cookie round trip, `Origin` match and mismatch, `safeReturnPath` (accepts `/members/`; rejects `//evil.com`, `https://evil.com`, `/\\evil` and the empty string, falling back to `/members/`).
  - `session-cookies.ts` tests: the attributes of both cookies (HttpOnly, Secure, SameSite, Path, Max-Age of 3,600 and 2,592,000), and clearing sets Max-Age=0.
  - `signals.ts` tests: `computeRates` (no events, all successes, mixed, events outside the window ignored) and `evaluateAlert` at, below and above the threshold.

  (US8.4 AC8.4.3, AC8.4.4; NFR5; NFR9)
- [x] **Step 10** Business logic, Green: implement until green.
- [x] **Step 11** Business logic, Refactor while green.
- [x] **Step 12** API endpoints, Red, `tests/supabase/accounts/handlers.test.ts` with a fake `AuthPort` and `SignalStore`:
  - `handleSignIn`:
    - a valid email gives 202 with the same body whether or not an account exists (US8.3);
    - an invalid email gives 400 `invalid_email`;
    - a missing or foreign `Origin` gives 403 `forbidden_origin`;
    - the provider being down gives 503 `signin_unavailable`;
    - `returnTo` is sanitised into the email link;
    - a signal is recorded.
  - `handleCallback`:
    - a valid link sets both cookies and redirects 303 to the safe `returnTo`, by default `/members/` (AC8.3.1);
    - an expired or invalid link redirects to `/sign-in/?error=link_expired` and records a failed signal (US8.8);
    - the provider being down redirects with `signin_unavailable`.
  - `handleSignOut`:
    - clears both cookies and revokes the refresh token, giving 204 (AC8.4.3);
    - still clears the cookies when revoking fails;
    - a foreign `Origin` gives 403.
  - `handleSession`:
    - a valid access token gives `{ signedIn: true, email }` (AC8.3.2 data);
    - an expired access token with a valid refresh token is refreshed, with new cookies and the 30-day Max-Age renewed;
    - an expired refresh, or no cookies, gives `{ signedIn: false }` with the cookies cleared and `session_expired` when cookies were present (AC8.4.4);
    - the provider being down gives 503 `signin_unavailable`, with the cookies kept.
  - The `ops-health` handler: no token or a wrong token gives 401; a valid token gives the rates; over the threshold an alert is logged.

  Record the failing output.
- [x] **Step 13** API endpoints, Green: implement the handlers and the five Deno entry points.
- [x] **Step 14** API endpoints, Refactor while green: shared error-code constants, no duplicated cookie logic.
- [x] **Step 15** Frontend behaviour: none in this unit. The frame's use of `/api/session` is built and tested in U2.
- [x] **Step 16** Environment and build configuration:
  - list the required secrets in `supabase/config.toml` comments, without values: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_ORIGIN`, `OPS_HEALTH_TOKEN`, `SIGNAL_ERROR_RATE_THRESHOLD`;
  - run `npx tsc -p tsconfig.scripts.json --noEmit` and `npx eslint supabase tests/supabase`.
- [x] **Step 17** Documentation and traceability: `@module` headers on every new module, `code-summary.md` (including the manual CloudFront `/api/*` route and the Supabase project settings the maintainer must make), `source-manifest.json`, `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | US8.3, US8.4 (setup) |
| 3–5 | NFR9, AC8.10.2 boundary (no email in signals) |
| 6–8 | NFR9, US8.8 |
| 9–11 | US8.4 (AC8.4.3, AC8.4.4), NFR5, NFR9 |
| 12–14 | US8.3 (AC8.3.1, AC8.3.2 data), US8.4 (AC8.4.3, AC8.4.4), US8.8 (AC8.8.1 codes), NFR8 |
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

- `unit-of-work.md` (U1, runtime, browser rule, `/api/` route), `components.md` (AccountSession, OpsSignals), `decisions.md` (ADR-002), `requirements.md` (FR8.3, FR8.4, FR8.9, NFR5, NFR8, NFR9), `stories.md` (US8.3, US8.4, US8.8)

## Assumptions & Open Questions

- [assumption] The error-rate alert threshold is 5% over 60 minutes until the maintainer sets another (no NFR Design stage in this plan).
- [assumption] The CloudFront `/api/*` route to Supabase and the Supabase project (EU region, data processing agreement) are set up by the maintainer outside the repo, because the repo has no infrastructure-as-code. `code-summary.md` lists the exact settings.
