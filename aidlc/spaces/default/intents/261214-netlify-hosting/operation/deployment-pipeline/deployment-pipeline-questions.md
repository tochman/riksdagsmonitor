# Deployment Pipeline: questions (US-0906 Netlify hosting)

The deployment strategy, promotion gates, approval, rollback and the absence of feature flags are already settled:
- `../../construction/infrastructure-design/cicd-pipeline.md`: an atomic switch with a draft check, one `production` environment, the maintainer's approval, and a manual Netlify restore.
- `../../construction/ci-pipeline/ci-config.md`: the CI gate in front of the deploy.

A static site has no feature flags, and there is a single maintainer, so there are no deployment windows. This stage writes the files themselves:
- `deploy-netlify.yml`
- `tools/netlify-cli/`
- the Dependabot entry
- `netlify.toml` comments
- the ZAP and Lighthouse targets
- `RELEASE_PROCESS.md` and `RELEASE_PROCESS-aws.md`
- `THREAT_MODEL.md` and `SECURITY_ARCHITECTURE.md` sections

One thing is open: requirements OQ4, which branch carries them.

## Q1. Where are the files written?

The current checkout is `feat/us-0106-dashboard-review` with many uncommitted prebuild changes. `feat/us-0906-netlify-deploy` already holds the story docs and the two `netlify.toml` commits, based on the current `main`.

A. In a separate git worktree of `feat/us-0906-netlify-deploy` (for example `../riksdagsmonitor-us0906`). Your current checkout and its uncommitted changes are left untouched. Commits are made there with DCO sign-off, and you push and open the pull request
B. On the current branch `feat/us-0106-dashboard-review`, alongside its other changes
C. You switch the checkout to `feat/us-0906-netlify-deploy` yourself first, then the files are written there
X. Other (please specify)

[Answer]: A. Separate git worktree of `feat/us-0906-netlify-deploy`

## Consolidated Summary Confirmation

- Q1: the files are written in a separate git worktree of `feat/us-0906-netlify-deploy` at `../riksdagsmonitor-us0906`, so your current checkout and its uncommitted changes are untouched. Commits are made there with DCO sign-off and Conventional Commit prefixes. You push the branch and open the pull request, labelled as a Normal change.
- Settled in this stage, not asked: the four minor points from the infrastructure review.
  - R-10: the summary text for a superseded run whose newer commit has no deploy.
  - R-11: the Netlify CLI telemetry opt-out is named in the workflow.
  - R-12: the publish fallback is a later code change, not an automatic step.
  - R-13: the Dependabot entry copies the existing npm entry's settings exactly.
- No new tests (the one-off exception). Nothing is deployed and no Supabase command is run in this stage.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
