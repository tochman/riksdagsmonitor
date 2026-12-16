# Smoke Test Results: Netlify hosting (US-0906)

Deploy `6b2201943528300e934640a7`, live since 2026-12-16 at 03:12 UTC. Everything that was tested passed, except the subscription check, which needs the Stripe keys. **A real sign-in has not been tested.**

The checks follow `../deployment-pipeline/cd-config.md` and `../deployment-pipeline/deployment-strategy.md`, against the site and project in `../environment-provisioning/environment-inventory.md`. There are no `build-test-results` to compare with, because the infra plan skips that stage.

## In the deploy run (49705174046)

| Check | Result |
|---|---|
| Netlify token works | passed |
| Mermaid runtime on the draft | passed |
| Security headers on the draft | passed |
| Production serves the deploy that was checked | passed |
| Mermaid runtime on production | passed |

## `/api/*` by hand, after the deploy

| Request | Expected | Result |
|---|---|---|
| `/api/session`, not signed in | 200 | 200, `{"signedIn":false}` |
| `/api/members-briefings`, not signed in | 401 | 401 |
| `/api/saved-searches`, not signed in | 401 | 401 |
| `/api/ops-health` without its token | 401 | 401 |
| Sign-in with an invalid address | 400 | 400 |
| Sign-in sent from another site | 403 | 403 |
| `/api/auth-callback` without a code | back to the sign-in page | 303 to `/sign-in/?error=link_expired` |
| `/api/subscription-status` | an answer | **500** |

The sign-in requests were made right after the deploy. The others were repeated on 2026-12-16 at 08:46 UTC with the same results.

**Why the subscription check fails:** the function stops at start when the Stripe keys are missing, and the maintainer deferred them. Checkout, the billing pages and the Stripe webhook need the same keys.

## Not tested

| What | Why |
|---|---|
| Sign in with a real email, stay signed in, sign out | Needs the maintainer's inbox. On 2026-12-16 the project had no users, so nobody has signed in yet |
| Members area and saved searches for a signed-in reader | Follows from the sign-in test |
| Checkout and billing | Stripe keys are missing |
| Restoring an earlier deploy in Netlify | Not tried yet |
| The weekly security scan with its new settings | Has not run since the change |

## Known limit

Supabase's built-in email sends only to members of the Supabase organization, and only a few messages an hour. Other readers cannot sign in until an email service is connected.
