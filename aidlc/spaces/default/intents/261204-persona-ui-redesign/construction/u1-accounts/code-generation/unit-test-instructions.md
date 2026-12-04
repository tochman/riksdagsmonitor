# Unit Test Instructions: U1 u1-accounts

## Framework and setup

- Vitest 5, the project's existing runner (`vitest.config.js`). The tests run on Node with happy-dom and use Node's built-in Web `Request`, `Response` and `Headers`. Nothing needs installing beyond `npm ci`.
- The code under test is the runtime-neutral modules under `supabase/functions/_shared/`. The Deno entry points (`supabase/functions/*/index.ts`) are thin glue and aren't unit-tested.

## How to run this unit's tests

Run from the project root. This command doesn't check coverage thresholds:

```bash
npx vitest run tests/supabase/shared tests/supabase/accounts tests/supabase/ops tests/supabase/migrations
```

Run the type check and lint for this unit's files as separate commands:

```bash
npx tsc -p tsconfig.scripts.json --noEmit
```

```bash
npx eslint supabase tests/supabase
```

## Expected tests

The Standard strategy calls for 5 to 8 tests per component:

| File | Covers | Tests |
|---|---|---|
| `tests/supabase/migrations/accounts-signals.test.ts` | Migration contract (table, checks, RLS, no grants, no email) | 5 |
| `tests/supabase/shared/http.test.ts` | Cookies, origin check, safe return path | 7 |
| `tests/supabase/accounts/session-cookies.test.ts` | Session cookie attributes and clearing | 6 |
| `tests/supabase/accounts/handlers.test.ts` | Sign-in, callback, sign-out and session handlers, plus the AuthPort adapter | 24 |
| `tests/supabase/ops/signals.test.ts` | Recording, rates, alert threshold, `ops-health` | 8 |

Each component has a happy path and at least two error or edge cases: an invalid email, a foreign origin, the provider down, an expired link, an expired refresh, a store failure, an unauthorised health request.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70 in `vitest.config.js`) is measured by Build and Test on the full suite with `npm run test:coverage`. This unit's run doesn't judge it.
- Target for this unit's own modules: at least 90% lines and 80% branches across `supabase/functions/_shared/**`, checked from the full-suite coverage report.

## Mocking and stubbing

- Supabase is never called. The handlers take an `AuthPort` and a `SignalStore`, and the tests pass in-memory fakes with `vi.fn()` that record calls and return chosen results, including thrown network errors for the "provider down" cases.
- Time is injected (`now: () => Date`), so window and expiry tests are deterministic with no fake timers needed.
- The environment (site origin, threshold, health token) is passed as a config object, never read from `process.env` in the modules under test.

## Test data

- Use fixed fake values only: `reader@example.org`, the origin `https://riksdagsmonitor.com`, tokens such as `access-token-1` and `refresh-token-1`. No real keys or emails appear anywhere.
- The migration test reads `supabase/migrations/20261204000001_accounts_signals.sql` as text and checks its statements.
