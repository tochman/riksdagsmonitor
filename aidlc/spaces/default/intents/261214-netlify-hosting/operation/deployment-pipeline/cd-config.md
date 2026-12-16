# CD Configuration: Netlify hosting (US-0906)

The deployment pipeline as written. It implements `../../construction/infrastructure-design/cicd-pipeline.md` and `../../construction/infrastructure-design/infrastructure-specification.md`, with the CI gate from `../../construction/ci-pipeline/ci-config.md` and the gates in `../../construction/ci-pipeline/quality-gates.md`.

## Where it lives

| Item | Value |
|---|---|
| Branch | `feat/us-0906-netlify-deploy` (worktree `../riksdagsmonitor-us0906`), Q1 |
| Commits | `86ab658c0c` CLI pin, `928cc650ea` deploy workflow, `9b4335df80` scan targets, `c1a7eeb8b9` docs (all DCO-signed) |
| Pull request | Opened by the maintainer; Normal change |

## Files

| File | What it does |
|---|---|
| `.github/workflows/deploy-netlify.yml` | Build and deploy workflow: `workflow_run` on "Quality Checks" (main, push, success) plus `workflow_dispatch`; jobs `build` and `deploy` |
| `scripts/probe-mermaid.sh` | Probes the Mermaid loader, entry module and first chunk: 200 and a JavaScript Content-Type, 10 tries 15 seconds apart. Used on the draft and on production |
| `tools/netlify-cli/package.json`, `package-lock.json` | `netlify-cli` 27.29.0, installed with `npm ci --ignore-scripts`. Checked locally: starts without install scripts; `getSite`, `restoreSiteDeploy` and `getCurrentUser` are listed by `netlify api --list`; `--no-build`, `--json` and `--dir` exist |
| `.github/dependabot.yml` | New npm entry for `/tools/netlify-cli`, with the root entry's settings (cooldown with `exclude`, `open-pull-requests-limit: 10`, labels, groups) |
| `netlify.toml` | Comment now says Netlify builds nothing; publish directory, headers and the commented `/api/*` rule unchanged |
| `.github/workflows/zap-scan.yml`, `lighthouse-ci.yml` | Default target `https://riksdagsmonitor.netlify.app` (Lighthouse egress entry too) |
| `RELEASE_PROCESS.md` (new), `RELEASE_PROCESS-aws.md` (renamed, marked superseded) | Deploy flow, one-time setup, token renewal, rollback, troubleshooting |
| `THREAT_MODEL.md`, `SECURITY_ARCHITECTURE.md` | Netlify sections added before "Hack23 Ecosystem"; nothing removed |

## Job summary

| Job | Runs when | Permissions | Secrets | Timeout |
|---|---|---|---|---|
| `build` | Ref is `main`, and Quality Checks succeeded on a push or the run was started by hand | `contents: read`, `actions: read` | None | 90 min |
| `deploy` | After `build`; environment `production` approved; job-level concurrency `netlify-production`, no cancel in progress | `contents: read` | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`, only on the token check, draft, restore-target, publish and verify steps | 30 min |

## Infrastructure review points settled here

| Finding | How it is settled |
|---|---|
| R-10 superseded run with no newer deploy | The summary says to approve the newer run, or, if it has no deploy job, to fix that run or start the workflow by hand on `main` |
| R-11 telemetry switch | `NETLIFY_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` on the deploy job; both found in the pinned CLI's code |
| R-12 publish fallback | A later code change after a failed first run (`RELEASE_PROCESS.md`, setup step 4), not an automatic step, so no extra step holds the token |
| R-13 Dependabot settings | Copied exactly |

## Deviations from the design

- The artifact upload hosts are not listed in harden-runner. The repository's other artifact-uploading workflows under `block` (`javascript-testing.yml`, `knip.yml`, `quality-checks.yml`) list none either, so the list follows them. The first run's harden-runner report confirms it, and any blocked host that is needed is added by name.
- The draft probe and the production probe both use `scripts/probe-mermaid.sh`. The deploy job's sparse checkout fetches that script along with `tools/netlify-cli`.

## Not yet verified

The workflow has not run: no environment, secrets or Netlify settings exist yet. `actionlint` and `shellcheck` are not installed here. The YAML parses and `bash -n` passes on the script. Verification is the first run, in Deployment Execution.

## Sources

- `deployment-pipeline-questions.md`: Q1.
- `../../construction/infrastructure-design/cicd-pipeline.md`, `infrastructure-specification.md`, `reviews/review-02.md`.
- `../../construction/ci-pipeline/ci-config.md`, `quality-gates.md`.
