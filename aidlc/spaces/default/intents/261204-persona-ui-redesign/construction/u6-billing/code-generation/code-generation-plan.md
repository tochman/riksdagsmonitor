# Code Generation Plan: U6 u6-billing

**Unit:** U6 `u6-billing` (service). Component: Subscription (`unit-of-work.md`, `components.md`).

**Stories:**
- US8.1: AC8.1.1, AC8.1.2.
- US8.2: AC8.2.1, AC8.2.2, AC8.2.3.
- US8.3: AC8.3.1 server side, AC8.3.3.
- US8.7: AC8.7.1, AC8.7.2, AC8.7.3.
- US8.8: AC8.8.1 for failed payment, expired subscription and already subscribed. AC8.8.2 through the 14 locales.
- US8.9: AC8.9.2.

**Not in this unit:** U8 owns the access check (AC8.4.1, AC8.4.2), download and delete (AC8.10.3, AC8.10.4) and the members pages. U8 calls this unit's `isActive` function.

**Change class:** Normal (Hack23 `Change_Management.md`). It adds payments and stores a payment-provider customer id. It needs the maintainer's review and a DCO sign-off.

## Approach

- **Runtime:** follows U1. Supabase Edge Functions (Deno) are served at `riksdagsmonitor.com/api/<function>`.
  - All logic lives in runtime-neutral modules under `supabase/functions/_shared/billing/`, which use Web-standard `Request`, `Response` and `crypto.subtle` only.
  - Stripe, Supabase and the signal store are passed in through small ports, so Vitest tests everything on Node with fakes.
  - Each `supabase/functions/<name>/index.ts` is thin Deno glue.
- **No new dependency:**
  - Stripe is called with `fetch` against its REST API, with form-encoded bodies and an API version header pinned in one constant.
  - Webhook signatures are checked with HMAC-SHA256 through `crypto.subtle`: the `Stripe-Signature` header `t=…,v1=…`, a 300-second tolerance, and a constant-time compare.
- **Secrets:**
  - Stripe keys and price ids live only in the functions' secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`.
  - The browser never sees a key.
  - Prices shown on the page (€9 a month, €90 a year) come from one plans constant. A parity test checks it against the price amounts recorded in `code-summary.md`.
- **Checkout (`billing-checkout`, POST):**
  - **Input:** `{ plan: 'monthly' | 'yearly', email? }`. When the visitor is signed in (the U1 `rm_access` cookie), the session's email is used and `email` is ignored.
  - **Checks:**
    - the Origin check from U1 `http.ts`;
    - the plan and email are validated;
    - an email that already has an active subscription gets 409 `already_subscribed`, with sign-in as the next step (AC8.8.1).
  - **Stripe Checkout session:**
    - `mode=subscription`, with the plan's price;
    - `automatic_tax[enabled]=true` and `billing_address_collection=required` (Stripe Tax, AC8.2.2);
    - `customer_email` locked, or the existing `customer` when one is known;
    - `client_reference_id` set to the account id when signed in;
    - `success_url=/api/billing-return?session_id={CHECKOUT_SESSION_ID}` and `cancel_url=/subscribe/?checkout=cancelled` (AC8.2.3).
  - **Output:** returns `{ url }`. The browser goes to Stripe, so card details never reach the site (AC8.2.1).
  - **When Stripe or Supabase is down:** 503 `signup_unavailable`.
- **Return (`billing-return`, GET):**
  1. Fetches the Checkout session from Stripe and checks it is `complete`.
  2. Finds the Supabase user by the session's customer email, or creates it with the email confirmed (admin API).
  3. Upserts the subscription row (customer id, subscription id, plan).
  4. Signs the person in: admin `generateLink` (magic link), then `verifyOtp` with its token hash, then the U1 session cookies.
  5. Redirects with 303:
     - to `/members/` when the subscription is already active (AC8.3.1);
     - otherwise to `/subscribe/?checkout=confirming`, where the page polls until the webhook confirms (AC8.3.3).
  - **Errors:**
    - a session that is unknown or not complete goes to `/subscribe/?checkout=failed`;
    - Stripe down goes to `?checkout=unavailable`.
