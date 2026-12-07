# Unit Test Instructions: U6 u6-subscriber-gate

How to run U6's tests. Standard strategy: 5–8 tests per component, plus a fixture-page integration test of the whole path.

## Prerequisites

- Node from `.nvmrc`; `npm ci` once. No build or server is needed: every test runs in Vitest with happy-dom.

## Unit-scoped command (run on every Red, Green and Refactor step)

```bash
npx vitest run tests/public-pages/dashboard-access-policy.test.ts tests/public-pages/members-access.test.ts tests/public-pages/dashboard-gate.test.ts tests/public-pages/dashboard-gate-texts.test.ts tests/public-pages/dashboard-gate-page.test.ts tests/design-foundation/session-state.test.ts tests/members/gate.test.ts tests/cia-csv-contracts.test.ts tests/billing/account.test.ts
```

Before a step creates its test file, run the same command without the files that do not exist yet. `tests/members/gate.test.ts`, `tests/cia-csv-contracts.test.ts` and `tests/billing/account.test.ts` are regression checks: U6 must not change their results. `tests/design-foundation/session-state.test.ts` keeps its existing frame tests and gains 2 for clearing the access cache when the frame's session check finds the visitor signed out (Step 6, decided 2026-12-07).

`tests/setup.ts` replaces `sessionStorage` with a no-op mock for every test, so the tests that need the cache put in an in-memory `Storage` with `vi.stubGlobal('sessionStorage', …)` and `vi.unstubAllGlobals()` after each test.

## Tests by component

| Component | File | Tests |
|---|---|---|
| DashboardAccessPolicy | `tests/public-pages/dashboard-access-policy.test.ts` | 6 |
| accessFromStatus and cache (MembersAccess) | `tests/public-pages/members-access.test.ts` | 8 |
| DashboardGate states and notices | `tests/public-pages/dashboard-gate.test.ts` | 8 |
| Gate texts | `tests/public-pages/dashboard-gate-texts.test.ts` | 4 |
| Fixture-page integration | `tests/public-pages/dashboard-gate-page.test.ts` | 5 |

Each component has the happy path and at least two edge cases: an unknown slug, a network error, a 503, cache expiry at 5 minutes, a malformed cached value, sign-out, a free dashboard.

## Mocking and test data

- Inject a `vi.fn<BillingFetch>` that maps the URL to `{ status, body }` and returns `new Response(JSON.stringify(body), { status })`, as `stubFetch` does in `tests/members/gate.test.ts`. Use the exact answer shapes from `supabase/functions/_shared/billing/handlers.ts`: `{ available: true, signedIn: false }` when signed out, a 503 `{ available: false }` when unavailable.
- Use `vi.useFakeTimers()` and `vi.setSystemTime()` for the 5-minute cache; clear `sessionStorage` before each test.
- Load the fixture pages from `tests/fixtures/public-pages/gate/` through `tests/public-pages/fixtures.ts`.
- Initialise i18n with `initI18n({ language: 'en', applyToDocument: false, resources: { en } })`, and with `ar` for the right-to-left test.

## Rendered checks

None in this unit. The gate states at 360 and 1600 px in both themes are checked in Cypress by U5 (on the real pages) and by U9's conformance suite.

## Coverage

The project floor (lines 80, statements 80, functions 70, branches 70) is measured by Build and Test on the full suite of the assembled project, once, just before merge. It is not judged by this unit's run, and the thresholds are never lowered.
