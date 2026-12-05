# Code Summary: U6 u6-billing

U6 adds paid subscriptions through Stripe: €9 a month or €90 a year.

- **Checkout:** happens on Stripe's own page, so card details never reach the site. Stripe Tax works out the tax from the billing address.
- **Sign in first:** the reader signs in with U1's email link before paying, so they are already signed in when they come back (Step 18a). Checkout only runs for a signed-in reader.
- **Webhook:** a signed Stripe webhook keeps the subscription status in Supabase.
- **Subscribe page:** compares the free site with a subscription and shows both plans. It has messages for a cancelled payment, a payment being confirmed, a failed payment, a reader whose account is already subscribed, a reader who needs to sign in to finish, and sign-up being temporarily unavailable.
- **Account page:** shows the plan, the renewal or end date, and a payment-failed message. Its "Change or cancel plan" button opens the Stripe Customer Portal.

Plan Steps 1–19 are done.

## Files

New:
- **Migration:** `supabase/migrations/20261205000001_billing.sql`. It creates:
  - `subscriptions`, with row-level security and no grants to `anon` or `authenticated`, and a cascade from `auth.users`;
  - `stripe_events`, which handles each webhook event only once;
  - an extended `signal_events.kind` check.
- **Shared billing code:** `supabase/functions/_shared/billing/`:
  - `plans.ts`: plan ids and prices;
  - `status.ts`: `isActive` and `statusMessage`, exported for U7 and U8;
  - `webhook-signature.ts`: HMAC-SHA256 through `crypto.subtle`, 300-second tolerance, constant-time compare;
  - `stripe.ts`: a fetch adapter with form encoding, API version 2024-06-20 and no SDK;
  - `store.ts`: the `SubscriptionStore` port and its Supabase adapter;
  - `handlers.ts`: the five handlers.
- **Edge Function entry points:** `supabase/functions/{billing-checkout,billing-return,stripe-webhook,subscription-status,billing-portal}/index.ts`, thin Deno glue reusing U1's `http.ts`, `accounts/ports.ts` and `ops/signals.ts`.
- **Browser and pages:**
  - `src/browser/billing/{api,subscribe,account}.ts`;
  - `scripts/generate-content-pages/{subscribe,account}.ts`;
  - the generated `subscribe/index.html` and `account/index.html`.
- **Tests:**
  - `tests/supabase/migrations/billing.test.ts`;
  - `tests/supabase/billing/{plans,status,webhook-signature,stripe,store,handlers}.test.ts`;
  - `tests/billing/{subscribe,account}.test.ts`;
  - `cypress/e2e/subscribe.cy.js`.

Changed:
- **Supabase:** `supabase/config.toml` (function entries, secret names) and `_shared/ops/signals.ts` (new kinds `checkout`, `payment`, `subscription_status`, plus an exported `timingSafeEqual`).
- **Text:** the 14 locale files (`billing.*`) and `i18n/text-rules.json`.
- **Page generators:** `scripts/generate-content-pages/{index,cli}.ts`.
- **Page lists:** `src/browser/main.ts` (lazy billing modules), `vite.config.js` and `scripts/sitemap-xml/render/sitemap.ts`. `subscribe/` is listed; `account/` is `noindex, nofollow`.
- **Styles:** `styles/foundation/pages.css` (`.rm-billing-*`, tokens only).
- **Docs:** `ARCHITECTURE.md` and `TRANSLATION_GUIDE.md`.
- **Existing tests:** `tests/supabase/ops/signals.test.ts`, `tests/public-pages/cli-runners.test.ts`, `tests/vite-config-page-sets.test.ts` and `tests/generate-sitemap.test.ts`.
- **Regenerated:** `sitemap.xml` (it also picks up the four U5 dashboard pages it was missing).

## Key decisions

- **No Stripe SDK and no new dependency.** The handlers take ports, so all logic is tested on Node with fakes.
- **Account takeover closed (review finding, Step 18a):**
  - `billing-checkout` gives 401 to a reader who isn't signed in. It uses only the session's email and account id (`client_reference_id`); a posted email is ignored.
  - `billing-return` never signs anyone in, creates a user or sets cookies. It refuses a checkout whose `client_reference_id` isn't the signed-in account. Each `session_id` is claimed once.
  - `already_subscribed` (409) only answers for the reader's own account, so emails can't be probed.
  - Billing has no code that creates, confirms or looks up an account, and a source-guard test keeps it that way.
  - An existing Stripe customer is attached to Checkout only when the visitor is signed in. Typing someone else's email cannot reach their customer record.