- **Webhook (`stripe-webhook`, POST):**
  - **Checks:** the signature is verified, and a wrong or stale signature gets 400. Each event id is recorded once in `stripe_events`, so a repeated delivery is acknowledged and ignored.
  - **Handled events:**
    - `checkout.session.completed` links the customer to the account;
    - `customer.subscription.created`, `.updated` and `.deleted` copy the status, plan, `current_period_end` and `cancel_at_period_end`;
    - `invoice.payment_failed` sets `past_due` and records a payment failure signal.
  - **Other event types** are acknowledged with 200.
  - **Database down:** 500, so Stripe retries.
- **Status (`subscription-status`, GET):** returns one of:
  - `{ available: true, signedIn: false }`;
  - `{ available: true, signedIn: true, plan, status, active, currentPeriodEnd, cancelAtPeriodEnd, message }`, where `message` is one of `payment_failed`, `subscription_ended`, `cancels_on` or `null`.
  - `{ available: false }` with 503 when Supabase or Stripe can't be reached. The Subscribe page then shows "sign-up is temporarily unavailable" and disables the form, while the free site keeps working (AC8.9.2).
- **Portal (`billing-portal`, POST):**
  - **Signed in:** creates a Stripe Customer Portal session for switching between monthly and yearly and for cancelling at period end, and returns `{ url }` (AC8.7.2, AC8.7.3).
  - **Not signed in:** 401 `session_expired`.
  - **No customer yet:** 404 `no_subscription`.
- **Active rule:** `isActive(sub, now)` is true when the status is `active`, `trialing` or `past_due` and `now < currentPeriodEnd`. A cancelled-at-period-end subscription therefore stays active until that date (AC8.7.3), and a lapsed one is inactive. The pure function is exported for U7 and U8.
- **Signals:** checkout, return, webhook and payment outcomes are recorded through U1's `recordSignal`.
  - New kinds: `checkout`, `payment`, `subscription_status`.
  - A migration extends the `signal_events` kind check, and the U1 parity test is extended to match.
  - Signals never contain an email, customer id or amount.
- **Frontend:**
  - **`subscribe/index.html`:** one URL; interface text through i18next in 14 locales (the i18n direction). It is generated on the U2 frame, like the U4 content pages, and offers:
    - the free versus subscriber comparison and the two plans with prices (AC8.1.1);
    - an email field when signed out, then Continue to the payment step (AC8.1.2);
    - messages for `?checkout=cancelled` (no payment was made, try again), `confirming` (polls `subscription-status` every 3 s for up to 2 minutes, then goes to `/members/`, or says it is still confirming), `failed`, `unavailable` and `already_subscribed`.
  - **`account/index.html`:** the plan section shows the plan, the renewal date or "ends on" date, the payment-failed message, and "Change or cancel plan", which opens the portal (AC8.7.1–3). U8 adds download and delete to this page later.
  - **Browser module:** `src/browser/billing/` calls only `/api/*`.
  - **States:** the loading, error and empty states follow the U2 frame and tokens, with no inline styles, and meet WCAG 2.1 AA.

## Files

New:
- **Migration:** `supabase/migrations/20261205000001_billing.sql`:
  - `public.subscriptions`:
    - `account_id uuid primary key references auth.users on delete cascade`;
    - `plan_id` (check monthly or yearly), `status` (check against the Stripe statuses);
    - `current_period_end timestamptz`, `cancel_at_period_end boolean`;
    - `stripe_customer_id text unique`, `stripe_subscription_id text unique`, `updated_at`.
  - `public.stripe_events (event_id text primary key, type, received_at)`.
  - Row-level security on both tables, with nothing granted to `anon` or `authenticated`.
  - The `signal_events.kind` check is extended.
