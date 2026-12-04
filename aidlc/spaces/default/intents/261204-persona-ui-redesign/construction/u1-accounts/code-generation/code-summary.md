# Code Summary: U1 u1-accounts

All 17 plan steps are done, test-first. The unit's 65 tests pass, and the type check and lint exit 0.

## Files

Created:
- `supabase/config.toml`: function settings and auth settings, with the required secrets listed without values.
- `supabase/functions/deno.json`: import map pinning `npm:@supabase/supabase-js@2`.
- `supabase/migrations/20261204000001_accounts_signals.sql`: `public.signal_events`, with row-level security on and no grants to `anon` or `authenticated`.
- `supabase/functions/_shared/http.ts`: results and responses, cookies, the origin check, the safe return path, the logger and environment helpers.
- `supabase/functions/_shared/accounts/ports.ts`: `AuthPort` and its Supabase adapter.
- `supabase/functions/_shared/accounts/session-cookies.ts`: the `rm_access` and `rm_refresh` cookies.
- `supabase/functions/_shared/accounts/handlers.ts`: sign-in, callback, sign-out and session.
- `supabase/functions/_shared/ops/signals.ts`: the signal store, recording, rates, the alert check, `ops-health`, and threshold parsing.
- `supabase/functions/{auth-sign-in,auth-callback,auth-sign-out,session,ops-health}/index.ts`: Deno entry points.
- `tests/supabase/{migrations/accounts-signals,shared/http,accounts/session-cookies,accounts/handlers,ops/signals}.test.ts`

Changed:
- `vitest.config.js`: coverage `include` adds `supabase/functions/_shared/**/*.ts`, and `exclude` adds `supabase/functions/*/index.ts`. Thresholds are unchanged.
- `tsconfig.scripts.json`: `include` adds `supabase/functions/_shared/**/*.ts`, plus `allowImportingTsExtensions: true` (deviation 1).

## Key decisions

- **Handler boundary:** handlers take a structural `IncomingRequest` and return a plain `HttpResult`. `toResponse()` builds the Web `Response`, and the entry points pass the Deno `Request` straight in.
- **Signals:**
  - Kinds are `sign_in_link`, `sign_in`, `sign_up` and `session_refresh`.
  - Outcomes are `success`, `failure` (the visitor's side) and `error` (the provider's or our side). The alert uses the error rate.
  - Recording a signal never throws to the caller.
- **Session renewal:** while the access token is valid, `/api/session` re-sets `rm_refresh` with a fresh 30-day Max-Age. Tokens are rotated with Supabase only when the access token has expired, at most once an hour.
- **Error codes:** `invalid_email`, `signin_failed`, `link_expired`, `signin_unavailable`, `session_expired`, `forbidden_origin` and `method_not_allowed`. `ops-health` also returns `unauthorized` and `signals_unavailable`.

## Test coverage

| File | Tests |
|---|---|
| migrations/accounts-signals | 5 |
| shared/http | 9 |
| accounts/session-cookies | 6 |
| accounts/handlers (incl. AuthPort adapter) | 26 |
| ops/signals (incl. ops-health) | 19 |

The unit-scoped coverage of `supabase/functions/_shared/**` is 99.58% lines, 96.56% statements, 88.88% branches and 100% functions, above the unit target of 90% lines and 80% branches. The project floor of 80/80/70/70 on the full suite is checked by Build and Test.

## Tests not executed in this stage

- **The Deno entry points** (`supabase/functions/*/index.ts`) weren't type-checked or run, because no Deno CLI is available here. They are linted, and the structural client types follow supabase-js v2.
- **`supabase/config.toml`** wasn't validated with the Supabase CLI or a local stack, for the same reason.
- **`Set-Cookie` on the final Web `Response`** isn't asserted, because Vitest's happy-dom environment strips that header. Cookie values and attributes are asserted on `HttpResult` instead.
- **The full test suite and `npm run test:coverage`** are left to Build and Test.

## Deviations from the plan

1. **`.ts` import specifiers** between `_shared` modules, because Deno requires them. This needs `allowImportingTsExtensions: true` in `tsconfig.scripts.json`, which is only used with `--noEmit` in CI. Tests import with `.js`.
2. **Plain-data handler boundary** instead of Web `Request`/`Response` inside the handlers, because happy-dom drops the `Origin`, `Cookie` and `Set-Cookie` headers.
3. **Additions beyond the plan's lists:** the extra error codes and signal kinds above, the helper functions in `http.ts` and `signals.ts`, and 65 tests instead of the planned 50.
4. **`sign_up` labelling** uses a heuristic: `last_sign_in_at` within an hour of `created_at`. It only labels the signal.

## Settings the maintainer makes outside the repo

- **CloudFront:** a behaviour for `/api/*` on the riksdagsmonitor.com distribution. It forwards to the Supabase Functions URL (`https://<project-ref>.supabase.co/functions/v1/*`), rewriting `/api/<name>` to `/functions/v1/<name>`, for example with a CloudFront Function. It forwards the `Cookie` and `Origin` headers and query strings, doesn't cache, and allows all methods.
- **Supabase project:** an EU region and a signed data processing agreement. Run the migration in `supabase/migrations/`.
- **Auth settings:**
  - site URL `https://riksdagsmonitor.com`;
  - redirect allow-list `https://riksdagsmonitor.com/api/auth-callback`;
  - session inactivity timeout of 30 days;
  - magic-link email template link `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`.
- **Function secrets:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_ORIGIN`, `OPS_HEALTH_TOKEN`, and optionally `SIGNAL_ERROR_RATE_THRESHOLD` (default 0.05).
- **Deploy:** run `supabase functions deploy` for `auth-sign-in`, `auth-callback`, `auth-sign-out`, `session` and `ops-health`.
