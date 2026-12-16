## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-netlify-hosting/construction/infrastructure-design/cicd-pipeline.md > Workflow shape (`concurrency`), Stages and gates row 8 | R-01. Row 8 says an approval can be "superseded by a newer run". With `concurrency: {group: netlify-production, cancel-in-progress: false}` that is wrong. A run waiting for approval still holds the group, so a newer run queues behind it. Only a third pending run cancels the second. An unapproved old run (approval timeout up to 30 days, artifact expiry 3 days) blocks every later merge. If the maintainer approves it late, it publishes an older commit, and its artifact may already have expired. | Define the behaviour explicitly. For example, drop the group and add a "newest wins" guard: the deploy job compares `github.sha` with the `main` head and skips if it is stale. Or document that the maintainer must reject or approve the oldest run first. Correct row 8 and add the rule to `RELEASE_PROCESS.md`. | Resolved (reviewer) |
| R-02 | Major | cicd-pipeline.md > Stages and gates rows 15-17; Rollback | R-02. Row 17 says "Probe fails, so restore", but no step records the previously published deploy id. Steps 12-16 save only the new `deploy_id`, and no restore step is listed. The Rollback table makes restore a manual action. The pipeline therefore contradicts itself, and the time between a bad publish and the maintainer's fix is unspecified. | Either add a step that captures `published_deploy.id` via `getSite` at pre-flight, plus an `if: failure()` automatic `restoreSiteDeploy` of that id, or state that row 17 only fails the run and the restore is manual. Record in the summary what happened. | Resolved (reviewer) |
| R-03 | Major | cicd-pipeline.md > Stages and gates rows 2-6 versus `.github/workflows/deploy-s3.yml` | R-03. The build steps are not equivalent to `deploy-s3.yml`. The design drops "Guard against broken HTML regressions", and "Verify build artifacts" (`dist/index.html`, `rss.xml`, `sitemap*.html`, `political-intelligence*.html`, `dist/news`, `dist/cia-data`). The only gate kept is the Mermaid file check (row 5). The S3 checkout uses `fetch-depth: 0`, and row 2 does not say whether full history is needed. Without these gates, a partial `dist/` can be published after approval. The probes check only the entry module and the first chunk. | Port the guard and verify steps into the build job, or state with evidence why each is dropped. Specify `fetch-depth` for the build checkout. Align the `netlify.toml` command comment with the final decision. | Resolved (reviewer) |
| R-04 | Major | cicd-pipeline.md > Stages and gates rows 1 and 3 | R-04. The build job's harden-runner lists "GitHub, npm, Node and artifact hosts". `deploy-s3.yml` also allows `download.cypress.io` and `cdn.cypress.io`, and the repository's `npm ci` downloads the Cypress binary. `netlify.toml` sets `CYPRESS_INSTALL_BINARY=0`, but the workflow design never sets it. Under `egress-policy: block` the first build will fail or hang at `npm ci`. The build's other hosts (`riksdagsmonitor.com`, `raw.githubusercontent.com`, `release-assets.githubusercontent.com`) are not justified either. | List the exact build-job endpoints. Set `CYPRESS_INSTALL_BINARY=0` in the build job, or allow the Cypress hosts. Confirm that the prebuild needs no other network host. | Resolved (reviewer) |
| R-05 | Minor | cicd-pipeline.md > Stages and gates row 9 and 11-13 | R-05. The Netlify CLI sends telemetry and update checks to hosts that `block` mode drops. This can stall or log errors. The deploy job's checkout (row 10) does not state `persist-credentials: false`, although the job holds the token. | Set the CLI telemetry and update-check opt-outs in the env. Set `persist-credentials: false` on the deploy checkout. | Resolved (reviewer) |
| R-06 | Minor | infrastructure-specification.md > Cost; cicd-pipeline.md > Rollback table | R-06. "Drafts and restores free (15 credits only per production deploy)" is unverified. A draft upload may also cost credits, and the 1,000-credit sizing and the "about 50 deploys" figure depend on it. | Mark the credit cost of drafts and restores as unconfirmed, or confirm it before the stage closes. Make the pre-flight or the summary show the credits used. | Resolved (reviewer) |
| R-07 | Minor | cicd-pipeline.md > Stages and gates row 15; infrastructure-specification.md > Assumptions to confirm | R-07. Publishing a draft with `restoreSiteDeploy` is an unverified assumption. The design has no fallback if that API call does not promote a CLI draft. | Name the fallback, for example `netlify deploy --prod --no-build` of the same `dist/`, which uploads again but works. Say who confirms the assumption and when. | Resolved (reviewer) |
| R-08 | Minor | cicd-pipeline.md > Workflow shape; `../nfr-design/performance-design.md` NFR6.4 | R-08. The `build` job has no `if`, so a manual run from a non-`main` branch builds for more than 15 minutes and then skips the deploy. The upstream NFR6.4 still says retention is 1 day while this design uses 3 days (Q3). | Add `if: github.ref == 'refs/heads/main'` to the build job as well. Note the NFR6.4 override where later stages will read it. | Resolved (reviewer) |
| R-09 | Minor | cicd-pipeline.md > Files this pipeline adds or changes; Dependency updates | R-09. `tools/netlify-cli/` is a new npm project that the existing root lint, Knip and `npm audit` jobs may or may not scan. There is no statement of how `tools/netlify-cli/package-lock.json` gets vulnerability checks beyond Dependabot. | Say whether dependency review and Knip scan the folder, or add an explicit note that they do not. | Resolved (reviewer) |
| R-10 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/infrastructure-design/cicd-pipeline.md > Queued runs (newest wins), step 10a | The guard compares `github.sha` with the head of `main` and ends successfully when they differ. If the newest commit's build failed or was cancelled, no newer deploy job exists. The older approved run then ends as "superseded", and nothing is published until someone fixes the build. The summary text "approve the newer run" is wrong in that case. | Word the summary to cover "the newer run has no deploy job; fix its build or re-run the deploy". Optionally compare against the newest commit whose build succeeded. | New |
| R-11 | Minor | cicd-pipeline.md > Network access (last paragraph) | The Netlify CLI telemetry and update-check switch is called "documented" but not named. The deploy job runs in `block` mode, so an unnamed switch leaves the first-run result to chance. | Name the exact environment variables or flags in the workflow design, for example the CLI's telemetry opt-out and the update-notifier opt-out. | New |
| R-12 | Minor | cicd-pipeline.md > Publish fallback, steps 15-16 | It is not stated whether the fallback runs inside the same run on failure of step 15 or 16, or is a later workflow edit. The text "recorded in the workflow comment if used" suggests an edit. As an in-run fallback it would need the token in one more step. | State that it is a code change after a failed first run, or add the fallback as a conditional step and list it among the steps that receive the secrets. | New |
| R-13 | Minor | cicd-pipeline.md > Dependency updates (YAML snippet) | The text says the new entry copies the existing npm entry's settings. The existing entry has `cooldown.exclude: ["*"]` and `open-pull-requests-limit: 10`. The snippet sets a plain 1-day cooldown and omits the limit, so the two entries behave differently. | Copy the existing settings exactly, or say that the difference is deliberate. | New |

