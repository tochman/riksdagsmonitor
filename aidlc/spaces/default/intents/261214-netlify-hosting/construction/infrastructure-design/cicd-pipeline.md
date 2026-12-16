# CI/CD Pipeline: Netlify hosting (US-0906)

The delivery pipeline for `riksdagsmonitor.netlify.app`. It implements the NFR design in `../nfr-design/` (`security-design.md`, `performance-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`, `logical-components.md`) with the infrastructure choices in `infrastructure-design-questions.md`.

## Files this pipeline adds or changes

| File | Change |
|---|---|
| `.github/workflows/deploy-netlify.yml` | New: the build and deploy workflow |
| `tools/netlify-cli/package.json`, `tools/netlify-cli/package-lock.json` | New: the pinned Netlify CLI and its lockfile |
| `.github/dependabot.yml` | One new npm entry for `/tools/netlify-cli` |
| `netlify.toml` | Comment updated; `/api/*` rule enabled in the second change (rollout step 3) |
| `supabase/config.toml` | `site_url` and the redirect address moved to `riksdagsmonitor.netlify.app` in the second change |
| `RELEASE_PROCESS.md` (new), `RELEASE_PROCESS-aws.md` (renamed) | Release and deploy process, setup, renewal, rollback |
| `THREAT_MODEL.md`, `SECURITY_ARCHITECTURE.md` | Short Netlify sections, including the accepted egress risk |
| `deploy-s3.yml` | Untouched and unused (project rule) |

## Workflow shape

```yaml
name: Deploy to Netlify
on:
  push: { branches: [main] }
  workflow_dispatch: {}
permissions: { contents: read }
jobs:
  build:  { if: github.ref == 'refs/heads/main', runs-on: ubuntu-26.04, timeout-minutes: 90 }
  deploy: { needs: build, if: github.ref == 'refs/heads/main', environment: production,
            concurrency: { group: netlify-production, cancel-in-progress: false },
            runs-on: ubuntu-26.04, timeout-minutes: 30 }
```

There is no `pull_request` or `pull_request_target` trigger, because there are no previews in this work (NFR design Q1). Both jobs run only on `main`: a manual start from another branch ends at once instead of building for 15 minutes and then skipping the deploy. The workflow opens with a comment that says what it does and why, as the team's code style asks.

### Queued runs (newest wins)

The concurrency group is on the **deploy job only**, so builds of later merges run in parallel and only deploys queue.

How GitHub handles the group:
- The deploy job waiting for approval holds the group.
- At most one newer deploy job waits behind it. A still newer one replaces that waiting job, which is cancelled (NFR requirements Q2, "newest waits only").
- A run already deploying is never cancelled (`cancel-in-progress: false`).

A run whose approval is still open can go stale when newer commits land on `main`. Step 10a stops it:
- Right after approval, the step compares `github.sha` with the current head of `main`, read with `gh api repos/{owner}/{repo}/commits/main --jq .sha` (`GITHUB_TOKEN`, `contents: read`).
- If they differ, the job ends successfully without uploading. The summary says "Superseded by <sha>; approve the newer run".
- The newer deploy job then asks for approval.

So the maintainer can approve the oldest run (it stops cheaply) or reject it. Either way, only the newest commit is published.

## Stages and gates

