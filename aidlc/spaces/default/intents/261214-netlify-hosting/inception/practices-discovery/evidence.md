# Practices Discovery Evidence

> Lead: `aidlc-pipeline-deploy-agent`, who wrote the draft and did the integration. Collaborators are off for this scope, so there were no support reviews and no contribution files. The maintainer's interview (`practices-discovery-questions.md`, Q1 to Q8, summary confirmed "Looks correct") settled the open points. This is a re-run: the baseline is the practices affirmed on 2026-12-04 (`aidlc/spaces/default/memory/team.md`, and the hard rules in `project.md`). Snapshot: commit `418f9b2590` on `feat/us-0106-dashboard-review`, inspected 2026-12-14. No tests or builds were run. AI-DLC's own files and `.thadeus/` were ignored.

## Sources

### Reverse-engineering artifacts (upstream)

The last reverse-engineering run was a focused scan on 2026-12-08 (commit `5e114186`, intent dashboard-value-review). None of them covers Netlify; `supabase/functions/` is recorded only as shallow.

| Artifact | What it contributed |
|---|---|
| `aidlc/spaces/default/codekb/riksdagsmonitor/code-structure.md` | Source layout and the `scripts/` shim-to-folder pattern, still accurate; the documentation map (deploy and release behaviour described in `Article-Generation.md`, `RELEASE_PROCESS.md`) |
| `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` | Hosting today: S3 bucket in us-east-1 plus CloudFront, OIDC role `GithubWorkFlowRole`, GitHub Pages as DR, no IaC; Supabase edge functions (Deno) behind `/api/*`; Bash deploy glue (`deploy-s3.sh`, `fix-s3-mimetypes.sh`) |
| `aidlc/spaces/default/codekb/riksdagsmonitor/dependencies.md` | External services and criticality: AWS S3/CloudFront/IAM in account 172017021075 "critical for production"; Supabase, Stripe and the email provider "medium (paid tier only)", with the frame failing safe when the session check fails; dependency risk "no IaC" |
| `aidlc/spaces/default/codekb/riksdagsmonitor/code-quality-assessment.md` | CI/CD rated good (harden-runner, SHA pins, OIDC, SBOM and SLSA); concern that `deploy-s3.yml` is manual only and differs from deploy-on-merge; 90-minute deploy timeout; testing gaps for the Bash deploy scripts; TD-12 no IaC |
| `aidlc/spaces/default/codekb/riksdagsmonitor/architecture.md` | Deploy flow (step 7 of the data flow); "deploy by manual dispatch" as a key decision; security implication (c): no IaC for S3, CloudFront or IAM; improvement: add IaC |
| `aidlc/spaces/default/codekb/riksdagsmonitor/business-overview.md` | The paid tier (Stripe payments, Supabase accounts) that makes `/api/*` forwarding necessary; end-user personal data now processed by Supabase, Stripe and the email provider (GDPR context for where the backend runs) |

### Repository evidence inspected directly

