# Deployment Log: Netlify hosting (US-0906)

The site is published from GitHub Actions to https://riksdagsmonitor.netlify.app, and `/api/*` is forwarded to the Supabase functions. The first deploy through the workflow went live on 2026-12-15 at 21:44 UTC. Forwarding went live on 2026-12-16 at 03:12 UTC.

The plan was `../deployment-pipeline/cd-config.md` and `../deployment-pipeline/deployment-strategy.md`, on the environment in `../environment-provisioning/environment-inventory.md`. There are no `build-test-results`: the infra plan skips Build and Test, and the workflow's own build job runs the build and its checks.

## What is live now

| | |
|---|---|
| Commit on `main` | `f9c208283d` (pull request #18) |
| Run | 49705174046, 2026-12-16, 02:52 to 03:13 UTC |
| Published deploy | `6b2201943528300e934640a7` |
| Restore target | `6b21fb66c5c2f898aac9dd87` |
| Change type | Normal |

## Rollout steps

| Step | State |
|---|---|
| 1. Merge the workflow and publish the first deploy | Done. Pull request #5 merged on 2026-12-14; first published deploy on 2026-12-15 |
| 2. Supabase project, migrations, functions, secrets, auth settings | Done on 2026-12-14, except Stripe, which the maintainer deferred |
| 3. Forward `/api/*`, with `/api/` left out of the security scan first | Done on 2026-12-16 with pull request #18 |
| 4. End-to-end check: sign up, sign in, members area, checkout, sign out | **Not done.** Sign-in waits for the maintainer's test; checkout waits for the Stripe keys |

## Every run of the deploy workflow

| Run | Started (UTC) | Result |
|---|---|---|
| 49307349653 | 12-14 14:19 | Failed in the build: it looked for sitemap pages that are no longer made. Fixed in #6 |
| 49317476905 | 12-14 15:07 | Failed in the build: the CIA statistics step had nothing to fill in. Step switched off in #7; US-0107 brings it back |
| 49324294137 | 12-14 15:38 | Built; the deploy was cancelled before it ran |
| 49569661692, 49571572141, 49578672754, 49580504550, 49581393193 | 12-15 14:58 to 15:51 | Built; each deploy was cancelled before it published |
| 49588807310 | 12-15 16:24 | Built, then stopped without publishing, because it found a newer commit on `main` |
| 49588891221 | 12-15 16:24 | Failed four times at the upload with "Project not found". Cause: the job blocked `api.netlifysdk.com`. Fixed in #16 |
| 49650614629 | 12-15 21:22 | **Published** `6b21b42d6fa5a5d289791aa2` (#16, article feed) |
| 49702766767 | 12-16 02:34 | **Published** `6b21fb66c5c2f898aac9dd87` (#17, documents) |
| 49705174046 | 12-16 02:52 | **Published** `6b2201943528300e934640a7` (#18, `/api/*` forwarding) |

No failed run changed the live site. The four failures at the upload are described in `../../../261215-article-feed/operation/deployment-execution/deployment-log.md`.

## Changed outside the repository

| Where | Change | When |
|---|---|---|
| Netlify | Its own builds stopped. They had started on every merge and all failed, so none was published | 12-14 |
| GitHub | The approval step on the `production` environment removed by the maintainer | 12-15 |
| Supabase | Subject and text of the two sign-in emails replaced by our own, in English and Swedish. Supabase's standard email has no code that our sign-in page can use | 12-16 |

## Differences from the plan

- **No approval for each deploy.** The plan had the maintainer approve every deploy in GitHub. Since 2026-12-15 a merge to `main` is the decision to publish. The draft check before publishing is unchanged.
- **Netlify's own builds are stopped.** The answer to Q1 was to leave them on for now. The maintainer later agreed to stop them, which is what the design asked for.
- **No preview address for pull requests.** One of the story's acceptance criteria asks for it, while the approved design says no. The criterion is still open in the story.
- **The browser part of the weekly security scan was removed**, so that it cannot press buttons on the sign-in pages. `/api/` and the sign-in pages are left out of the scan.

## Database migrations

None in these deploys. The four migrations were applied on 2026-12-14.

## Rollback

Not needed, and **never tried**. The steps are in `../deployment-pipeline/rollback-runbook.md`. Restoring `6b21fb66c5c2f898aac9dd87` turns `/api/*` forwarding off again and leaves everything in Supabase as it is, including the new emails.
