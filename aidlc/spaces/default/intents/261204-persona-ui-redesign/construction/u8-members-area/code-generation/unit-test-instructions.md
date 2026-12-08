# Unit Test Instructions: U8 u8-members-area

## Framework and setup

- **Runner:** Vitest 5, the project's existing runner (`vitest.config.js`), with happy-dom and the Web `Request`, `Response` and `fetch`. Nothing to install beyond `npm ci`.
- **Code under test:**
  - `supabase/functions/_shared/{members,privacy}/`;
  - `scripts/build-members-content/`;
  - `src/browser/members/` and `src/browser/sign-in/`;
  - the account-page additions in `src/browser/billing/account.ts`.
- **Not unit-tested:** the Deno entry points and the CLI shim are thin glue.

## How to run this unit's tests

Run from the project root. None of these check the coverage thresholds.

```bash
npx vitest run tests/supabase/migrations tests/supabase/members tests/supabase/privacy tests/supabase/billing/stripe.test.ts tests/scripts/build-members-content tests/members tests/sign-in tests/billing tests/workflows/members-workflow.test.ts tests/vite-config-page-sets.test.ts tests/generate-sitemap.test.ts
```

```bash
npx tsc -p tsconfig.scripts.json --noEmit
```

```bash
npx tsc -p tsconfig.browser.json --noEmit
```

```bash
npx eslint supabase scripts/build-members-content scripts/generate-content-pages src/browser/members src/browser/sign-in src/browser/billing tests/supabase tests/scripts tests/members tests/sign-in tests/billing tests/workflows
```

End-to-end, after building:

```bash
npx cypress run --spec cypress/e2e/members.cy.js
```

Don't run the full suite while building. It runs once at Build and Test.

## Expected tests

The Standard strategy calls for 5 to 8 tests per component.

| File | Covers | Tests |
|---|---|---|
| `tests/supabase/migrations/members-store.test.ts` | Private bucket, service-role policy, no grants | 4 |
| `tests/supabase/members/gate.test.ts` | Signed out, expired, lapsed, active, past_due in period | 6 |
| `tests/supabase/members/paths.test.ts` | Allowed paths, traversal and prefix rejected | 6 |
| `tests/supabase/members/handlers.test.ts` | 401, 401 expired, 403, 400, 404, 503, 200 no-store, briefings | 9 |
| `tests/supabase/privacy/export.test.ts` | All account tables, nothing foreign, attachment | 6 |
| `tests/supabase/privacy/delete.test.ts` | Order, Stripe failure, no subscription, Origin, confirm, cookies cleared, replay | 8 |
| `tests/supabase/billing/stripe.test.ts` (added) | `cancelSubscription`, already cancelled | 2 |
| `tests/scripts/build-members-content/riksdag-votes.test.ts` | URL, paging, pacing, retry, malformed | 6 |
| `tests/scripts/build-members-content/histories.test.ts` | Newest first, fields, mid-term start, duplicates | 6 |
| `tests/scripts/build-members-content/forecasts.test.ts` | Open matters, week and basis, too little data | 5 |
| `tests/scripts/build-members-content/upload.test.ts` | Complete-only upload, failure exit and names | 5 |
| `tests/members/*.test.ts` | Gate states, voting history combobox, forecasts text, saved searches | 14 |
| `tests/sign-in/sign-in.test.ts` | Post, cross-origin `returnTo` refused, sent state | 5 |
| `tests/billing/account-privacy.test.ts` | Download, typed confirmation, deleted notice | 5 |
| `tests/workflows/members-workflow.test.ts` | SHA pins, harden-runner first, permissions, secrets | 4 |
| `cypress/e2e/members.cy.js` | Four access states, delete, axe | 6 |

## Expected coverage targets

- **Project floor:** lines 80, statements 80, functions 70, branches 70, measured once on the full suite at Build and Test.
- **This unit's modules:** at least 90% of lines and 80% of branches.

## Mocking and stubbing

- **No network:** nothing calls Supabase, Stripe or the Riksdag API. Handlers and jobs take ports, and tests pass in-memory fakes made with `vi.fn()`.
- **Riksdag client:** tested with a fake `fetch` and a fake sleeper, so pacing tests don't wait.
- **Time:** injected.
- **Fixtures:** in `tests/fixtures/members/`.

## Test data

- Only fake values: `reader@example.org`, `acct-1`, `sub_test_1`.
- Member ids and names come from the public fixture.
- No real keys anywhere.