- **Allowed redirects:** the browser follows only `checkout.stripe.com`, `billing.stripe.com` or the site's own origin.
- **The active rule:**
  - `active`, `trialing` and `past_due` count as active until `current_period_end`;
  - a subscription cancelled at the period end stays active until that date.
- **Signals record outcomes only:** no email, customer id or amount.

## Test results (targeted, as the person asked)

- **Unit tests:** `npx vitest run tests/supabase/billing tests/supabase/migrations tests/billing` passes: 10 files, 95 tests. The unit plus every changed existing test: 46 files, 609 tests pass.
- **Type checks:** tsc is clean for browser and scripts.
- **Lint:** eslint is clean on all touched paths.
- **HTML and text checks:** htmlhint is clean on both pages, and `check-interface-text` passes.
- **Cypress:** `subscribe.cy.js` passes 4 of 4, including axe.
- **Full suite:** not run. It runs once near the end of the intent.

## Deviations from the plan

- **Sign in before paying (Step 18a):** added at the person's request after the first review (NOT-READY: account takeover by paying with someone else's email). The Subscribe page now sends U1's sign-in link first, and `?plan=` starts checkout when the reader comes back signed in. An expired access token on return counts as signed out (`?checkout=signin`), because the return must set no cookies.
- **Ports and error codes:** extra port methods (`ping`, `readSubscription`, `forgetEvent`), and the error codes `billing_unavailable` and `missing_session`.
- **Webhook:** a `checkout.session.completed` without `client_reference_id` is ignored, so Stripe Payment Links and checkouts created in the dashboard must not be used for these plans.
- **Kind parity test:** it lives in `billing.test.ts`; U1's parity test was in `signals.test.ts`.
- **Page generation:** the billing pages load `main.ts`, so the modules can be lazy-loaded. They are written by `generateBillingPages()`, so U4's `privacy.ts` is untouched.
- **Signed-out account page:** it shows a sign-in link instead of redirecting.

## Maintainer setup before launch (outside the repo)

1. **Stripe product:** one product with two recurring EUR prices:
   - monthly price: €9 a month, id into `STRIPE_PRICE_MONTHLY`;
   - yearly price: €90 a year, id into `STRIPE_PRICE_YEARLY`.
2. **Stripe Tax:**
   - turn it on and set the origin address and the product tax code;
   - add registrations where required (Sweden, EU OSS, US states as thresholds apply).
3. **Customer Portal:**
   - allow switching between the two prices;
   - allow cancelling at the period end only, not immediately;
   - allow updating the payment method;
   - set the return URL to `https://riksdagsmonitor.com/account/`.
4. **Webhook:**
   - endpoint `https://riksdagsmonitor.com/api/stripe-webhook`, API version 2024-06-20;
   - events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`;
   - its signing secret goes into `STRIPE_WEBHOOK_SECRET`.
5. **Function secrets:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `SITE_ORIGIN`, plus U1's `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
6. **Deploy:**
   - a CloudFront behaviour routing `/api/*` to the Supabase functions;
   - deploy the five functions;
   - apply the migration.
7. **Manual tax check (AC8.2.2):** in test mode, check the tax for a Swedish, a German and a US billing address.

## Open points

- **AC8.2.2:** the Checkout parameters are tested, but the per-country tax amounts can only be checked by hand in Stripe test mode (step 7 above).
- **Minor review findings (iteration 2), carried forward:**
  - a replayed older return can re-save stale subscription state until the next webhook corrects it;
  - a webhook for a deleted account fails the foreign key and returns 500, so Stripe retries until it gives up. It should be acknowledged instead.
- **First-time buyers:** check in staging that U1's sign-in link creates the account on first use. The sign-in-first flow depends on it.
- **`/sign-in/` and `/members/`:** neither page exists yet; both are expected from U8. They are needed before launch, because a payer returns to `/members/`.
- **Text:**
  - the 12 drafted languages need native checks and copy approval;
  - the browser `<title>` stays English.
