# Deployment Strategy: article feed (US-0210)

The site is switched in one go to a deploy that was first checked on its own test address. There is no gradual rollout, as the site is static. The change is classified as **Normal**.

## Path to production

| Step | Who | Goes on when |
|---|---|---|
| Pull request | Claude opens it when the maintainer says so | All checks pass |
| Review and merge | Maintainer | The maintainer has reviewed the code |
| Build | Automatic | The checks on `main` pass and the site builds |
| Approval in `production` | Maintainer | The maintainer approves the run |
| Draft | Automatic | Mermaid and the security headers work on the test address |
| Publish | Automatic | Production serves the checked deploy |

## Order for this first deploy

1. The maintainer corrects `NETLIFY_SITE_ID`, or the token if the id is right.
2. The pull request is reviewed and merged.
3. The maintainer approves the new run. The run already waiting, 49588807310, is then outdated and would publish nothing.

To test the corrected setting before the merge, approve run 49588807310 first. It publishes the site without the feed.

## Checks after the deploy

1. `https://riksdagsmonitor.netlify.app/feed/v1/index.json` answers and lists the two articles of 2026-12-15 with text and evidence.
2. Both article files answer.
3. `node scripts/probe-headers.ts https://riksdagsmonitor.netlify.app` succeeds.

## Turning notifications on

Not part of this deploy. When Torgny can receive them, add its address and secret as `RELEASE_PROCESS.md` describes.
