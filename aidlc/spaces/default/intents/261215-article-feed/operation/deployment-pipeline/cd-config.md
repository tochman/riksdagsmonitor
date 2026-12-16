# Deploy Configuration: article feed (US-0210)

The existing workflow `.github/workflows/deploy-netlify.yml` is kept and extended. The changes are in commit `0282876235` and are not pushed. `RELEASE_PROCESS.md` describes the whole deploy.

## What changes in the deploy job

| Order | Step | Change |
|---|---|---|
| 1 | Checkout | Also fetches `netlify.toml` and the two new scripts |
| 2 | Upload a draft deploy | Same command; it now finds the headers in `netlify.toml` |
| 3 | Check the security headers on the draft | New. A missing or wrong header stops the job before anything is published |
| 4 | Keep the live article feed index | New. Finding none is fine |
| 5 | Notify the article feed's subscribers | New. Runs after production is checked, for at most 5 minutes, and never fails the deploy |

The build job has no new step: `npm run build` writes the feed.

## Secrets

| Secret | Environment | Status |
|---|---|---|
| `NETLIFY_AUTH_TOKEN` | `production` | Set 2026-12-14; accepted by Netlify on 2026-12-15 |
| `NETLIFY_SITE_ID` | `production` | Set 2026-12-14; the deploy of 2026-12-15 answered "Project not found" |
| `FEED_SUBSCRIBERS` | `production` | Not set, on purpose |

## Security review

- **Headers:** the site gets the five security headers it lacks or only partly has today. This makes it safer. `X-Frame-Options: DENY` means that no other site can show our pages in a frame.
- **Reading from other sites:** `Access-Control-Allow-Origin: *` applies to `/feed/` only. The feed is public and uses no cookies.
- **Caching:** the cache rules in `netlify.toml` take effect for the first time too. Files in `/assets/` are kept for a year, and their names change with their content. `/sw.js` is always checked again.
- **Network:** the deploy job can reach no new address. A subscriber's address must be added by a reviewed change.
- **Permissions:** unchanged, `contents: read`.
- **Subscriber secrets:** given only to the step that notifies, and never logged.
- **`/api/*`:** still not forwarded, since that rule is commented out.