> R-01 Reviewer note: The concurrency group is now on the deploy job only. The stale-run behaviour is spelled out: the group holder is approved or rejected first, and step 10a ends a stale run without publishing. The residual edge case is the new minor finding 1.

> R-02 Reviewer note: Step 14a records the current published deploy id as the restore target. Restore is stated to be manual, and the summary names the target. This is internally consistent with the Rollback table.

> R-03 Reviewer note: Steps 3a and 4a copy the HTML guard and the artifact verification from `deploy-s3.yml`. `fetch-depth: 0` is specified with the reason (prebuild restores file times).

> R-04 Reviewer note: The build endpoint list is explicit and matches `deploy-s3.yml` minus the AWS, `riksdagsmonitor.com` and Cypress hosts. `CYPRESS_INSTALL_BINARY=0` is set on the install step, and the first run is checked against the harden-runner report.

> R-05 Reviewer note: `persist-credentials: false` is set on both checkouts. The telemetry opt-out is now mentioned, but the switch is not named (see minor finding 2).

> R-06 Reviewer note: The credit cost of drafts and restores is marked unverified, with the 25 versus 50 deploys impact stated and a check on the account before the first deploy.

> R-07 Reviewer note: The publish fallback (`netlify deploy --prod --no-build --dir dist`) is named and the assumption is listed under "Assumptions to confirm". How the fallback is invoked is unclear (see minor finding 3).

> R-08 Reviewer note: The build job now has the `main` guard, and the NFR6.4 retention override is recorded under "Changes to upstream figures".

> R-09 Reviewer note: The pipeline says that dependency review and Dependabot cover the lockfile and that Knip and `npm audit` do not.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| none defined for this stage | not run | Cross-checked by hand against `deploy-s3.yml` (egress list, build steps, `fetch-depth`), `knip.json` (root-only entry and project globs), `dependency-review.yml` and `.github/dependabot.yml`. |

### Summary

All nine first-pass findings are resolved. The newest-wins guard works with the job-level concurrency group, because the approval holder either publishes or stops cheaply, and the manual restore is consistent across the steps, summary and Rollback table. Only minor wording and precision gaps remain, and none blocks implementation.

READY
