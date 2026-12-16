# Quality Gates: Netlify hosting (US-0906)

Every gate between a change and `riksdagsmonitor.netlify.app`, in order. Gates marked *existing* are unchanged; *new* ones come from `ci-config.md` (Q1) and `../infrastructure-design/cicd-pipeline.md`.

## Before merge (pull request)

| Gate | Criteria | Where | Status |
|---|---|---|---|
| Lint, types, HTML | Zero ESLint errors, `tsc --noEmit` clean, HTMLHint clean | `quality-checks.yml` | Existing |
| Unit tests and coverage | All Vitest tests pass; lines 80, statements 80, functions 70, branches 70 | `javascript-testing.yml` (path-filtered) | Existing |
| Static analysis | No new CodeQL alerts of high severity | `codeql.yml` | Existing |
| Dependencies | `dependency-review.yml` passes, including `tools/netlify-cli/package-lock.json` | `dependency-review.yml` | Existing |
| Dead code | Knip clean | `knip.yml` | Existing |
| Human review | Maintainer reviews AI-assisted code; DCO sign-off; change classified (Normal for this work) | Pull request | Existing |

## Before deploy (on `main`)

| Gate | Criteria | Where | Status |
|---|---|---|---|
| Quality Checks on the commit | Run concluded `success` for the push to `main` | `workflow_run` trigger | New |
| Unit tests on the commit | Run for the same commit concluded `success`; no run (path filter) passes; waits up to 45 minutes | Build step 0 | New |
| HTML regression guard | No known bad pattern in committed HTML | Build step 3a (from `deploy-s3.yml`) | Carried over |
| Build output | `dist/` and the files "Verify build artifacts" checks exist; Mermaid runtime present | Build steps 4a, 5 | Carried over |
| Maintainer approval | Approved in the `production` environment | Step 8 | New |
| Newest commit | `DEPLOY_SHA` equals the head of `main`, else the run ends as superseded | Step 10a | New |
| Token valid | `getCurrentUser` succeeds | Step 12 | New |

## Before and after publish

| Gate | Criteria | Where | Status |
|---|---|---|---|
| Draft probe | Entry module and first chunk return 200 with a JavaScript Content-Type within 10 tries, 15 seconds apart | Step 14 | New |
| Published id | `published_deploy.id` equals the probed draft's `deploy_id` | Step 16 | New |
| Production probe | Same probe on `https://riksdagsmonitor.netlify.app`; on failure the run fails and names the restore target | Step 17 | New |

## After deploy (scheduled or by hand)

| Gate | Criteria | Where | Status |
|---|---|---|---|
| OWASP ZAP | Weekly scan of `https://riksdagsmonitor.netlify.app` | `zap-scan.yml` | Retargeted (Q2) |
| Lighthouse | Run against `https://riksdagsmonitor.netlify.app` by default | `lighthouse-ci.yml` | Retargeted (Q2); no score requirement for this work (NFR requirements Q5) |

## Not gated in this work

- **No contract tests** for `deploy-netlify.yml`, `netlify.toml` or `tools/netlify-cli/`. This is a one-off exception (`team.md`, Testing Posture).
- **No API probe** of `/api/*` in the deploy (`team.md`, Smoke check). The FR6 end-to-end check after rollout step 3 covers it once.

## Sources

- `ci-config.md`, `ci-pipeline-questions.md`.
- `../infrastructure-design/cicd-pipeline.md`.
- `team.md`: Testing Posture, Deployment.
- `.github/workflows/`.
