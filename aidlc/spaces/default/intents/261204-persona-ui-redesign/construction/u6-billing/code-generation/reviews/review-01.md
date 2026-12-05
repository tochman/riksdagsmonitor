## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-05T21:20:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | supabase/functions/_shared/billing/handlers.ts > handleCheckout, accountFor, signInOnce (with stripe.ts createCheckoutSession) | Account takeover by payment. An anonymous visitor can post any email (for example a victim's) to `billing-checkout`. Stripe locks that address with `customer_email`. The attacker pays with their own card. `billing-return` then runs `linkCheckout`, which finds the existing account for the paid email. `signInOnce` mints a magic-link token for that email and sets session cookies, so the attacker is signed in as the victim. Nothing proves the payer owns the mailbox, and the checkout is not bound to the browser that started it. A new address gets a pre-confirmed account (`email_confirm: true`), so a victim's address can also be squatted. The test suite has no test for this case. | Do not sign in from the return alone. Either bind the checkout to the starting browser (a random nonce in an HttpOnly cookie set by `billing-checkout`, stored in the session metadata, compared at the return) and still never auto-sign-in to an account that already existed before this checkout, or drop auto-sign-in for anonymous checkouts and send a normal sign-in link. Do not create confirmed accounts for unverified emails. Add handler tests for a foreign email and for a session started in another browser. | New |
| R-02 | Major | tests/supabase/billing/plans.test.ts:36 (and code-summary.md) | The unit's own suite fails: 1 of 95 tests in `tests/supabase/billing`, `tests/supabase/migrations` and `tests/billing`. The test expects `code-summary.md` to carry lines such as "monthly … €9" and "yearly … €90", and the summary has no such lines. tsc (scripts and browser) and eslint are clean. | Record the monthly €9 and yearly €90 Stripe prices in the setup section of `code-summary.md`, or relax the test with a stated reason. Re-run and quote the green result. Do not weaken the check silently. | New |
| R-03 | Major | supabase/functions/_shared/billing/handlers.ts > handleCheckout (409 already_subscribed) | An anonymous caller learns whether an email has an active subscription (409 against 200). The response differs by account state and nothing rate-limits it. Together with the takeover above, this lets an attacker enumerate subscribers. | Give the same response for anonymous callers whether or not the email is subscribed (for example, always go to Checkout and resolve the duplicate after authentication), or accept the leak explicitly and add rate limiting. | New |
| R-04 | Minor | supabase/functions/_shared/billing/handlers.ts > signInOnce failure branch | After a failed auto-sign-in the payer is sent to `?checkout=already_subscribed`, which names the wrong situation. The recorded `return:` event is also forgotten, so the same return address can sign in again later. | Use a dedicated state such as "paid, please sign in", and keep the replay record. | New |
| R-05 | Minor | traceability.json > AC8.2.2 | AC8.2.2 (tax for Sweden, Germany and the United States) is Deferred to a manual Stripe test-mode check, step 7 of `code-summary.md`. Only the Checkout parameters (`automatic_tax`, billing address) are unit-tested. I judge this acceptable, because the per-country amounts are Stripe's output and cannot be tested in code. | Keep it Deferred, with the maintainer named as owner. Record the result before launch. | New |

### Checked and sound

- **Webhook signature:** the check runs on the raw body before parsing, uses a 300-second tolerance, and compares in constant time with several `v1` values. Duplicate events are idempotent through `stripe_events`, and the claim is released when the database is down so Stripe's retry is processed.
- **Return replay:** `return:<session id>` is claimed once per session.
- **Redirects:** the redirect targets are fixed paths on the site origin.
- **Origin check:** it runs on both POST handlers.
- **Migration:** RLS is on with no grants to the public roles.
- **`account_id_by_email`:** it has `set search_path = ''` and only `service_role` may execute it.
- **Stored data:** no card, email or amount is stored.
- **Logs and signals:** they carry only coded fields, not emails or amounts.
- **Active rule:** `isActive` keeps access to `currentPeriodEnd` for `active`, `trialing` and `past_due`. A cancelled-at-period-end subscription keeps access until that date.
- **Team rules:** all 14 locales carry `billing`. No inline styles in the pages. `vitest.config.js` and `package.json` are unchanged.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| vitest (billing, migrations, tests/billing) | 94 pass, 1 fail (plans.test.ts:36) | Major finding above |
| tsc scripts and browser | PASS | no type errors |
| eslint (supabase, billing browser code, tests) | PASS | clean |

### Summary

The payment, signature, database and active-rule parts are carefully built. The return flow, though, lets anyone who pays with their own card for someone else's email be signed in as that person. That is a Critical flaw for a unit that takes payments. One test in the unit's own suite also fails.
