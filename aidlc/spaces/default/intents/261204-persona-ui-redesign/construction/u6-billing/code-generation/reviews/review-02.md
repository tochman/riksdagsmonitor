## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T00:00:00Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | supabase/functions/_shared/billing/handlers.ts > handleCheckout, accountFor, signInOnce (with stripe.ts createCheckoutSession) | Account takeover by payment. An anonymous visitor can post any email (for example a victim's) to `billing-checkout`. Stripe locks that address with `customer_email`. The attacker pays with their own card. `billing-return` then runs `linkCheckout`, which finds the existing account for the paid email. `signInOnce` mints a magic-link token for that email and sets session cookies, so the attacker is signed in as the victim. Nothing proves the payer owns the mailbox, and the checkout is not bound to the browser that started it. A new address gets a pre-confirmed account (`email_confirm: true`), so a victim's address can also be squatted. The test suite has no test for this case. | Do not sign in from the return alone. Either bind the checkout to the starting browser (a random nonce in an HttpOnly cookie set by `billing-checkout`, stored in the session metadata, compared at the return) and still never auto-sign-in to an account that already existed before this checkout, or drop auto-sign-in for anonymous checkouts and send a normal sign-in link. Do not create confirmed accounts for unverified emails. Add handler tests for a foreign email and for a session started in another browser. | Resolved (reviewer) |
| R-02 | Major | tests/supabase/billing/plans.test.ts:36 (and code-summary.md) | The unit's own suite fails: 1 of 95 tests in `tests/supabase/billing`, `tests/supabase/migrations` and `tests/billing`. The test expects `code-summary.md` to carry lines such as "monthly … €9" and "yearly … €90", and the summary has no such lines. tsc (scripts and browser) and eslint are clean. | Record the monthly €9 and yearly €90 Stripe prices in the setup section of `code-summary.md`, or relax the test with a stated reason. Re-run and quote the green result. Do not weaken the check silently. | Resolved (reviewer) |
| R-03 | Major | supabase/functions/_shared/billing/handlers.ts > handleCheckout (409 already_subscribed) | An anonymous caller learns whether an email has an active subscription (409 against 200). The response differs by account state and nothing rate-limits it. Together with the takeover above, this lets an attacker enumerate subscribers. | Give the same response for anonymous callers whether or not the email is subscribed (for example, always go to Checkout and resolve the duplicate after authentication), or accept the leak explicitly and add rate limiting. | Resolved (reviewer) |
| R-04 | Minor | supabase/functions/_shared/billing/handlers.ts > signInOnce failure branch | After a failed auto-sign-in the payer is sent to `?checkout=already_subscribed`, which names the wrong situation. The recorded `return:` event is also forgotten, so the same return address can sign in again later. | Use a dedicated state such as "paid, please sign in", and keep the replay record. | Resolved (reviewer) |
| R-05 | Minor | traceability.json > AC8.2.2 | AC8.2.2 (tax for Sweden, Germany and the United States) is Deferred to a manual Stripe test-mode check, step 7 of `code-summary.md`. Only the Checkout parameters (`automatic_tax`, billing address) are unit-tested. I judge this acceptable, because the per-country amounts are Stripe's output and cannot be tested in code. | Keep it Deferred, with the maintainer named as owner. Record the result before launch. | New |
| R-06 | Minor | supabase/migrations/20261205000001_billing.sql > comment above `stripe_events` | The comment still says a return "has signed its payer in" and "cannot sign anyone in twice". Returns no longer sign anyone in; the record now only counts the payment once. | Reword the comment to say the `return:<session id>` record counts a payment once. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u6-billing/code-generation/code-summary.md > Subscribe page bullet (line 8) | It still lists a message for "an email that is already subscribed". The 409 now means the signed-in account is already subscribed. | Reword to "the signed-in account is already subscribed". | New |
| R-08 | Minor | supabase/functions/_shared/billing/handlers.ts > handleReturn | A replayed older `session_id` from the same account re-saves that session's subscription state. It could overwrite a newer subscription's row if the account has since subscribed again. The webhook corrects it on the next event. | Optionally skip the upsert when the `return:<id>` record is a duplicate and a row with a different `stripeSubscriptionId` exists. | New |
| R-09 | Minor | supabase/functions/_shared/billing/handlers.ts > applyCheckoutCompleted | If the account was deleted, the foreign-key violation makes the upsert fail as `unavailable`. The webhook then answers 500 and Stripe retries until it gives up. | Treat a foreign-key violation as `ignored`. | New |

> R-01 Reviewer note: `handleCheckout` returns 401 before any body read or lookup when signed out. Stripe gets only `session.user.email` and `session.user.id` (as `client_reference_id`). `handleReturn` never signs in, creates a user or sets cookies, because it resolves the session with `refresh:false`. It refuses a `client_reference_id` that differs from the signed-in account. The webhook links only to `client_reference_id` and ignores sessions without one. No billing code calls createUser, generateLink or an email lookup. Tests cover each case (handlers.test.ts lines 344-410).

> R-02 Reviewer note: The `plans.test.ts` case passes; the targeted vitest run was 10 files, 106 tests, all green.

> R-03 Reviewer note: 409 `already_subscribed` is only reachable after the session is resolved, and it uses the session's own account id. Anonymous callers get 401, so an email cannot be probed.

> R-04 Reviewer note: The failed-return path goes to `?checkout=failed`, `signin` or `unavailable` and never releases the replay record (test at line 330). The record is claimed once through `recordEvent` and a unique key.

> R-05 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| vitest run tests/supabase/billing tests/supabase/migrations tests/billing | PASS: 10 files, 106 tests | The security cases and the earlier failing plans case are covered and green. |
| tsc -p tsconfig.scripts.json --noEmit | PASS: no output | No type errors. |
| eslint supabase/functions src/browser/billing tests/supabase tests/billing | PASS: no output | Clean. |

I did not run `cypress/e2e/subscribe.cy.js`; I read the browser code only. The Origin check covers POST checkout and portal. The return is a GET that refuses a foreign session, so there is no cross-site abuse path. The redirect target is always the fixed site origin plus a fixed path, so there is no open redirect.

### Summary

All four iteration 1 findings are closed. Checkout and return now work only on the signed-in account, and I found no new Critical or Major hole. Only four Minor items remain, two of them stale wording.
