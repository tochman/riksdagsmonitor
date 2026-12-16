# Deployment Execution: questions (US-0906 Netlify hosting)

Inputs:
- `../deployment-pipeline/cd-config.md` and `deployment-strategy.md`: one approval per merge; draft deploy, probe, then publish.
- `../environment-provisioning/environment-inventory.md`: environment ready, Stripe deferred.

There is no Build and Test result, because the infra plan skips that stage. The workflow's own build job runs the build and its checks instead.

Pre-deployment checks found on PR #5 (2026-12-14):
- CodeQL, Knip, HTML validation and the link checker pass; the TypeScript lint is still running.
- **Netlify is building the pull request itself.** The checks `deploy/netlify`, "Header rules", "Pages changed" and "Redirect rules" come from Netlify's own build of the branch (deploy `6b1ff86957e9736fc15c134f`). The design says Netlify builds nothing and gives no PR previews (NFR8.1, NFR-design Q1), so the repository is still linked to the site in Netlify, or builds aren't stopped.
- Database migrations: already applied in Environment Provisioning (4 of 4).

## Q1. Netlify's own builds

A. Stop them now: in Netlify → Site configuration → Build & deploy, set "Stop builds" (or unlink the repository). The checks then stop appearing on pull requests. The maintainer does it
B. Leave them for now; record it as a deviation and stop them later
X. Other (please specify)

[Answer]: B. Leave them for now; recorded as a deviation, to stop later

## Q2. How does PR #5 reach `main`?

Merging starts the first deploy: Quality Checks, then the build, then the wait for approval.

A. The maintainer reviews and squash-merges PR #5 once its checks pass
B. Claude squash-merges PR #5 with `gh` once its checks pass, on the maintainer's word now (the maintainer still approves the deploy itself)
X. Other (please specify)

[Answer]: A. The maintainer reviews and squash-merges PR #5 once its checks pass

## Q3. Deployment window

A. Now: merge as soon as the checks pass, then approve the deploy when GitHub asks
B. Later: name the time
X. Other (please specify)

[Answer]: A. Now

## Consolidated Summary Confirmation

- Q1: Netlify's own branch builds and their PR checks stay on for now. This is a deviation from the design (Netlify builds nothing, no previews), recorded and to be stopped later. **Risk:** if the linked repository also builds the production branch `main`, merging PR #5 makes Netlify build `main` itself and publish it to production straight away, before and without your approval. Netlify's build of this site has never been tested (it is the one the design avoids). The first deploy would then not go through the approved path.
- Q2: you review and squash-merge PR #5 once its checks pass.
- Q3: the first deploy goes out now. After the merge, I watch Quality Checks and the build. When GitHub asks, you approve the `production` deploy. I then follow the draft probe, the publish, the published-id check and the production probe, and I write the deployment log, smoke-test results and health-check report.
- Stripe stays deferred. `/api/*` stays off until rollout step 3, so the smoke test is the Mermaid probe plus a page check, as designed.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
