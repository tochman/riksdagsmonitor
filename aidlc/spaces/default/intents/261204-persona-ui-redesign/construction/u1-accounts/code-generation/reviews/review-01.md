## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T15:29:14Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | supabase/config.toml > [auth] additional_redirect_urls; supabase/functions/_shared/accounts/handlers.ts > handleSignIn redirectTo | The email link's redirect target is `https://riksdagsmonitor.com/api/auth-callback?returnTo=...`, but the allow-list holds the bare URL with no query and no wildcard. If Supabase does not match a URL carrying a query string against that entry, it falls back to the site URL. The link would then miss the callback function, and `returnTo` and the `token_hash` flow would break. This is not tested here, and code-summary.md does not list it under untested items. | Confirm against a real Supabase project that a redirect with a `returnTo` query is accepted. If it is not, widen the allow-list entry (for example to `.../api/auth-callback**`) or carry `returnTo` another way. Add this to the untested items in code-summary.md. | New |
| R-02 | Minor | supabase/functions/_shared/accounts/handlers.ts > handleSignIn | There is no application-level throttle on `POST /api/auth-sign-in`. Anyone with a matching Origin header can trigger repeated sign-in emails to one address (email bombing) and fill `signal_events`. The only limit is Supabase's own rate limiting, which the adapter reports as 503 `signin_unavailable`. The plan does not require a throttle, but the abuse path is real. | Record the reliance on Supabase's per-email and per-IP limits as an explicit assumption. Alternatively add a CloudFront/WAF rate rule on `/api/auth-sign-in` to the maintainer's manual setup list. | New |
| R-03 | Minor | supabase/functions/_shared/accounts/handlers.ts > handleCallback | The email link is a GET that verifies and consumes the token hash. Mail-security scanners that prefetch links can use the link up before the person clicks it, which shows as a spurious `link_expired` (US8.8). The code does not mitigate this. | Note the risk in code-summary.md. Consider an interstitial page that completes sign-in with a POST, or accept the risk explicitly for the maintainer. | New |
| R-04 | Minor | tsconfig.scripts.json > compilerOptions.allowImportingTsExtensions | The option is added to a shared tsconfig. TypeScript allows it only together with `noEmit` or emit-declaration-only. code-summary.md says the file is "only used with --noEmit in CI", but that is not verified. `tsc -p tsconfig.scripts.json --noEmit` passes today. | Confirm no script emits with this config (the grep of package.json found no direct use). Otherwise move the option to a dedicated tsconfig for `supabase/`. | New |
| R-05 | Minor | supabase/config.toml > [auth.sessions] inactivity_timeout | The 30-day inactivity timeout (AC8.4.4) depends on the Supabase side, and that setting may be limited to certain plans. The `rm_refresh` cookie's Max-Age is renewed on every `/api/session` call while the access token is valid, with no call to Supabase. If the Supabase timeout is not available, a session can outlive 30 days of inactivity on the Supabase side alone. | List the plan requirement in the maintainer's settings and verify it against the real project. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/supabase/shared tests/supabase/accounts tests/supabase/ops tests/supabase/migrations` | PASS: 5 files, 65 tests | Matches code-summary.md. The assertions are real: cookie attributes, Origin match and mismatch, `safeReturnPath` rejection cases, same-body sign-in answers, RLS and grants, and no email column. |
| `npx tsc -p tsconfig.scripts.json --noEmit` | PASS, no output | The type check is clean and the code uses no `any`. |
| `npx eslint supabase tests/supabase` | PASS, no output | Lint is clean. |
| `git diff vitest.config.js` | Thresholds unchanged | The diff only adds the `_shared` coverage include and the entry-point exclusion. The floor is not lowered. |
| traceability.json targets | Present | Every OK target file exists. Deferred items name their owning units. |

### Summary

The plan's steps are implemented and the unit tests pass. On inspection, security is sound: cookies are HttpOnly, Secure and SameSite, and tokens are never logged. The Origin check on POST, the open-redirect guard, the same sign-in answer whether or not an account exists, RLS with no grants, and the bearer check on `ops-health` are all in place. The deviations are honestly stated and reasonable. The remaining points are minor: untested Supabase redirect-allow-list behaviour, no throttle on sign-in, link-prefetch risk, and a shared tsconfig option. The Deno entry points and `config.toml` were not run, which code-summary.md states.