- **Story**: `docs/features/epic-09-release-and-deployment.md`, US-0906 (line 78) with its five acceptance criteria and notes, and US-0905 (staging with deploy on merge, planned).
- **Git**: `git log --since=2026-12-04` on the current branch and on `origin/main`; `git branch -a`; commit trailers of the last commits; `git log --name-status` for `.github/workflows`, `supabase`, `netlify.toml`, `package.json`, `vitest.config.js`, `eslint.config.js`; `git remote -v`.
- **Hosting configuration**: `netlify.toml` (new, commits `db45a54ea4`, `418f9b2590`), `CNAME`, `supabase/` (`config.toml`, 16 functions, `migrations/`).
- **Workflows**: `deploy-s3.yml` in full; triggers, secrets and environments of `nightly-alerts.yml`, `nightly-members-content.yml`, `publish-briefing.yml`, `lighthouse-batch.yml` (all added in PR #3), `quality-checks.yml`, `javascript-testing.yml`, `release.yml`; a search of all workflows for `supabase` and `netlify`.
- **Tests and configuration**: `vitest.config.js` (thresholds and include/exclude), `eslint.config.js`, `package.json` scripts and version; `tests/workflows/members-workflow.test.ts`; listings of `tests/workflows/` and `tests/supabase/`; absence of `.editorconfig` and `.prettierrc`.

## Findings by Area

### Way of Working

| # | Observation | Evidence | Inference |
|---|---|---|---|
| W1 | `origin` is `git@github.com:tochman/riksdagsmonitor.git`, the maintainer's own account | `git remote -v` | Work now happens in the maintainer's repository, not Hack23's. Matches US-0906 "on the maintainer's accounts" |
| W2 | Since 2026-12-04, `origin/main` received three squash commits, `(#2)`, `(#3)`, `(#4)`, all by the maintainer, plus `.thadeus` sync commits | `git log origin/main --since=2026-12-04` | Squash-merge (affirmed Q1) still holds |
| W3 | Branches are `feat/us-0106-dashboard-review`, `feat/us-0906-netlify-deploy`, `wip/persona-ui-redesign`, `docs/documentation-review-2026-12`; no `copilot/*`, `aw/*`, `dependabot/*` or `news/*` | `git branch -a` | Change flow now uses `feat/<story>` branches from AI-assisted sessions; the older branch families are dormant here |
| W4 | The 73 commits on this branch beyond local `main` are authored as `github-actions[bot]`, with `Signed-off-by` (DCO) and `Co-Authored-By: Claude Opus 5.5` trailers, and Conventional Commit prefixes | `git log -3` bodies; `git log --format=%an main..HEAD` | DCO and attribution of AI-assisted code are practised |
| W5 | The US-0906 commits sit on `feat/us-0106-dashboard-review`, whose US-0106 work was already merged as #4; the same two commits also exist, rebased on #4, on `feat/us-0906-netlify-deploy` (`93165c5d0d`, `6052506fe6`) | `git log main..feat/us-0906-netlify-deploy` | The US-0906 pull request will most likely come from `feat/us-0906-netlify-deploy`; noted for Construction, not a practice question |
| W6 | Hack23 ISMS rules (change classes, CEO approval for agent and MCP configuration) are hard rules in `project.md`; the repository and hosting now belong to the maintainer | `project.md` `## Mandated` and `## Forbidden`; W1 | Whether those rules still apply unchanged, and how US-0906 is classified, cannot be inferred: Q6 |

### Walking Skeleton

| # | Observation | Evidence | Inference |
|---|---|---|---|
| S1 | Mature product (v1.0.102, 13-step prebuild); the change moves where `dist/` is published | `package.json`; US-0906 | No thin slice needed; stays off |
| S2 | This intent runs infrastructure, CI and operation stages; Code Generation and Build and Test are skipped | `aidlc-state.md` Scope Configuration | The skeleton stance has little effect here |

### Testing Posture

| # | Observation | Evidence | Inference |
|---|---|---|---|
| T1 | Thresholds unchanged at 80/80/70/70; `supabase/functions/_shared/**` added to the coverage include list, `supabase/functions/*/index.ts` excluded | `vitest.config.js` lines 59–74, 425–426 | Supabase logic is inside the gate; entry glue is not |
| T2 | US-0106 commits changed `vitest.config.js` so the dashboard gate and access policy count in coverage | commits `7129d76700`, `9abed969ca`, `64a205fd23` | Progress on the Q5 coverage direction of 2026-12-04 |
| T3 | Workflow contract tests exist: `tests/workflows/members-workflow.test.ts` checks SHA pins, harden-runner first, `contents: read`, the exact secret set with no inline values, and the schedule; `email-workflows.test.ts` does the same for the email workflows | file contents | The team already tests workflows as contracts; a natural TDD form for the Netlify workflow and `netlify.toml` (Q7) |
| T4 | `tests/supabase/` holds tests for accounts, alerts, billing, briefings, members, migrations, notify, ops, privacy | directory listing | Backend logic is tested on Node with fakes; nothing tests the deployed functions |
| T5 | Code and tests land in the same commits in US-0106 | commit file lists | Consistent with the same-PR rule; red-first cannot be seen in history. Methodology stays `tdd` |
| T6 | No tests for `scripts/deploy-s3.sh` or the deploy shell steps | `code-quality-assessment.md` Testing | Known gap; becomes moot for production if `deploy-s3.yml` is retired (Q1) |

### Deployment

| # | Observation | Evidence | Inference |
|---|---|---|---|
| D1 | US-0906 decisions (2026-12-14): build in Actions, upload `dist/` with the Netlify CLI, nothing built on Netlify; `/api/*` forwarded to Supabase on the same address; PR previews; rollback by restoring an earlier Netlify deploy; the maintainer sets secrets; SHA pins and harden-runner | US-0906 acceptance criteria and notes | Recorded as decided, in the maintainer's story |
| D2 | `netlify.toml` still has a `[build]` command mirroring `deploy-s3.yml` and a comment saying to build in Actions only if Netlify's time limit stops it | `netlify.toml` lines 1–27 | Written before the "build in Actions" decision; `netlify deploy --dir dist` ignores it. Design detail for later stages, not a practice question |
| D3 | `netlify.toml` sets HSTS, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, immutable `/assets/*`, `no-cache` for `/sw.js`; the `/api/*` rule is commented out until a Supabase project exists | `netlify.toml` lines 29–66 | Header policy moves from CloudFront to the repo, where it can be tested |
| D4 | `CNAME` contains `riksdagsmonitor.com`; US-0906 says the domain (Netlify subdomain or the maintainer's own) is still to decide | `CNAME`; US-0906 notes | Production address open: Q1 |
| D5 | `deploy-s3.yml` is unchanged: manual `workflow_dispatch`, OIDC role in Hack23's AWS account 172017021075, Mermaid probe against `riksdagsmonitor.com`, no `environment:` | `deploy-s3.yml` | Its fate after the move is open: Q1 |
| D6 | `publish-briefing.yml` uses a GitHub environment `briefing` that requires the maintainer's approval before the job gets secrets | `publish-briefing.yml` lines 3–8, 33 | A working precedent for a maintainer-approved production deploy job: Q2, Q4 |
| D7 | Three workflows already read Supabase secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, plus `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_ORIGIN`); no workflow deploys Supabase functions or applies migrations | `grep secrets.` over the three workflows; search for `supabase` | How the backend is deployed is not in code: Q4 |
| D8 | US-0906 notes: the maintainer's Supabase account has no riksdagsmonitor project yet | US-0906 notes | `/api/*` forwarding and its smoke check wait for it |
| D9 | US-0905 (staging, deploy on merge, production on approval) is planned; US-0906 says previews "may cover part of" it | epic 09 | Staging could be a Netlify deploy address: Q2 |
| D10 | Build over 15 minutes, 237 MB in 1,870 files | US-0906 notes; `deploy-s3.yml` timeout 90 | Each automatic deploy or preview costs a full build: Q2, Q3 |
| D11 | `ops-health` is one of the 16 Supabase functions | `supabase/functions/` listing | A candidate `/api/*` probe for the post-deploy check: Q5 |

### Code Style

| # | Observation | Evidence | Inference |
|---|---|---|---|
| C1 | `eslint.config.js` unchanged since 2026-12-04; still no stylistic rules, `.editorconfig` or Prettier | `git log` on the file; file listing | Affirmed practice and its gap both still stand |
| C2 | New workflows and `netlify.toml` open with explanatory comments, pin SHAs with a version comment, and start with harden-runner | the four workflows added in #3; `netlify.toml` | House style for CI and hosting files, recorded in Code Style |
| C3 | Supabase functions are Deno TypeScript with `deno.json` | `supabase/functions/deno.json` | Same TS conventions apply |

## Interpretations

- The affirmed target (deploy on merge to staging, production approved by the maintainer) still stands, and Netlify makes it cheaper to reach than the S3 route did, because every Netlify deploy has its own address. Q2 settled it: the merge deploy to a Netlify test address is the staging step for the Netlify site.
- The rule "ALWAYS deploy to AWS through the GitHub OIDC role" in `project.md` is scoped to AWS and does not cover a Netlify token. AWS stays production (Q1), so the rule remains fully in force. The Netlify token is covered by the Q4 decision instead.
- The rule "ALWAYS leave production deploys (`deploy-s3.yml`) and releases (`release.yml`) to the maintainer" names `deploy-s3.yml` only. The maintainer stated the Netlify equivalent as a new hard rule (Q2, Q4), which is now in `discovered-rules.md`. The existing rule is not changed.

## Interview Decisions

Source: `practices-discovery-questions.md`, answered by the maintainer on 2026-12-14. The Consolidated Summary Confirmation was answered "Looks correct".

| Q | Answer | Decision | Effect on the artifacts | Matches current state? |
|---|---|---|---|---|
| Q1 | B | Netlify starts on a Netlify subdomain. AWS stays production on riksdagsmonitor.com until a later story moves the domain | Deployment: production address; `deploy-s3.yml`, the OIDC role and the GitHub Pages mirror stay in use | Yes for AWS (D4, D5). The Netlify site does not exist yet |
| Q2 | A | Each merge to `main` deploys to a Netlify test address. The maintainer promotes that same deploy to production through a GitHub environment that needs the maintainer's approval | Deployment: target practice, on merge and promotion. Mandated rule (with Q4) | **No.** No deploy workflow and no `production` environment exist yet. For the Netlify site this closes the staging gap affirmed on 2026-12-04 |
| Q3 | A | Every pull request from a branch in this repository gets a preview address. Dependabot and fork pull requests get none | Deployment: pull request previews | **No.** Not built yet |
| Q4 | A | The Netlify token and site id are secrets of a GitHub `production` environment that needs the maintainer's approval. The maintainer deploys the Supabase functions, migrations and secrets with the Supabase CLI, never a workflow or an agent | Deployment: secrets and Supabase. Forbidden rule (Supabase) and Mandated rule (Netlify promotion, with Q2) | Consistent with D7 (no workflow deploys Supabase today). The environment does not exist yet |
| Q5 | C | The smoke check is the Mermaid probe only, as today. Rollback is restoring an earlier Netlify deploy | Deployment: smoke check and rollback. No API probe | Same probe as `deploy-s3.yml`. A Netlify restore does not roll back Supabase |
| Q6 | A | The Hack23 change rules apply unchanged on the maintainer's repository and accounts. This Netlify work is a Normal change that the maintainer approves | Way of Working: governance and the classification of US-0906 | Yes (W6). The existing `project.md` rules stand |
| Q7 | C | No new tests for the deploy workflow or `netlify.toml`; the first real deploy is the test | Recorded here only, as a one-off exception (see Q8) | n/a |
| Q8 | B | The Q7 choice is an exception for this piece of work only. Test-first stays the team rule | Testing Posture keeps `Methodology: tdd` and the same Ordering. The exception is mentioned only as this intent's context, not as a standing practice | n/a |

### The Q7 and Q8 conflict and how it was settled

The maintainer's Q7 answer (no new tests for the deploy workflow and `netlify.toml`) conflicts with the team's affirmed test-first practice (Methodology `tdd`, a failing test first for every change), and with the precedent of contract tests for the other workflows (T3). Q8 was asked to settle which of the two governs. The maintainer chose B: a **one-off exception for US-0906 only**. Effects:

- `team-practices.md` keeps `Methodology: tdd` and the same Ordering. It does not add an exception class for deploy or hosting configuration (that was option A, which was not chosen).
- For this intent, the ci-pipeline and deployment stages write the Netlify deploy workflow and `netlify.toml` without new contract tests. The post-deploy Mermaid probe and the first real deploy act as the check.
- The project rule "ALWAYS run only new or edited tests while work is in progress" and the coverage floor are unaffected: no product code changes and no thresholds move.
- Future workflow or configuration changes go back to test-first, with contract tests under `tests/workflows/` as the established form.

### New hard rules

- Mandated: "ALWAYS leave the Netlify production deploy (promotion through the approved GitHub `production` environment) to the maintainer." [Q2, Q4]
- Forbidden: "NEVER deploy Supabase functions, migrations or secrets from a workflow or an AI agent; only the maintainer does, with the Supabase CLI." [Q4]

The other answers are practices, not hard rules.

## Interview questions as presented (lead draft)

**Q1. Where does the live site run when this is done, and what happens to the AWS setup?**
The site is on `riksdagsmonitor.com` through Hack23's AWS account today, and `CNAME` still names that domain.
- A. Netlify becomes production on riksdagsmonitor.com (DNS moved to Netlify); `deploy-s3.yml` is retired, and the GitHub Pages mirror stays as the backup
- B. Netlify first on a Netlify subdomain (for example `riksdagsmonitor.netlify.app`); AWS stays production until the domain moves in a later story
- C. Netlify production on a new domain of the maintainer's; AWS and riksdagsmonitor.com are left to Hack23
- X. Other (please specify)

**Q2. How should a merge to `main` reach the site, and how is production approved?**
The team wants each merge on a test address first, and production only after the maintainer approves (affirmed 2026-12-04). A Netlify deploy can serve as that test address. Each automatic deploy costs a 15+ minute build.
- A. Each merge to `main` deploys to a Netlify test address automatically; the maintainer promotes that same deploy to production through a GitHub environment that needs the maintainer's approval
- B. No automatic deploy yet: the maintainer dispatches the Netlify production deploy by hand, as with `deploy-s3.yml` today; staging stays with US-0905
- C. Each merge to `main` deploys straight to production
- X. Other (please specify)

**Q3. Which pull requests get a preview address?**
A preview needs the full build and the Netlify token; pull requests from bots (Dependabot) or forks get no secrets.
- A. Every pull request from a branch in this repository; none for Dependabot or forks
- B. Only when the maintainer adds a label (for example `preview`)
- C. No previews for now; the merge deploy (Q2) is enough
- X. Other (please specify)

**Q4. Where are the Netlify and Supabase credentials kept, and who deploys the Supabase side?**
Netlify's CLI uses an access token (the OIDC rule covers AWS only). No workflow deploys Supabase functions or migrations today, and the Supabase project does not exist yet.
- A. Netlify token and site id as secrets of a GitHub `production` environment that needs the maintainer's approval; Supabase functions, migrations and secrets deployed by the maintainer with the Supabase CLI, never by a workflow or an agent
- B. Netlify token and site id as plain repository secrets; Supabase deployed by the maintainer by hand
- C. Netlify secrets in an approved environment, and a separate maintainer-dispatched workflow deploys Supabase functions and migrations (Supabase secrets still set by the maintainer)
- X. Other (please specify)

**Q5. After a deploy, what proves the site works, and how do we roll back?**
Today a failed Mermaid probe fails the deploy, and rollback is a redeploy from a good commit. Netlify can restore an earlier deploy instantly, but that does not undo Supabase changes.
- A. Probe the deploy address for the Mermaid runtime and the start page, plus `/api/ops-health` once Supabase is live; a failed probe fails the job. Rollback: restore the previous Netlify deploy; Supabase changes are kept backward-compatible so the site can roll back alone
- B. Same probes; rollback by re-running the deploy workflow from a known-good commit (as today), with Netlify restore only as the fast path
- C. Mermaid probe only, as today; rollback by Netlify restore
- X. Other (please specify)

**Q6. Do the Hack23 change rules still apply now that the repository and hosting are on your own accounts?**
They are hard rules today (change classes, CEO approval for agent and MCP configuration, human review and DCO for AI-assisted code).
- A. Yes, unchanged; this Netlify work is a Normal change that the maintainer approves
- B. Human review and DCO stay; the Hack23 change classes and CEO approval no longer apply to this repository (the hard rules would be updated through the learnings step)
- C. Yes, unchanged, and adding a deploy workflow also needs the CEO's approval
- X. Other (please specify)

**Q7. How do we test the new deploy workflow and `netlify.toml` test-first?**
Workflows are already tested as YAML contracts (`tests/workflows/`).
- A. Write failing contract tests first for the deploy workflow (SHA pins, harden-runner first, least-privilege permissions, exact secret set, triggers, the upload command with no build on Netlify) and for `netlify.toml` (headers, publish directory, `/api/*` rule), then write the files
- B. Contract tests for the workflow only; `netlify.toml` is checked by the post-deploy probe
- C. No new tests; the first real deploy is the test
- X. Other (please specify)

## Unresolved Uncertainty

- **Which secrets the test deploys and previews use (Q2, Q3 against Q4).** Q4 puts the Netlify token and site id in the `production` environment, which needs the maintainer's approval. But the merge deploy to the test address (Q2) and the pull request previews (Q3) also need a token to upload. If they read the same environment, every merge and every preview waits for the maintainer's approval. The interview did not decide whether test and preview deploys use a separate environment or token without approval, or whether they wait for approval. This is for infrastructure design and the ci-pipeline stage to settle with the maintainer. The approved `production` environment must stay the only route to the Netlify production deploy (Mandated rule).
- **When the Supabase project is created.** It decides whether the `/api/*` acceptance criteria of US-0906 can be completed in this intent. Only the maintainer can create and deploy it (Forbidden rule).
- **The later domain move (Q1).** When and how riksdagsmonitor.com moves to Netlify, and what then happens to `deploy-s3.yml`, the Hack23 AWS resources, the GitHub Pages mirror and the weekly ZAP target, is left to a later story.
- **Rollback of the backend (Q5).** A Netlify restore does not undo a Supabase change. No practice says how a backend change is rolled back, or whether it must stay backward-compatible.
- **Netlify plan limits.** Deploy size (1,870 files, 237 MB), bandwidth and the cost of a 15+ minute build on every merge and preview were not checked.
- **`netlify.toml`'s `[build]` command.** It is redundant now that the site is built in Actions (D2). Whether to keep or remove it is a design choice for a later stage.
- **`release.yml` on the maintainer's repository.** What it should keep doing (the GitHub Pages docs, the npm publish of `riksdagsmonitor`) is outside US-0906 and was not asked.
- **Which branch carries the US-0906 pull request (W5).** Left to Construction.
