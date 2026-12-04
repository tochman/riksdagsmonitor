# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance; contradictions with broader policy are rejected.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

We work trunk-based on a single long-lived branch, `main`. We don't use `develop`, release, or environment branches. The `develop` entries in some test-workflow triggers are leftovers.

- **Change flow**: changes reach `main` through pull requests from short-lived branches: `copilot/*` (GitHub Copilot coding agent), `aw/*` (agentic-workflow upgrades), `dependabot/*`, and, when the newsroom runs, `news/*`. The maintainer reviews and merges.
- **Merge style**: we **squash-merge** pull requests into `main`, one commit per PR with the `(#NNNN)` suffix (affirmed, Q1; current practice since mid-July 2026).
- **Direct pushes to `main`**: allowed only for release automation (the version bump, tag, and docs commit pushed by `release.yml`) and for trivial maintainer fixes. Everything else goes through a PR (Q1).
- **Change governance**: the Hack23 ISMS change rules are hard rules for us (Q2). We classify every change as Normal, Standard, or Emergency per `Change_Management.md`. Normal changes to `.github/agents/*`, `.github/copilot-mcp*.json`, and `copilot-setup-steps.yml` need the CEO's approval. AI-assisted code needs human review and DCO sign-off before it merges. See `discovered-rules.md`.
- **Commit messages**: bots and agents use Conventional Commit prefixes (`chore(deps):`, `chore(release):`, `docs:`, `fix:`); human commits are free-form. No commit-lint is enforced.
- **Who does the work**: AI agents author most changes, and one human maintainer reviews, merges, deploys, and releases. Since June 2026 the project has been in maintenance mode (dependency updates, gh-aw upgrades, releases). The agentic newsroom is **paused on purpose** (Q9).
- **AI-DLC Construction worktrees**: base `main`, target `main`, squash-merge, consistent with Q1.

## Walking Skeleton

We don't build a thin end-to-end slice first (Q3: off). The codebase is mature: release v1.0.102, about 3,800 unit tests, 22 Cypress specs, and a 13-step prebuild chain. New work extends the existing integrated system and doesn't need to prove the architecture again.

## Testing Posture

- **Methodology**: tdd
- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: "write a failing test first (TDD) from now on"). History shows test-after, not TDD. `CONTRIBUTING.md` says "make your change, add tests". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.
- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.
- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).
- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.
- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.
- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.
- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.
- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.
- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

- **Target practice (affirmed, Q6)**: we deploy **on merge to `main` to a staging environment**. Production deploys are gated by manual approval.
- **Current state (gap)**: there is no staging environment. Production (`https://riksdagsmonitor.com`, S3 in us-east-1 behind CloudFront, deployed through GitHub OIDC role `GithubWorkFlowRole`) is updated only by manually dispatching `deploy-s3.yml` (`workflow_dispatch` only since 2026-05-17). GitHub Pages is the disaster-recovery mirror. Closing this gap needs a staging target and a deploy-on-merge trigger. Without infrastructure-as-code in the repo, the staging resources have to be created outside the repo or IaC added first. The full build takes over 15 minutes (timeout 90).
- **Who deploys and releases**: only the maintainer (repo owner) dispatches production deploys and releases (Q7). For the production gate, that approval is the maintainer's.
- **Releases**: the maintainer dispatches `release.yml` manually with a `vX.Y.Z` semver input (currently `1.0.x`). It bumps `package.json`, then tags and pushes both to `main` atomically. It then builds and runs unit and sharded E2E tests, produces an SPDX SBOM and SLSA attestations, creates the GitHub Release, deploys `docs/` to GitHub Pages, and publishes the npm package with provenance (last). Releases have run several times a week since June 2026. A release does not deploy to S3; production is a separate dispatch. (`RELEASE_PROCESS.md` says otherwise; that doc is out of date.)
- **Smoke check**: after syncing to S3, `deploy-s3.yml` invalidates CloudFront `/*` and waits, then probes the production domain for the Mermaid runtime with retries. A failed probe fails the deploy.
- **Rollback**: re-dispatch `deploy-s3.yml` from a known-good commit (Q8). There is no automated rollback.
- **Infrastructure**: AWS resources (bucket, CloudFront stack, IAM role) are referenced by name only; there is no infrastructure-as-code in the repo.
- **Content cadence**: the 14 scheduled agentic newsroom workflows are paused on purpose (Q9); no content has been committed since 2026-06-13. The daily CIA data refresh still opens PRs at 03:30 UTC. These changes reach production only after a merge and the next deploy.

## Code Style

- **Formatter**: no Prettier (Q10). We will enforce formatting with **ESLint stylistic rules** (affirmed direction). Gap today: no stylistic rules or `.editorconfig` are configured, so formatting follows the surrounding code: 2-space indentation, single quotes, semicolons, and ES module imports with explicit `.js` extensions. The stylistic rules should encode that existing style.
- **Linter**: ESLint flat config (`eslint.config.js`): `@eslint/js` recommended plus `typescript-eslint`, `@typescript-eslint/no-explicit-any` as an error, and `no-unused-vars` errors with a `_` ignore prefix. It is a blocking step in `quality-checks.yml` on push and PR to `main`, and runs in `prepublishOnly`. `cypress/**` is ignored. HTMLHint (`.htmlhintrc`) validates HTML; Knip checks dead code and dependencies.
- **TypeScript**: `strict` in all tsconfigs, ES2025 target, no `any`, almost no suppressions (3 `eslint-disable`, no `@ts-ignore`).
- **Naming and structure**: camelCase for functions and variables, PascalCase for types, kebab-case file names; `@module` headers; the shim-to-folder pattern in `scripts/` (`scripts/X.ts` re-exports `scripts/X/`); `src/browser/` layered as `shared` ← `cia` ← `dashboards`.
- **Front-end conventions** (`.github/copilot-instructions.md`, `CONTRIBUTING.md`): semantic HTML5 with ARIA, mobile-first, no inline styles, CSS custom properties and Grid/Flexbox with no CSS framework, WCAG 2.1 AA (4.5:1 contrast), 14 language variants per page with RTL for Arabic and Hebrew.
- **Static analysis**: SonarCloud configuration (`.sonarcloud.properties`); CodeQL on push, PR, and weekly.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