| # | Job | Step | Gate (fails the run) |
|---|---|---|---|
| 1 | build | harden-runner `block`, endpoints below | Blocked egress |
| 2 | build | `actions/checkout` with `fetch-depth: 0` (the prebuild restores file times from history) and `persist-credentials: false`; `actions/setup-node` (Node 26, npm cache) | — |
| 3 | build | `npm ci` with `CYPRESS_INSTALL_BINARY=0` set on the step (no Cypress download in a deploy build) | Install error |
| 3a | build | "Guard against broken HTML regressions", copied unchanged from `deploy-s3.yml` | A known bad pattern in committed HTML |
| 4 | build | `npm run build` | Build error |
| 4a | build | "Verify build artifacts", copied unchanged from `deploy-s3.yml` (`dist/`, `dist/index.html` and the further files that step checks) | Partial `dist/` |
| 4b | build | Copy `docs/` and `js/` into `dist/` | Copy error |
| 5 | build | `test -f dist/js/lib/mermaid/mermaid.esm.min.mjs` | Mermaid runtime missing |
| 6 | build | Bake statistics, minify | Script error |
| 7 | build | Upload `dist/` as `site-dist`, `retention-days: 3` (Q3); write the build section of the summary | Upload error |
| 8 | — | **Maintainer approval** of the `production` environment | Rejected or never approved |
| 9 | deploy | harden-runner `block`, endpoints below | Blocked egress |
| 10 | deploy | `actions/checkout` with `persist-credentials: false` (for `tools/netlify-cli/` only), `actions/download-artifact` `site-dist` | Artifact expired (approval later than 3 days) |
| 10a | deploy | Newest-wins guard (see "Queued runs") | Not a failure: ends successfully as "superseded" |
| 11 | deploy | `npm ci --prefix tools/netlify-cli --ignore-scripts`, then `netlify --version` | CLI does not start |
| 12 | deploy | Pre-flight: `netlify api getCurrentUser` | 401 or 403: "token probably expired, renew it" |
| 13 | deploy | Draft: `netlify deploy --no-build --dir dist --json`; `jq` takes `deploy_id`, `deploy_url` | CLI error, credits used up |
| 14 | deploy | Probe the draft (entry module and first chunk, 10 tries, 15 seconds apart) | Probe fails, nothing published |
| 14a | deploy | `netlify api getSite`: write the currently published `published_deploy.id` to the summary as the **restore target** | API error |
| 15 | deploy | Publish: `netlify api restoreSiteDeploy` with the step-13 `deploy_id` (fallback below) | API error |
| 16 | deploy | Verify: `netlify api getSite`, `published_deploy.id` equals `deploy_id` | Mismatch |
| 17 | deploy | Probe production `https://riksdagsmonitor.netlify.app` | Probe fails: the run fails and the summary names the step-14a restore target; the maintainer restores by hand (Rollback) |
| 18 | deploy | Summary; on failure, the failed step and its advice | — |

The secrets `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` are mapped as `env:` only on steps 12, 13, 14a, 15 and 16. Step 10a uses only `GITHUB_TOKEN`.

**Restore is manual**, deliberately. An automatic restore after a failed production probe would itself be a production change that nobody approved, and it would need the token in one more step. The run fails loudly with the restore target in the summary, and the maintainer restores in one click (Rollback).

### Network access (harden-runner `block`)

