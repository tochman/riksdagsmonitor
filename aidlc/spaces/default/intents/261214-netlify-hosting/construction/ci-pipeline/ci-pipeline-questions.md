# CI Pipeline: questions (US-0906 Netlify hosting)

The CI tool (GitHub Actions), the branch strategy (trunk-based on `main`, squash-merged pull requests) and the gates before a merge (`quality-checks.yml`, `javascript-testing.yml`, CodeQL, dependency review, Knip) are already settled in the repository and in `team.md`. This plan has no code generation or build-and-test stage, so this stage builds on the existing CI rather than on new build results. The deploy pipeline itself is in `../infrastructure-design/cicd-pipeline.md`. Two things are open.

## Q1. Does a deploy wait for the checks on `main`?

The new deploy workflow starts on every push to `main`. Today `deploy-s3.yml` does not wait for the test workflows either. A commit can still reach `main` with failing checks: through a direct push (release automation or a trivial maintainer fix), or when `main` does not require the checks before a merge.

A. Require the checks before merge: `main`'s branch rules require `quality-checks` and `javascript-testing` (and CodeQL) to pass on the pull request. The maintainer sets this once in the repository settings, listed in `RELEASE_PROCESS.md`; the deploy trusts it. Direct pushes stay the maintainer's own responsibility
B. Also gate the deploy itself: the deploy workflow starts only after `quality-checks` and `javascript-testing` have succeeded on the same `main` commit (`workflow_run`), which adds their run time before the approval request
C. No extra gate, as today with `deploy-s3.yml`
X. Other (please specify)

[Answer]: B. Also gate the deploy: it starts only after the checks have succeeded on the same `main` commit

## Q2. Production checks that still point at `riksdagsmonitor.com`

`zap-scan.yml` (the weekly OWASP ZAP scan) and `lighthouse-ci.yml` (by default) test `riksdagsmonitor.com`, which this project no longer deploys to.

A. Point both at `https://riksdagsmonitor.netlify.app` in this work
B. Point only the weekly ZAP scan at Netlify; Lighthouse keeps its address input and is run by hand
C. Leave both unchanged; a later story moves them
X. Other (please specify)

[Answer]: A. Point both at `https://riksdagsmonitor.netlify.app` in this work

## Consolidated Summary Confirmation

- Q1: the deploy workflow starts when **Quality Checks** (which runs on every push to `main`) completes successfully on a `main` commit (`workflow_run`), plus manual starts. Its build job then checks **TypeScript & JavaScript Testing** for the same commit: it must have succeeded, the job waits up to 45 minutes while it is still running, and it fails if that workflow failed. That workflow is path-filtered, so a commit that changes only HTML, content or docs has no test run and deploys after Quality Checks alone. The newest-wins guard compares the triggering run's commit (`workflow_run.head_sha`), not `github.sha`.
- Q2: `zap-scan.yml` and `lighthouse-ci.yml` default to `https://riksdagsmonitor.netlify.app` (the target address, its egress entry and `PROD_BASE_URL`); both keep their address input.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
