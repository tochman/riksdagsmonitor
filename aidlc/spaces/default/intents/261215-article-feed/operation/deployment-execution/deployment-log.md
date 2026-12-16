# Deployment Log: article feed (US-0210)

The article feed went live at https://riksdagsmonitor.netlify.app on 2026-12-15 at 21:44 UTC. It was also the first deploy that the workflow `deploy-netlify.yml` published.

| | |
|---|---|
| Pull request | #16, squash-merged at 21:19 UTC on the maintainer's word |
| Commit on `main` | `976d751657` |
| Run | 49650614629, from 21:22 to 21:44 UTC |
| Published deploy | `6b21b42d6fa5a5d289791aa2` |
| Restore target | `6b1fe2739454207d8d689219` (uploaded on 2026-12-14) |
| Change type | Normal |
| Database migrations | None |
| Notifications | Off; `FEED_SUBSCRIBERS` is not set |

## Failed attempts before it

All are run 49588891221, with the version of `main` before this work. Every one stopped at the upload with "Project not found", so nothing was published.

| Attempt | Time (UTC) | Changed before it |
|---|---|---|
| 1 | 16:37 | |
| 2 | 20:43 | The maintainer corrected `NETLIFY_SITE_ID` |
| 3 | 20:57 | `NETLIFY_SITE_ID` set to the ID that Netlify gives for the site |
| 4 | 21:02 | The maintainer replaced `NETLIFY_AUTH_TOKEN` |

**Cause:** the deploy job blocked `api.netlifysdk.com`. The Netlify CLI asks it which extensions the site has. When the call fails, the CLI drops the site's details and reports that the project was not found. The log of attempt 4 says `domain not allowed: api.netlifysdk.com`.

**Fix:** the host was added by name to the allowed addresses, in commit `a1079f4d3f` of pull request #16. `THREAT_MODEL.md` describes the risk, `RELEASE_PROCESS.md` describes the fault, and a test holds the list of hosts.

**Wrong turn:** the token was blamed first, and was replaced without need. Whether the first site ID was wrong is not known, since GitHub does not show saved secrets.

## Differences from the plan

- No approval was needed in GitHub. The maintainer removed that step on 2026-12-15; a merge to `main` is now the decision to publish.
- `*.netlify.app` and `api.netlifysdk.com` are the only addresses beyond those of GitHub, npm and Netlify's API that the deploy job may reach.

## Rollback

Not needed. To undo the deploy, follow `../deployment-pipeline/rollback-runbook.md` with the restore target above. That also removes the feed and the new headers, and takes the site back to the version of 2026-12-14.
