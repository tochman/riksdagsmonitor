# Health Check Report: Netlify hosting (US-0906)

The site was healthy on 2026-12-16 at about 08:47 UTC, five and a half hours after deploy `6b2201943528300e934640a7`. Subscription status is the one address that fails. Each address was fetched from the maintainer's computer, once unless noted.

It covers the Netlify site and the Supabase project in `../environment-provisioning/environment-inventory.md`, deployed as `../deployment-pipeline/cd-config.md` and `../deployment-pipeline/deployment-strategy.md` describe. No `build-test-results` exist for this work.

## Pages and files

| Address | Status | Time |
|---|---|---|
| `/` (four times) | 200 | 0.30 to 0.70 s |
| `/news/` | 200 | 0.64 s |
| `/sign-in/` | 200 | 0.17 s |
| `/members/` | 200 | 0.51 s |
| `/account/` | 200 | 0.44 s |
| `/rss.xml` | 200 | 0.41 s |
| `/sitemap.xml` | 200 | 0.54 s |
| `/feed/v1/index.json` | 200 | 0.47 s |
| `/js/lib/mermaid-init.mjs` | 200 | 0.36 s |

## Supabase functions through the site

| Address | Status | Time |
|---|---|---|
| `/api/session` | 200 | 0.61 s |
| `/api/members-briefings` | 401, as expected | 0.55 s |
| `/api/saved-searches` | 401, as expected | 0.54 s |
| `/api/ops-health` | 401, as expected | 0.32 s |
| `/api/auth-callback` | 303, as expected | 0.80 s |
| `/api/subscription-status` | **500**, Stripe keys missing | 0.38 s |

## Security headers on the start page

`Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy` are all present.

## Limits of this check

It shows one moment. Nothing watches the site or the functions continuously yet; that is the subject of the next step, Observability Setup.