- **`supabase/functions/_shared/billing/`:**
  - `plans.ts`: plan ids and display prices.
  - `status.ts`: `isActive` and `statusMessage`.
  - `stripe.ts`: the `StripePort` interface and a fetch adapter, with form encoding.
  - `webhook-signature.ts`.
  - `store.ts`: the `SubscriptionStore` port and its Supabase adapter.
  - `handlers.ts`: `handleCheckout`, `handleReturn`, `handleWebhook`, `handleStatus`, `handlePortal`.
- **Entry points:** `supabase/functions/{billing-checkout,billing-return,stripe-webhook,subscription-status,billing-portal}/index.ts`.
- **Pages and browser code:**
  - `scripts/generate-content-pages/subscribe.ts` and `account.ts`;
  - the generated `subscribe/index.html` and `account/index.html`;
  - `src/browser/billing/{subscribe,account,api}.ts`.
- **Unit tests:** `tests/supabase/billing/{plans,status,stripe,webhook-signature,store,handlers}.test.ts` and `tests/supabase/migrations/billing.test.ts`, plus `tests/billing/{subscribe,account}.test.ts` for the browser modules.
- **Cypress:** `cypress/e2e/subscribe.cy.js`, which intercepts every `/api/*` call.

Changed (named here because the work can't be built without them):
- **U1 code:**
  - `supabase/functions/_shared/ops/signals.ts`: new kinds;
  - `tests/supabase/migrations/accounts-signals.test.ts`: parity with the new migration;
  - `supabase/config.toml`: function entries with `verify_jwt = false`, and the secret names in comments.
- **Text:**
  - `src/browser/i18n/locales/*.json`: `billing.*` keys in all 14 locales;
  - `i18n/text-rules.json`: the new texts.
- **Page lists:**
  - `scripts/generate-content-pages/index.ts` and `cli.ts`;
  - `vite.config.js`;
  - `scripts/sitemap-xml/render/sitemap.ts`: `subscribe/` is listed; `account/` is not listed and gets `noindex`;
  - `src/browser/main.ts`: lazy-loads the billing modules.
- **Docs:** `ARCHITECTURE.md` (billing flow and the new functions) and `TRANSLATION_GUIDE.md` (`billing.*`).

No workflow file changes. `vitest.config.js` already covers `supabase/functions/_shared/**`, and its thresholds and exclusions are unchanged.

## Steps

- [x] **Step 1** Project structure and configuration skeleton:
  - empty modules;
  - `config.toml` function entries;
  - secret names listed in comments, without values.

  (US8.1, US8.2)
- [x] **Step 2** Verify the runner and record the unit-scoped command from `unit-test-instructions.md`. It runs with no matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `tests/supabase/migrations/billing.test.ts` checks:
  - both tables and their check constraints;
  - the foreign key with cascade;
  - the unique Stripe ids;
  - row-level security on, and no grants to `anon` or `authenticated`;
  - no email or card column (AC8.10.2 boundary);
  - the extended kind check matches `SIGNAL_KINDS` (parity).

  Record the failing output.
- [x] **Step 4** Data model, Green: write the migration and extend `SIGNAL_KINDS`.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red:
  - **`store.ts` with a fake Supabase client:**
    - upsert by account;
    - find by email through the admin user lookup;
    - find by customer id;
    - record an event id once, with a duplicate reported as already seen;
    - a database error turns into `unavailable`.
  - **`stripe.ts` with a fake `fetch`:**
    - the form encoding of nested params (`line_items[0][price]`, `automatic_tax[enabled]`);
    - the auth header and the pinned version;
    - retrieving a Checkout session and creating a portal session;
    - a non-2xx answer becomes a typed error, and a network failure becomes `unavailable`.

  (AC8.2.1, AC8.2.2, NFR8)
- [x] **Step 7** Data access, Green.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red:
  - **`isActive`:**
    - active before the period end;
    - `past_due` still active within the period;
    - cancelled at period end, active until the date, then inactive;
    - `canceled`, `unpaid` or `incomplete` inactive;
    - a missing period end is inactive.
  - **`statusMessage`:** `payment_failed`, `subscription_ended`, `cancels_on` and `null` (AC8.7.3, AC8.8.1).
  - **`webhook-signature`:**
    - a valid signature passes;
    - a wrong secret fails, and so does a changed body;
    - a stale timestamp over 300 s fails;
    - a missing or malformed header fails;
    - multiple `v1` values are handled.
  - **`plans`:** prices are €9 and €90, and unknown plans are rejected.
- [x] **Step 10** Business logic, Green.
- [x] **Step 11** Business logic, Refactor while green.
- [x] **Step 12** API endpoints, Red: `tests/supabase/billing/handlers.test.ts`, with fake ports and an injected clock.
  - **`handleCheckout`:**
    - signed out with a valid email and plan gives `{ url }`, and the Stripe call carries the price, `automatic_tax`, address collection, the locked email and both URLs;
    - signed in, the session's email and `client_reference_id` are used;
    - an invalid plan or email gives 400;
    - a foreign Origin gives 403;
    - an already active email gives 409 `already_subscribed`;
    - Stripe down gives 503 `signup_unavailable`;
    - a signal is recorded.
  - **`handleReturn`:**
    - complete and active: the user is created or found, the row upserted, the cookies set, and a 303 to `/members/` (AC8.3.1);
    - complete but not yet active: 303 to `?checkout=confirming` (AC8.3.3);
    - an unknown or open session goes to `?checkout=failed`;
    - Stripe down goes to `?checkout=unavailable`;
    - a missing `session_id` gives 400.
  - **`handleWebhook`:**
    - a bad signature gives 400;
    - `checkout.session.completed` links the account;
    - a subscription update copies the plan, status, period end and cancel flag (AC8.7.2, AC8.7.3);
    - `deleted` sets the row `canceled`;
    - `invoice.payment_failed` sets `past_due` and records a failure signal;
    - a duplicate event id gets 200 with no write;
    - an unknown type gets 200;
    - the store down gives 500.
  - **`handleStatus`:** signed out; signed in and active; cancelling (`cancels_on` with the date); lapsed (`subscription_ended`); payment failed; and down, giving 503 `available: false` (AC8.7.1, AC8.9.2).
  - **`handlePortal`:** signed in gives `{ url }` with the return URL `/account/`; signed out gives 401; no customer gives 404; a foreign Origin gives 403.

  Record the failing output.
- [x] **Step 13** API endpoints, Green: the handlers and the five Deno entry points.
- [x] **Step 14** API endpoints, Refactor while green: shared error codes, and the Origin and cookie code reused from U1 instead of copied.
- [x] **Step 15** Frontend behaviour, Red:
  - **Vitest, `tests/billing/subscribe.test.ts`:**
    - renders the comparison and both prices (AC8.1.1);
    - Continue posts the chosen plan and goes to the returned URL (AC8.1.2);
    - each `?checkout=` state shows its message with a next step (AC8.2.3, AC8.8.1);
    - `confirming` polls and moves to `/members/` once active, and stops after 2 minutes with a "still confirming" message (AC8.3.3);
    - a status 503 shows "temporarily unavailable" and disables the form (AC8.9.2);
    - 409 shows "already subscribed — sign in".
  - **Vitest, `tests/billing/account.test.ts`:**
    - shows the plan and renewal date (AC8.7.1), and the "ends on" date when cancelling (AC8.7.3);
    - "Change or cancel plan" goes to the portal URL (AC8.7.2);
    - signed out sends the person to sign in.
  - **Cypress, `subscribe.cy.js`:** with `/api/*` intercepted, the page loads, a plan is chosen and the person is redirected, the cancelled message shows, the unavailable state shows, and axe passes.
  - **Text:** a key-parity test covers `billing.*` in the 14 locales (AC8.8.2).

  Record the failing output.
- [x] **Step 16** Frontend behaviour, Green: the generators, the pages, the browser modules and the locale texts. English and Swedish are written by hand; the other 12 are AI drafts marked for native check.
- [x] **Step 17** Frontend behaviour, Refactor while green.
- [x] **Step 18** Environment and build configuration:
  - add the page lists, the sitemap entry and `noindex` on `account/`;
  - run `npx tsc` (browser and scripts) and `npx eslint supabase src/browser/billing tests/supabase tests/billing scripts/generate-content-pages`;
  - run the unit-scoped tests and `subscribe.cy.js` only. The full suite runs once near the end of the intent.
- [x] **Step 18a** Security fix: sign in before paying. Added on 2026-12-06 at the person's request, after the review found that anyone could pay with someone else's email and come back signed in to that person's account.
  - **Red:** handler tests prove the takeover is closed:
    - anonymous `billing-checkout` gives 401 `session_expired`, never a Checkout URL;
    - `billing-return` never sets session cookies or creates a user;
    - a signed-in checkout uses only the session's email and account id (`client_reference_id`); a posted `email` is ignored;
    - `already_subscribed` (409) is answered only for the signed-in account's own subscription, so no email can be probed;
    - a Checkout session whose `client_reference_id` differs from the signed-in account on return is refused.
  - **Browser tests:**
    - signed out, Subscribe shows the plans plus an email form that posts to U1's `/api/auth-sign-in` with `returnTo=/subscribe/?plan=<plan>`, then shows "check your email";
    - signed in, and back from the link with `?plan=`, it starts checkout for that plan.
  - **Green:**
    - remove auto sign-in, user creation and `email_confirm` from `billing-return`;
    - it now only syncs the subscription for the signed-in account, then redirects to `/members/` when active or `?checkout=confirming` otherwise;
    - a missing session on return goes to `/subscribe/?checkout=signin`, with a message asking the person to sign in to finish;
    - the failed-return path names its own state (`?checkout=failed`) and keeps the replay record.
  - **Text:** new texts in all 14 locales.
  - **Then:** update the Cypress spec and re-run the targeted tests.
- [x] **Step 19** Documentation and traceability:
  - `@module` headers;
  - `ARCHITECTURE.md` and `TRANSLATION_GUIDE.md`;
  - `code-summary.md`, including the Stripe dashboard settings the maintainer must make: the products and prices, Stripe Tax registrations, the Customer Portal configuration (switch plans, cancel at period end), the webhook endpoint and its events, and the secrets;
  - `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | US8.1, US8.2 (setup) |
| 3–5 | AC8.10.2 boundary, NFR9 signals |
| 6–8 | AC8.2.1, AC8.2.2, NFR8 |
| 9–11 | AC8.7.3, AC8.8.1, U8's active rule |
| 12–14 | AC8.1.2, AC8.2.1–3, AC8.3.1, AC8.3.3, AC8.7.1–3, AC8.8.1, AC8.9.2 |
| 15–17 | AC8.1.1, AC8.1.2, AC8.2.3, AC8.3.3, AC8.7.1–3, AC8.8.1, AC8.8.2, AC8.9.2 |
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

- `unit-of-work.md` (U6), `components.md` (Subscription, Plan, Subscription entities), `stories.md` (US8.1–US8.3, US8.7–US8.9), `domain-design-questions.md` (Stripe Billing with Stripe Tax [Q2], €9 a month or €90 a year [Q5]), U1 plan and code (ports, session cookies, `http.ts`, signals)

## Assumptions & Open Questions

- [assumption] Plan changes and cancellation use the Stripe Customer Portal rather than our own forms. This keeps card and plan handling on Stripe and needs no more code than the portal function.
- [assumption] AC8.2.2 (tax for Sweden, Germany and the United States) is met by Stripe Tax settings. The unit tests check the Checkout parameters. The per-country amounts are a manual check in Stripe test mode by the maintainer, listed in `code-summary.md`.
- [assumption] A `past_due` subscription stays active until its period end, then lapses. This gives the reader time to update their card.
- [assumption] The Stripe products, prices, tax registrations, portal configuration and webhook endpoint are set up by the maintainer in the Stripe dashboard. The repo has no infrastructure-as-code.
