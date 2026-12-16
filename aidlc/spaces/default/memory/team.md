# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance; contradictions with broader policy are rejected.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

We work trunk-based on a single long-lived branch, `main`. We don't use `develop`, release, or environment branches. The `develop` entries in some test-workflow triggers are leftovers.

- **Repository**: we work in the maintainer's own repository, `tochman/riksdagsmonitor`. The Netlify site and the Supabase project also run on the maintainer's accounts.
- **Change flow**: changes reach `main` through pull requests from short-lived branches. Most are now `feat/<story>` branches written in AI-assisted sessions and reviewed by the maintainer. The older branch families (`copilot/*`, `aw/*`, `dependabot/*`, `news/*`) are still valid.
- **Merge style**: we **squash-merge** pull requests into `main`, one commit per PR with the `(#NNNN)` suffix.
- **Direct pushes to `main`**: allowed only for release automation (the version bump, tag, and docs commit pushed by `release.yml`) and for trivial maintainer fixes. Everything else goes through a PR.
- **Change governance**: the Hack23 ISMS change rules still apply unchanged on the maintainer's own repository and accounts (Q6). We classify every change as Normal, Standard, or Emergency per `Change_Management.md`. Normal changes to `.github/agents/*`, `.github/copilot-mcp*.json`, and `copilot-setup-steps.yml` need the CEO's approval. AI-assisted code needs human review and DCO sign-off before it merges. Moving hosting to Netlify, including the new deploy workflow, is a **Normal** change that the maintainer approves (Q6).
- **Commit messages**: almost every commit uses a Conventional Commit prefix (`feat:`, `fix:`, `docs:`, `test:`, `build:`, `ci:`, `chore:`), and AI-assisted commits do too. Squash-merge titles are free-form. No commit-lint is enforced.
- **Who does the work**: AI-assisted sessions author most changes. One human maintainer reviews, merges, deploys, and releases. The agentic newsroom is still **paused on purpose**. Its restart is planned in separate stories (US-0206, US-0207).
- **AI-DLC Construction worktrees**: base `main`, target `main`, squash-merge.

## Walking Skeleton

We don't build a thin end-to-end slice first. The codebase is mature: release v1.0.102, a 13-step prebuild, about 3,800 unit tests and 22 Cypress specs. The Netlify move changes where the existing build is published, not how the system fits together.

## Testing Posture

