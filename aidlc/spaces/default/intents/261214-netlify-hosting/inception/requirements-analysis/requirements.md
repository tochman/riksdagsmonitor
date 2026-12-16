# Requirements: Netlify hosting (US-0906)

## Intent Analysis

**Request**: "US-0906 Netlify hosting". The story is in `docs/features/epic-09-release-and-deployment.md`: *as a maintainer, in order to run the site on accounts I control at low cost, I would like the built site deployed to Netlify, with `/api/*` forwarded to the Supabase Edge Functions.*

**Goal**: run riksdagsmonitor on the maintainer's own Netlify site (`riksdagsmonitor.netlify.app`) and Supabase project, so the paid tier (sign-in, billing, members area, saved searches) works there. Today it runs on Hack23's AWS account, where `/api/*` cannot reach Supabase. Every change reaches the site only with the maintainer's approval.

**Type**: infrastructure and CI change to an existing system (brownfield). It adds a deploy workflow, enables the `/api/*` rule in `netlify.toml`, points the Supabase settings at the new address, and documents the maintainer's one-time setup.

**Scope**: system-wide hosting path, but no application code changes. The static build is unchanged; only where `dist/` is published changes.

**Sources**:
- Story US-0906 and its five acceptance criteria.
- Answers Q1 to Q7 in `requirements-analysis-questions.md`.
- The approved practices in `../practices-discovery/team-practices.md`: deploy on merge with maintainer-approved production, previews for branch pull requests, the Netlify token in the GitHub `production` environment, Supabase deployed only by the maintainer, the Mermaid probe as the smoke check, Netlify restore as rollback, and a Normal change.
- The reverse-engineering knowledge base: `business-overview.md` (the paid tier and its personal data behind `/api/*`), `architecture.md` (today's deploy flow and its manual dispatch), `code-structure.md` (the `scripts/`, `supabase/` and `.github/workflows/` layout).
- Today's production deploy, `.github/workflows/deploy-s3.yml`.
- The Supabase settings in `supabase/config.toml` and the functions' `SITE_ORIGIN` setting.

## Functional Requirements

### FR1. Deploy on merge to `main`, published only after the maintainer's approval

- **FR1.1** When a commit lands on `main`, a GitHub Actions workflow builds the site with the same steps `deploy-s3.yml` uses today: install, `npm run build`, merge `docs/` and `js/` into `dist/`, check that the Mermaid runtime is staged, bake the CIA statistics, and minify. Netlify builds nothing.
- **FR1.2** The step that uploads to Netlify runs in the GitHub environment `production`, which requires the maintainer's approval before the job gets the Netlify token and site id. Without that approval nothing is uploaded (Q3, Q7).
- **FR1.3** After approval, the workflow uploads `dist/` to the Netlify site as a **draft deploy**, with the Netlify CLI and no build, and records the draft's deploy id and address (Q4).
- **FR1.4** The workflow probes the draft address for the Mermaid runtime (`/js/lib/mermaid/mermaid.esm.min.mjs` and its chunk files), with retries. If the probe fails, the job fails and nothing is published (Q7, practices smoke check).
- **FR1.5** If the probe passes, the workflow publishes that same draft deploy, by its deploy id, to production at `https://riksdagsmonitor.netlify.app`. Nothing is rebuilt or uploaded again, so production serves exactly the files that were probed (Q4, Q7).
- **FR1.6** After publishing, the workflow runs the same Mermaid probe against `https://riksdagsmonitor.netlify.app`, and a failed probe fails the job so the maintainer sees it.
- **FR1.7** The run's summary shows the commit, the draft address, the deploy id and the probe results.

Acceptance criteria:
- **Given** a merge to `main`, **when** the workflow reaches the deploy step, **then** it waits for the maintainer's approval and has not uploaded anything.
- **Given** the maintainer approves, **when** the draft deploy's Mermaid probe passes, **then** that same deploy id is live at `https://riksdagsmonitor.netlify.app`.
- **Given** the maintainer approves, **when** the draft deploy's Mermaid probe fails, **then** the job fails and production still serves the previous deploy.
- **Given** the maintainer rejects or never approves the run, **when** it times out or is cancelled, **then** nothing is uploaded and production is unchanged.

### FR2. Pull request previews

- **FR2.1** When a pull request from a branch in this repository is opened or updated, the workflow builds the site as in FR1.1. After the maintainer approves the same `production` environment (Q3), it uploads a draft deploy and probes it as in FR1.3 and FR1.4.
- **FR2.2** The preview address is shown in the run's summary and as the deployment's address on the pull request.
- **FR2.3** A preview is never published to production.
- **FR2.4** No preview runs for pull requests from forks or from Dependabot, and they never receive the Netlify secrets (practices Q3).
- **FR2.5** A newer push to the same pull request cancels a preview run that is still waiting or building for that pull request.

Acceptance criteria:
- **Given** a pull request from a branch in this repository, **when** the maintainer approves its run, **then** the pull request shows a Netlify preview address with the built site, and production is unchanged.
- **Given** a Dependabot or fork pull request, **when** it is opened, **then** no preview job runs and no secret is exposed.

### FR3. `netlify.toml`

- **FR3.1** `netlify.toml` keeps `publish = "dist"`, the security headers and the cache headers. It also keeps its build command as documentation of the build, with a comment saying that Netlify builds are stopped in the site settings and the site is built in GitHub Actions (Q6).
- **FR3.2** The `/api/*` rule is enabled: Netlify forwards `/api/*` to `https://<project-ref>.supabase.co/functions/v1/:splat` with status 200, forced, using the maintainer's real project reference (Q1).
- **FR3.3** The forwarding keeps the address the browser sees as `riksdagsmonitor.netlify.app`, so the functions' HttpOnly session cookies are set for that host.

Acceptance criteria:
- **Given** the production site, **when** the browser calls `/api/session`, **then** the response comes from the Supabase `session` function on the same address.
- **Given** any page on the production site, **when** its response headers are inspected, **then** HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy` are present.

### FR4. Supabase settings for the new address

- **FR4.1** `supabase/config.toml` points `site_url` at `https://riksdagsmonitor.netlify.app` and allows `https://riksdagsmonitor.netlify.app/api/auth-callback` as an auth redirect address.
- **FR4.2** The functions' `SITE_ORIGIN` setting for the new project is `https://riksdagsmonitor.netlify.app`. The maintainer sets it as a Supabase secret.
- **FR4.3** Sign-in, billing and the members area work on the production address only. On draft and preview addresses the site shows the public pages with the signed-out header, which is the existing fail-safe behaviour (Q5).

Acceptance criteria:
- **Given** a visitor on `https://riksdagsmonitor.netlify.app`, **when** they sign in, **then** they come back to the site signed in, and they stay signed in after reloading and after the access token is refreshed.
- **Given** a visitor on a draft or preview address, **when** the page loads, **then** it shows the signed-out header and no error page.

### FR5. The maintainer's one-time setup, documented

- **FR5.1** An existing deployment document (no new Markdown file, per project rules) describes, step by step, what only the maintainer does:
  - **Netlify**: stop builds on the existing site, create an access token, and note the site id.
  - **GitHub**: create the `production` environment with the maintainer as required reviewer, and add the `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` secrets.
  - **Supabase**: create the project, apply `supabase/migrations/`, deploy the functions, set their secrets (including `SITE_ORIGIN`), and set the auth site and redirect addresses.
  - **Stripe**: point the webhook at `https://riksdagsmonitor.netlify.app/api/stripe-webhook`.
- **FR5.2** The document states that Supabase functions, migrations and secrets are deployed only by the maintainer with the Supabase CLI, never by a workflow or an agent (project rule).
- **FR5.3** The document describes rollback: restore an earlier deploy in Netlify's deploy list, with no rebuild. It also says that a Netlify restore does not undo Supabase changes, so Supabase changes are kept backward-compatible.

### FR6. End-to-end check on production

- **FR6.1** After the maintainer's Supabase setup and the first approved production deploy, the following work on `https://riksdagsmonitor.netlify.app`: sign-in, staying signed in, starting a billing checkout and returning from it, the members area, and saved searches (story acceptance criteria 2 and 3).
- **FR6.2** The check is recorded in this work's build-and-test results, including what was checked and by whom.

### FR7. Story status

- **FR7.1** US-0906 stays 🚧 In progress while this work runs. It is set to ✅ Done, with its met acceptance criteria ticked, when built and approved, and to 🚀 Deployed when the first production deploy is live. The change is made in all three places the project rule names.

## Non-Functional Requirements

- **NFR1 Supply chain**: every action in the new workflow is pinned to a full commit SHA with its version in a comment, every job starts with `step-security/harden-runner`, and the Netlify CLI version is pinned.
- **NFR2 Least privilege**: the workflow's default `permissions` are `contents: read`, and a job gets more only where it needs it (for example `deployments: write` or `pull-requests: write` for FR2.2). The Netlify secrets exist only in the `production` environment, are never printed, and never appear in `netlify.toml` or the repository.
- **NFR3 Approval**: 100% of uploads to Netlify, drafts and previews included, happen only after the maintainer's approval of the run (Q3). Only runs from `main` publish to production.
- **NFR4 Integrity**: the deploy id published to production equals the deploy id that passed the draft probe in the same run.
- **NFR5 Smoke check**: the Mermaid probe tries at least 10 times, 15 seconds apart, before it fails. Any HTTP status other than 200 for the entry module or a sampled chunk counts as a failure.
- **NFR6 Run time**: the deploy job's timeout is 90 minutes, matching `deploy-s3.yml`. The approval wait does not count toward the build time.
- **NFR7 Concurrency**: at most one production publish runs at a time. A later merge's run queues behind it and does not cancel it. Preview runs for the same pull request cancel older ones (FR2.5).
- **NFR8 Cost**: Netlify spends no build minutes, because nothing is built on Netlify.
- **NFR9 Testing**: for this piece of work only, no new tests are written for the workflow or `netlify.toml` (practices Q7 and Q8). The existing unit tests, lint, type checks and HTMLHint stay green. The live checks are the Mermaid probes (FR1.4, FR1.6) and the end-to-end check (FR6).
- **NFR10 Governance**: the change is a Normal change under the Hack23 ISMS rules, reviewed and merged by the maintainer, with DCO sign-off on every AI-assisted commit.

## Constraints

- AWS production at `riksdagsmonitor.com` and `deploy-s3.yml` stay exactly as they are. `CNAME` keeps `riksdagsmonitor.com`, and the GitHub Pages mirror is unchanged (practices Q1).
- Only the maintainer approves deploys, and only the maintainer deploys Supabase (project rules, 2026-12-14).
- Actions are pinned to full SHAs, and `harden-runner` runs first (project rule).
- No new Markdown files: the setup steps extend an existing document (project rule).
- No TypeScript `any` (project rule), in case any script changes.
- While the work is in progress, only new or edited tests run. The full suite runs once, at the end (project rule).

## Assumptions

- **A1**: The existing Netlify site `riksdagsmonitor.netlify.app` is on the maintainer's account, and whatever it serves today may be replaced by the first production deploy (Q2).
- **A2**: Its Netlify plan allows a 237 MB, 1,870-file site, the deploy history needed for rollback, and the expected traffic. This is to be checked at infrastructure design, because the plan was not stated.
- **A3**: The functions set their cookies without a `Domain` attribute, so the cookies attach to `riksdagsmonitor.netlify.app` through the forwarding. This is to be confirmed in design (`supabase/functions/_shared/accounts/session-cookies.ts`).
- **A4**: The build steps can be shared between `deploy-s3.yml` and the new workflow, or copied with a comment to keep them in step, without changing `deploy-s3.yml`'s behaviour. That choice belongs to the design stages.
- **A5**: GitHub environment approvals are available for this repository, which already uses one (`briefing` in `publish-briefing.yml`).

## Out of Scope

- Moving `riksdagsmonitor.com` to Netlify, and retiring AWS or `deploy-s3.yml` (later story).
- A separate staging environment beyond the Netlify draft addresses (US-0905).
- Sign-in on draft and preview addresses (Q5).
- Contract tests for the deploy workflow and `netlify.toml` (one-off exception, practices Q7 and Q8).
- Infrastructure as code for Netlify or Supabase.
- Changes to `release.yml` and to the weekly OWASP ZAP target.
- An API health probe after deploy (practices Q5: Mermaid probe only).

## Open Questions

- **OQ1**: Does the new Supabase project use Stripe live keys or test keys at first? This decides what "starting a billing checkout" means in FR6.1.
- **OQ2**: Should the maintainer also be able to start the workflow by hand for a chosen commit, besides merges and pull requests?
- **OQ3**: Which existing document gets the setup steps in FR5.1 (for example `RELEASE_PROCESS.md`, which is already out of date, or a deployment section elsewhere)?
- **OQ4**: Which branch carries the pull request? The two US-0906 commits are on `feat/us-0106-dashboard-review`, and rebased copies are on `feat/us-0906-netlify-deploy`.
