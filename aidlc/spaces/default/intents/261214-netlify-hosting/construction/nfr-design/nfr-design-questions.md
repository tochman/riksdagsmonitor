# NFR Design: questions (US-0906 Netlify hosting)

These questions settle the design choices that the NFR requirements in `../nfr-requirements/` leave open: how previews are kept from reaching the Netlify token (open review finding R-01 on `security-requirements.md`), where the build steps live (assumption A4 in `../../inception/requirements-analysis/requirements.md`), whether the maintainer can start a deploy by hand (OQ2), and which document gets the setup steps (OQ3).

## Q1. Keeping the Netlify token away from pull request code

A workflow triggered by `pull_request` runs the workflow file from the pull request's own branch. If the preview job holds the Netlify token (the full-account token in the `production` environment), a branch in this repository can change the workflow to print or send the token, and the maintainer's approval click approves the run, not the diff. Any check written into the workflow (for example "skip when workflow files change") can be edited away by the same branch.

A. Two workflows: the pull request workflow builds `dist/` with no secrets and uploads it as an artifact; a second workflow, started by `workflow_run`, always runs from `main`'s copy of its file, waits for the maintainer's approval in `production`, and uploads the artifact as a preview. Code from a pull request never runs where the token is
B. One workflow; the maintainer reads the pull request's workflow diff before approving each preview, and this is recorded as an accepted risk
C. No previews for now; only merges to `main` deploy, and the preview requirement (FR2) moves to a later story
X. Other (please specify)

[Answer]: C. No previews for now; only merges to `main` deploy, and the preview requirement (FR2) moves to a later story

## Q2. Where the build steps live

`deploy-s3.yml` must stay exactly as it is (requirements constraint), and the new workflow needs the same build steps (install, `npm run build`, merge `docs/` and `js/` into `dist/`, check the Mermaid runtime, bake statistics, minify). The repository already has composite actions in `.github/actions/`.

A. A new composite action `.github/actions/build-site/` with the build steps, used by the new workflows; `deploy-s3.yml` keeps its own copy, and both carry a comment to keep them in step (it moves to the composite action when AWS is retired)
B. The steps copied into the new workflow, with a comment to keep them in step with `deploy-s3.yml`
X. Other (please specify)

[Answer]: X. Other: we will not use s3

## Q3. Deploying a chosen commit by hand

Besides merges to `main` and pull requests, should the maintainer be able to start a production deploy by hand?

A. Yes: a manual start (`workflow_dispatch`) that deploys the current `main`, with the same approval, probes and publish
B. No: only merges to `main` deploy; to redeploy, the maintainer re-runs an earlier run or restores a deploy in Netlify
X. Other (please specify)

[Answer]: A. Yes: a manual start (`workflow_dispatch`) that deploys the current `main`

## Q4. Where the setup steps are documented

The maintainer's one-time setup (Netlify, GitHub environment, Supabase, Stripe), the token renewal and the rollback go into an existing document (no new Markdown file).

A. `RELEASE_PROCESS.md`, in its `## Deployment` section, which already describes production deploys with `deploy-s3.yml`; `ARCHITECTURE.md` and `SECURITY_ARCHITECTURE.md` get a short note pointing to it
B. `ARCHITECTURE.md`, in its deployment flow section
X. Other (please specify)

[Answer]: X. Other: backup the old version and add a new release process document

## Q5. What "we will not use S3" means for this work (follow-up to Q2)

The approved requirements and team practice say AWS stays production at `riksdagsmonitor.com`, and `deploy-s3.yml` stays exactly as it is, until a later story moves the domain.

A. This work retires the AWS deploy: `deploy-s3.yml` is removed, Netlify at `riksdagsmonitor.netlify.app` becomes the only deploy, and the build steps live only in the new workflow. `riksdagsmonitor.com`, its AWS resources and the GitHub Pages mirror are left to Hack23 and not touched by this repository's workflows
B. AWS is no longer our concern, but `deploy-s3.yml` stays in the repository untouched (unused by us); the build steps live only in the new workflow
C. As A, and `riksdagsmonitor.com` also moves to Netlify in this work
X. Other (please specify)

[Answer]: B. AWS is no longer our concern, but `deploy-s3.yml` stays in the repository untouched (unused by us); the build steps live only in the new workflow

## Q6. Backing up the old release process (follow-up to Q4)

A. Rename today's `RELEASE_PROCESS.md` to `RELEASE_PROCESS-aws.md`, with a line at the top saying it is superseded and kept for reference, and write a new `RELEASE_PROCESS.md` for Netlify; links to `RELEASE_PROCESS.md` elsewhere keep working
B. Keep `RELEASE_PROCESS.md` as it is and add a new `RELEASE_PROCESS-netlify.md`
X. Other (please specify)

[Answer]: A. Rename today's `RELEASE_PROCESS.md` to `RELEASE_PROCESS-aws.md`, marked superseded, and write a new `RELEASE_PROCESS.md` for Netlify

## Consolidated Summary Confirmation

- Q1: no pull request previews in this work. Only merges to `main` (and the manual start in Q3) deploy, and FR2 moves to a later story. The Netlify token is then only ever used by runs of `main`'s own workflow file.
- Q2 and Q5: AWS is no longer this repository's concern. `deploy-s3.yml` stays in the repository untouched and unused by us; the build steps live only in the new Netlify workflow, with no composite action and no keep-in-step comment.
- Q3: a manual start (`workflow_dispatch`) deploys the current `main`, with the same approval, probes and publish.
- Q4 and Q6: today's `RELEASE_PROCESS.md` is renamed to `RELEASE_PROCESS-aws.md`, marked as superseded and kept for reference, and a new `RELEASE_PROCESS.md` (asked for by the maintainer) describes the Netlify release and deploy process, the one-time setup, token renewal and rollback.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