- **Methodology**: tdd
- **Methodology evidence**: Affirmed on 2026-12-04 as the practice from then on, and confirmed again on 2026-12-14 (Q8: test-first stays the team rule). Before 2026-12-04, history shows test-after. The US-0906 deploy workflow and `netlify.toml` get no new tests. That is a one-off exception for that piece of work only (Q7, Q8), not a change of practice.
- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.
- **Unit tests**: Vitest 5 with happy-dom, the `forks` pool and `maxWorkers: 1`, with mocks reset per test. Tests live under `tests/`, mirroring `scripts/`. The runtime-neutral Supabase function logic (`supabase/functions/_shared/**`) is unit-tested on Node with fakes under `tests/supabase/` and counts toward coverage. The thin `supabase/functions/*/index.ts` entry files are excluded.
- **Workflow and configuration tests**: we test workflows as contracts. `tests/workflows/*.test.ts` parses the YAML and checks that every action is pinned to a full SHA, that `harden-runner` runs first, the least-privilege `permissions`, the exact set of secrets with no inline values, and the triggers.
- **Coverage floor (current)**: v8 coverage with `all: true` and thresholds of lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on every push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.
- **Coverage direction**: we will count the browser dashboards in unit coverage and raise the bar once they are included. US-0106 started this: the dashboard gate and the access policy now count. The new thresholds will be set when that work is done.
- **Running tests during work**: while work is in progress, only new or edited tests run. The full suite runs once, at the end of the intent.
- **End-to-end**: Cypress 16 against `vite preview` (port 4173) with `retries: 0`, in `test-homepage.yml`, `test-dashboard.yml` and `test-news.yml` (path-filtered), and in shards in `release.yml`.
- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run, with strict mode everywhere.
- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL and dependency review, plus a weekly OWASP ZAP scan of production (riksdagsmonitor.com).
- **Known gaps**: there are no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`), and Cypress specs are not linted. The Netlify deploy workflow and `netlify.toml` have no contract tests, under the one-off exception above.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

- **Target practice**: each merge to `main` deploys to a test address, and production is promoted only with the maintainer's approval (affirmed 2026-12-04). For the Netlify site it works like this (Q2):
  - **On merge**: each merge to `main` builds the site in GitHub Actions and uploads `dist/` to a Netlify test address with the Netlify CLI. Nothing is built on Netlify.
  - **Promotion**: the maintainer promotes that same deploy to production through a GitHub environment, `production`, that needs the maintainer's approval. Nothing is rebuilt for production.
- **Pull request previews**: every pull request from a branch in this repository gets a Netlify preview address. Dependabot and fork pull requests get none (Q3).
- **Production address**: the Netlify site starts on a Netlify subdomain. Until a later story moves the domain, `https://riksdagsmonitor.com` stays production on AWS: S3 in us-east-1 behind CloudFront, deployed by the maintainer dispatching `deploy-s3.yml` through the GitHub OIDC role `GithubWorkFlowRole`, with GitHub Pages as the disaster-recovery mirror (Q1).
- **`/api/*`**: Netlify forwards `/api/*` to the Supabase Edge Functions in `supabase/functions/` on the same address, so the session cookies reach them.
- **Secrets**: the Netlify access token and site id are secrets of the GitHub `production` environment, which needs the maintainer's approval (Q4). The OIDC rule covers AWS only. No secret goes into `netlify.toml` or the repository.
- **Supabase**: only the maintainer deploys the Supabase functions, migrations and secrets, by hand with the Supabase CLI. A workflow or an AI agent never does (Q4).
- **Who deploys and releases**: only the maintainer (the repo owner) dispatches or approves production deploys and releases. That covers the AWS deploy, the Netlify promotion and `release.yml`.
- **Releases**: unchanged. The maintainer dispatches `release.yml` with a `vX.Y.Z` input. It bumps and tags the version, builds and tests, produces an SPDX SBOM and SLSA attestations, creates the GitHub Release, deploys `docs/` to GitHub Pages and publishes the npm package. A release does not deploy production.
- **Smoke check**: after a deploy, the Mermaid runtime is probed on the deployed address with retries, and a failed probe fails the deploy. That is the same check `deploy-s3.yml` runs today, and there is no API probe (Q5).
- **Rollback**: on Netlify, the maintainer restores an earlier Netlify deploy, with no rebuild (Q5). A Netlify restore does not touch Supabase. On AWS, as long as it is production, rollback stays a re-dispatch of `deploy-s3.yml` from a known-good commit.
- **Infrastructure**: there is no infrastructure-as-code in the repo. The Netlify site settings live in `netlify.toml`: the publish directory, the security and cache headers, and the `/api/*` rule. The Supabase settings live in `supabase/config.toml` and `supabase/migrations/`. The maintainer sets account-level settings by hand: the site, the domain, tokens and auth redirect addresses.
- **Current state (2026-12-14)**:
  - The Netlify site is not live yet. Only `netlify.toml` exists, and no deploy workflow does.
  - The maintainer's Supabase project has not been created yet, so `/api/*` forwarding waits for it.
  - The GitHub `production` environment and its secrets are still to be set up by the maintainer.
  - AWS remains production.
- **Content cadence**: the scheduled agentic newsroom stays paused. The daily CIA data refresh still opens PRs, and its data reaches a site only after a merge and the next deploy. The nightly members' content and alert workflows and the weekly briefing write to Supabase and do not deploy the site.

## Code Style

- **Formatter**: no Prettier. We will enforce formatting with **ESLint stylistic rules**. That is still a gap: no stylistic rules or `.editorconfig` exist yet, so formatting follows the surrounding code, which means 2-space indentation, single quotes, semicolons, and ES module imports with explicit `.js` extensions.
- **Linter**: ESLint flat config (`eslint.config.js`) with `@eslint/js` recommended plus `typescript-eslint`. `@typescript-eslint/no-explicit-any` is an error, and `no-unused-vars` errors use a `_` ignore prefix. Lint is a blocking step in `quality-checks.yml` on every push and PR to `main`, and it runs in `prepublishOnly`. `cypress/**` is ignored. HTMLHint validates HTML, and Knip checks for dead code and unused dependencies.
- **TypeScript**: `strict` in all tsconfigs, an ES2025 target, no `any` and almost no suppressions. The Supabase functions are Deno TypeScript (`supabase/functions/deno.json`) and follow the same style.
- **Naming and structure**: camelCase for functions and variables, PascalCase for types, kebab-case file names and `@module` headers. `scripts/` uses the shim-to-folder pattern, and `src/browser/` is layered as `shared` ← `cia` ← `dashboards`.
- **Workflow and configuration files**: a workflow opens with a comment saying what it does and why. Every action is pinned to a full SHA with the version in a trailing comment, and every job starts with `harden-runner`. `netlify.toml` follows the same pattern of explanatory comments.
- **Front-end conventions**: semantic HTML5 with ARIA, mobile-first, no inline styles, CSS custom properties and Grid/Flexbox with no CSS framework, WCAG 2.1 AA (4.5:1 contrast), and the interface in 14 languages with RTL for Arabic and Hebrew.
- **Static analysis**: SonarCloud configuration (`.sonarcloud.properties`), and CodeQL on every push and PR and weekly.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
