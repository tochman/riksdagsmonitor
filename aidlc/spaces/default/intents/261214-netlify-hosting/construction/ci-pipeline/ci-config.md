# CI Configuration: Netlify hosting (US-0906)

How continuous integration feeds the Netlify deploy. The deploy pipeline itself (build job, approval, draft, probes, publish) is designed in `../infrastructure-design/cicd-pipeline.md`; this file adds the CI gate in front of it (Q1) and moves the production scans to the Netlify address (Q2). This plan has no code generation or build-and-test stage, so the CI described here is the repository's existing CI, read from `.github/workflows/`.

## CI tool and branch strategy

| Facet | Value | Source |
|---|---|---|
| CI tool | GitHub Actions | `.github/workflows/` |
| Branch strategy | Trunk-based on `main`; short-lived `feat/*` (and older `copilot/*`, `aw/*`, `dependabot/*`, `news/*`) branches; squash-merged pull requests | `team.md`, Way of Working |
| Artifact store | GitHub Actions artifact `site-dist` (3 days), then Netlify's own deploy store | `../infrastructure-design/infrastructure-specification.md` |
| Package registry | npm (`registry.npmjs.org`); the Netlify CLI pinned in `tools/netlify-cli/` | `../infrastructure-design/cicd-pipeline.md` |

## Existing CI that stays unchanged

| Workflow | Trigger | What it checks |
|---|---|---|
| `quality-checks.yml` ("Quality Checks") | Every push to `main`, every pull request to `main` | ESLint, type checks, HTMLHint and the other blocking quality steps |
| `javascript-testing.yml` ("TypeScript & JavaScript Testing") | Push to `main` and pull requests, **path-filtered** to code, tests and build config | Type checks, Vitest with the coverage floor (80/80/70/70) |
| `codeql.yml`, `dependency-review.yml`, `knip.yml` | Pushes and pull requests (CodeQL also weekly) | Static analysis, new dependency risk, dead code |
| `test-homepage.yml`, `test-dashboard.yml`, `test-news.yml` | Path-filtered | Cypress end-to-end |

## Change 1: the deploy waits for CI on the same commit (Q1)

Trigger block of `.github/workflows/deploy-netlify.yml`, replacing `push: main` in `cicd-pipeline.md`:

```yaml
on:
  workflow_run:
    workflows: ["Quality Checks"]
    types: [completed]
    branches: [main]
  workflow_dispatch: {}
```

**Commit under deploy (`DEPLOY_SHA`)**:
- For `workflow_run` it is `github.event.workflow_run.head_sha`.
- For `workflow_dispatch` it is `github.sha` on `main`.
- Every checkout uses `ref: DEPLOY_SHA`, because a `workflow_run` job otherwise checks out the newest `main`, which may be a later commit.

**Build job condition**: `workflow_run.conclusion == 'success'` and `workflow_run.event == 'push'` (so pull-request runs of Quality Checks never deploy), or a manual start on `main`.

**New build step 0, CI gate** (before checkout):
1. List the runs of "TypeScript & JavaScript Testing" for `DEPLOY_SHA` with `gh api repos/{owner}/{repo}/actions/workflows/javascript-testing.yml/runs?head_sha=…&event=push`.
2. **No run**: the path filter skipped this commit, so continue.
3. **Run in progress or queued**: poll every 60 seconds, for up to 45 minutes.
4. **Concluded `success`**: continue.
5. **Any other conclusion, or still running after 45 minutes**: fail the run with "Tests did not pass on <sha>: <link>".
6. For a manual start, Quality Checks is checked the same way: its run on `DEPLOY_SHA` must have succeeded.

**Permissions**: the build job gets `actions: read` in addition to `contents: read`, so it can read run results. This is read-only and the token holds no write scope. It slightly widens NFR2.1/NFR2.2 ("no job needs more than `contents: read`"), recorded here.

**Newest-wins guard** (deploy step 10a) compares `DEPLOY_SHA` with the head of `main`.

**Approval timing**: the approval request now comes after Quality Checks, the unit tests (when they run) and the 15-minute build.

## Change 2: production scans test the Netlify address (Q2)

| File | Change |
|---|---|
| `zap-scan.yml` | `url` input default and the `TARGET_URL` fallback become `https://riksdagsmonitor.netlify.app`; egress stays `audit`, as designed for a DAST job |
| `lighthouse-ci.yml` | `url` input default, the `TARGET_URL` fallback and `PROD_BASE_URL` become `https://riksdagsmonitor.netlify.app`; the harden-runner entry `riksdagsmonitor.com:443` becomes `riksdagsmonitor.netlify.app:443` |
| `team.md` wording ("weekly OWASP ZAP scan of production (riksdagsmonitor.com)") | Updated through the learnings step, not by hand |

Both keep their address input, so either can still be run against another address by hand.

## Where the workflow files are written

The plan skips Code Generation. The workflow and configuration files listed in `cicd-pipeline.md` and here are written in **Deployment Pipeline**, the next stage. They then go to the maintainer as one pull request, with DCO sign-off and a Normal-change label.

## Sources

- `ci-pipeline-questions.md`: Q1, Q2.
- `../infrastructure-design/cicd-pipeline.md`, `../infrastructure-design/infrastructure-specification.md`.
- `.github/workflows/quality-checks.yml`, `javascript-testing.yml`, `zap-scan.yml`, `lighthouse-ci.yml`, `codeql.yml`, `dependency-review.yml`, `knip.yml`.
- `team.md`: Way of Working, Testing Posture.
