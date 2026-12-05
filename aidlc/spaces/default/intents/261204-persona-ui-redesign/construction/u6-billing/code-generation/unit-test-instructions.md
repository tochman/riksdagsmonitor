# Unit Test Instructions: U6 u6-billing

## Framework and setup

- **Runner:** Vitest 5, the project's existing runner (`vitest.config.js`). Tests run on Node with happy-dom and Node's Web `Request`, `Response`, `Headers` and `crypto.subtle`. Nothing needs installing beyond `npm ci`.
- **Code under test:** the runtime-neutral modules under `supabase/functions/_shared/billing/` and the browser modules under `src/browser/billing/`. The Deno entry points are thin glue and are not unit-tested.

## How to run this unit's tests

Run from the project root. These commands don't check coverage thresholds.

```bash
npx vitest run tests/supabase/billing tests/supabase/migrations tests/billing
```

```bash
npx tsc -p tsconfig.scripts.json --noEmit
```

```bash
npx tsc -p tsconfig.browser.json --noEmit
```

```bash
npx eslint supabase src/browser/billing tests/supabase tests/billing scripts/generate-content-pages
```

End-to-end, after `npm run build`:

```bash
npx cypress run --spec cypress/e2e/subscribe.cy.js
```

Don't run the full suite while building. It runs once near the end of the intent.

## Expected tests

The Standard strategy calls for 5 to 8 tests per component.

| File | Covers | Tests |
|---|---|---|
| `tests/supabase/migrations/billing.test.ts` | Tables, checks, cascade, RLS, no grants, no email or card, kind parity | 6 |
| `tests/supabase/billing/plans.test.ts` | Prices, unknown plan | 3 |
| `tests/supabase/billing/status.test.ts` | `isActive`, `statusMessage` | 8 |
| `tests/supabase/billing/webhook-signature.test.ts` | Valid, wrong secret, changed body, stale, malformed, multiple v1 | 6 |
| `tests/supabase/billing/stripe.test.ts` | Form encoding, headers, retrieve, portal, errors | 6 |
| `tests/supabase/billing/store.test.ts` | Upsert, lookups, event once, unavailable | 6 |
| `tests/supabase/billing/handlers.test.ts` | Checkout, return, webhook, status, portal | about 30 |
| `tests/billing/subscribe.test.ts` | Plans, continue, states, polling, unavailable, already subscribed | 8 |
| `tests/billing/account.test.ts` | Plan and dates, portal, signed out | 5 |
| `cypress/e2e/subscribe.cy.js` | Click path, cancelled, unavailable, axe | 4 |

Each component covers the happy path and at least two error or edge cases, for example a bad signature, a duplicate event, Stripe down, the database down, an already-subscribed email or a lapsed subscription.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70) is measured once on the full suite near the end of the intent.
- Target for this unit's modules: at least 90% lines and 80% branches across `supabase/functions/_shared/billing/**` and `src/browser/billing/**`.

## Mocking and stubbing

- **No outside calls:** Stripe and Supabase are never called. The handlers take a `StripePort`, a `SubscriptionStore`, an `AuthPort` (from U1) and a `SignalStore`, and the tests pass in-memory fakes built with `vi.fn()`.
- **The Stripe adapter:** it is tested with a fake `fetch` that records the URL, headers and body.
- **Webhook signatures:** the tests sign payloads with the test secret through `crypto.subtle`, so verification runs for real.
- **Time:** time is injected (`now: () => Date`).
- **Browser tests:** they stub `fetch` and `location`, and polling uses fake timers.

## Test data

- **Fake values only:** `reader@example.org`, `cus_test_1`, `sub_test_1`, `cs_test_1`, `evt_test_1`, `whsec_test`, `price_monthly_test`.
- **No real keys or emails** appear anywhere.