| Job | Allowed endpoints |
|---|---|
| build | `api.github.com:443`, `github.com:443`, `objects.githubusercontent.com:443`, `raw.githubusercontent.com:443`, `release-assets.githubusercontent.com:443`, `registry.npmjs.org:443`, `nodejs.org:443`, plus the artifact upload hosts harden-runner reports on the first run (`*.actions.githubusercontent.com`, `*.blob.core.windows.net`, as in the repository's other artifact-uploading workflows) |
| deploy | The same GitHub and artifact hosts, `registry.npmjs.org:443`, `api.netlify.com:443`, `riksdagsmonitor.netlify.app:443`, `*.netlify.app:443` (accepted risk, Q1) |

The list is copied from `deploy-s3.yml`, minus the AWS hosts, `riksdagsmonitor.com` and the two Cypress hosts, which are not needed with `CYPRESS_INSTALL_BINARY=0`. The first run is watched in harden-runner's report; any host it lists as blocked and needed is added by name, never with a wider pattern.

The Netlify CLI's telemetry and update check are turned off with its documented switch, checked against the pinned version on the first run. If a call is still made it is blocked, which is harmless: the CLI does not fail on it.

### Publish fallback

If the pinned CLI cannot publish a draft through `restoreSiteDeploy` (step 15 fails on the first run, or step 16 shows a mismatch), the fallback is `netlify deploy --prod --no-build --dir dist --json`:
- It uploads the same downloaded `dist/` again, so nothing is rebuilt.
- Only changed files are sent, which is none against the draft.
- The production probe in step 17 then checks it.

The fallback is recorded in the workflow comment and in `RELEASE_PROCESS.md` if it is used.

## Test automation

- **No new tests** for the workflow, `netlify.toml` or `tools/netlify-cli/` (one-off exception, NFR9.1).
- **Existing quality gates are unchanged**: `quality-checks.yml` (lint, type checks, HTMLHint), `javascript-testing.yml` (unit tests and coverage), CodeQL and dependency review run on the pull request that adds this pipeline, as on every pull request.
- **The live checks**: the probes in steps 14 and 17, and the end-to-end check (FR6) after rollout step 3.

## Deployment strategy

Atomic switch:
- Netlify serves either the previous deploy or the new one, never a mix.
- The new deploy is reachable at its draft address before it is published, so it is checked before visitors see it. This gives the benefit of blue-green without a second environment.
- There is no canary, because a static site has no traffic splitting worth its cost here.

## Environment promotion

There is one environment, `production` (the GitHub environment and the Netlify site):
- The draft address acts as the short-lived pre-production check for each deploy.
- Promotion is the publish step, inside the same approved job.
- The maintainer's one approval covers upload, probe and publish.

**Trigger rules**: the publish runs for a push to `main` and for a manual start on `main` (NFR design Q3). This deliberately widens NFR3.4's original `event_name == 'push'` to "ref is `main`, event is `push` or `workflow_dispatch`". The environment's branch policy (`main` only) enforces the same rule outside the workflow file.

## Rollback

| Situation | Action | Rebuild | Credits |
|---|---|---|---|
| Production probe failed, or a bad deploy found later | Netlify → Deploys → the step-14a restore target (or the previous deploy) → "Publish deploy" | No | None (to be confirmed on the account) |
| Netlify UI unavailable | `netlify api restoreSiteDeploy` from the maintainer's machine with a known-good deploy id | No | None |
| A bad commit must not be redeployed | Revert on `main`; the next approved run deploys the revert | Yes | 15 |

A Netlify restore never touches Supabase. Supabase changes are kept backward-compatible with the previous site deploy (reliability design).

## Secrets management in CI/CD

| Secret | Store | Used by | Rotation |
|---|---|---|---|
| `NETLIFY_AUTH_TOKEN` | GitHub environment `production` | deploy job, steps 12, 13, 14a, 15, 16 | 90 days; expiry date and a reminder 7 days before are recorded in `RELEASE_PROCESS.md` |
| `NETLIFY_SITE_ID` | GitHub environment `production` | Same steps | When the site changes |
| Supabase and Stripe secrets | Supabase (set by the maintainer with the Supabase CLI) | Edge functions | Per the maintainer; never in CI |

**Environment settings**, listed in `RELEASE_PROCESS.md`:
- Required reviewer: the maintainer.
- "Prevent self-review" stays **off**, because the maintainer is also the person who merges; otherwise nobody could approve.
- Deployment branches: `main` only.
- No wait timer.

## Dependency updates

The new `.github/dependabot.yml` entry copies the existing npm entry's settings:

```yaml
- package-ecosystem: npm
  directory: /tools/netlify-cli
  schedule: { interval: daily }
  cooldown: { default-days: 1 }
  labels: [dependencies, npm]
```

Each Netlify CLI update arrives as a reviewed pull request. Merging one triggers an ordinary deploy run, which is the first real test of the new CLI version.

**Other checks on `tools/netlify-cli/`**:
- `dependency-review.yml` reviews every changed manifest and lockfile in a pull request, so it covers this lockfile as well.
- Dependabot security alerts cover every manifest in the repository.
- `knip.json` analyses the root package only. If Knip reports `tools/netlify-cli/`, the folder goes into `knip.json`'s `ignore` list with a comment.
- There is no separate `npm audit` for it, as for the rest of the repository.

**`--ignore-scripts`**: step 11 runs `netlify --version` straight after install. If the CLI does not start without its install scripts, the first run shows it. The flag is then dropped for `tools/netlify-cli/` only, and the reason is recorded in the workflow comment.

## Accepted risk

The deploy job may reach `*.netlify.app` while it holds the token (infrastructure Q1). The risk is a compromised package inside the pinned CLI sending the token to an attacker's Netlify site. It is accepted and recorded in `THREAT_MODEL.md`. Mitigations:
- the integrity-pinned lockfile
- reviewed Dependabot updates
- `--ignore-scripts`
- the 90-day token
- the token present only in steps 12, 13, 14a, 15 and 16

## Changes to upstream figures

- **Artifact retention**: NFR6.4 in the NFR requirements says 1 day. Infrastructure Q3 replaced it with 3 days, and this design uses 3.
- **Publish trigger**: NFR3.4's `event_name == 'push'` is widened to push or manual start on `main` (NFR design Q3, see Environment promotion).

## Sources

- `../nfr-design/security-design.md`, `../nfr-design/performance-design.md`, `../nfr-design/scalability-design.md`, `../nfr-design/reliability-design.md`, `../nfr-design/observability-design.md`, `../nfr-design/logical-components.md`.
- `infrastructure-design-questions.md`: Q1 to Q4.
- `.github/dependabot.yml`, `.github/workflows/deploy-s3.yml` (build steps), existing pinned action versions in `.github/workflows/`.
