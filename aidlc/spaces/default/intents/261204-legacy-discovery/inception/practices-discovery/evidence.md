# Practices Discovery Evidence

> Lead: `aidlc-pipeline-deploy-agent` (release engineer), who wrote the draft and did the integration. Collaborators were off for this scope, so there were no support reviews and no contribution files; the human interview (`practices-discovery-questions.md`) settled the gaps. Snapshot: commit `7013442c526d635cef025a1adf1f30262429c29c` on `main`, inspected 2026-12-04. No tests or builds were run. AI-DLC's own install (`.claude/`, `aidlc/`, `aidlc.settings.json`, `.thadeus/`) was ignored.

## Sources

### Reverse-engineering artifacts (upstream)

| Artifact | What it contributed |
|---|---|
| `aidlc/spaces/default/codekb/riksdagsmonitor/code-structure.md` | Repository composition (27,591 tracked files, mostly generated), source layout, the `scripts/` shim-to-folder pattern, the documentation map |
| `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` | Node 26, strict TS 6.0.3 plus TS 7, Vite 8.3.6, Vitest 5.1, Cypress 16.2, ESLint 10; hosting on S3/CloudFront with GitHub Pages DR; no IaC |
| `aidlc/spaces/default/codekb/riksdagsmonitor/dependencies.md` | Lockfile with exact pins, Dependabot (about 596 commits in 2026), dependency review, SBOM and SLSA; external services and their criticality |
| `aidlc/spaces/default/codekb/riksdagsmonitor/code-quality-assessment.md` | Coverage thresholds and the 159 exclusions, ESLint as a blocking CI step, no formatter, manual-only deploy, testing gaps (Python, Bash) |
| `aidlc/spaces/default/codekb/riksdagsmonitor/architecture.md` | Deploy flow (`deploy-s3.yml` manual since 2026-05-17), `release.yml` (SBOM, Pages, npm), daily CIA refresh then manual deploy; "deploy by manual dispatch" as a key decision |
| `aidlc/spaces/default/codekb/riksdagsmonitor/business-overview.md` | Commit timeline: build-out Feb–May 2026, maintenance mode June–Nov 2026, no content committed after 2026-06-13 |

### Repository evidence inspected directly

- **Git history**: `git log`, `git rev-list --merges`, `git shortlog -sn --all`, per-month counts, merge-commit head-branch names, `git log -S` on `deploy-s3.yml`.
- **Branches and tags**: `git branch -a` (only `main` and `origin/main`); `git tag` (no tags in the local clone; the release workflow creates `vX.Y.Z` tags on the remote).
- **Workflows**: triggers of all 25 standard `.yml` workflows and the 14 agentic `.lock.yml`; `release.yml` and `deploy-s3.yml` read in detail; `quality-checks.yml` and `javascript-testing.yml` steps.
- **Configuration**: `eslint.config.js`, `vitest.config.js`, `package.json` scripts, `.htmlhintrc`, `.npmrc`, `.nvmrc`, `.sonarcloud.properties`, `.github/dependabot.yml`, `.github/release-drafter.yml`; checked for absence of `.prettierrc`, `.editorconfig`, husky, commitlint, lint-staged, and `CODEOWNERS` (none present).
- **Process documents**: `CONTRIBUTING.md`, `RELEASE_PROCESS.md`, `TESTING.md`, `.github/copilot-instructions.md`, `.github/agents/` (file list), a keyword search of `.github/skills/` and `.github/prompts/` for TDD, BDD, and test-first.

## Findings by Area

### Way of Working

| # | Observation | Evidence | Inference |
|---|---|---|---|
| W1 | A single branch, `main`; no `develop` or release branches | `git branch -a`; `javascript-testing.yml`, `test-*.yml` list `develop` in push triggers, but the branch does not exist | Trunk-based; the `develop` triggers are leftovers |
| W2 | 3,578 merge commits Feb–14 Jul 2026 (last: `064e90ef3c`, PR #3184); 0 since | `git log --merges` per month | PRs were merged with merge commits until mid-July 2026 |
| W3 | 277 first-parent commits ending in `(#NNNN)` from Jul to Nov 2026, and no merge commits | first-parent log, e.g. `5a8bf89b5f (#3566)`, `dceb132a70 (#3565)` | Squash-merge is the current practice (repository setting likely changed around 2026-07-14) |
| W4 | PR head branches: `copilot/*` 1,098, `news/*` 440+, `dependabot/*` 350, `aw/*` 55 | merge-commit subjects | Most change is agent or bot authored; one human merges |
| W5 | Authors: `copilot-swe-agent[bot]` 4,977, the maintainer about 4,400 (two identities), `github-actions[bot]` 1,092, `dependabot[bot]` 596, `hack23-automation[bot]` 67 | `git shortlog -sn --all` | A one-maintainer project driven by AI agents |
| W6 | Direct non-PR commits to `main` continue: e.g. `7013442c52` "mermaid missing", `2ce3fc4833` "images", "Create CNAME", "Increase timeout to 90 minutes for S3 deploy" | first-parent log since 2026-07-15 (15 human, 67 + 66 release automation) | The maintainer pushes small changes directly; no enforced branch protection for the owner (to confirm) |
| W7 | Bots use Conventional Commit prefixes; human messages are free-form; no commitlint | log subjects; no commitlint config | Convention by habit, not enforced |
| W8 | Change classes and CEO approval for agent/MCP config changes; human review plus DCO for AI-assisted code | `.github/copilot-instructions.md`, "Mandatory checks before committing code" | Governance rules from the Hack23 ISMS; whether they are enforced is not visible |
| W9 | Commit volume: about 2,100–3,250 per month Feb–May 2026, then 375 (Jun), 222, 113, 94, 118, 18 (Nov) | per-month `git log` counts | Maintenance mode since June 2026 |

### Walking Skeleton

| # | Observation | Evidence | Inference |
|---|---|---|---|
| S1 | A mature product with releases to v1.0.102, large test suites, and a 13-step prebuild | `package.json` `prebuild`; `code-quality-assessment.md` Testing | No thin end-to-end slice is needed to prove the architecture |
| S2 | This intent is discovery only; Construction stages are skipped | `aidlc-state.md` Scope Configuration | The walking-skeleton stance has no effect in this workflow |

### Testing Posture

| # | Observation | Evidence | Inference |
|---|---|---|---|
| T1 | No mention of TDD, BDD, or test-first in any process or agent doc | search of `TESTING.md`, `CONTRIBUTING.md`, `.github/copilot-instructions.md`, `.github/agents/`, `.github/skills/`, `.github/prompts/` | No affirmed test-first methodology |
| T2 | "Make your change, add tests, and make sure the tests still pass" | `CONTRIBUTING.md` "Submitting a Pull Request" | Code first, then tests |
| T3 | Feb–May 2026 non-merge commits: 873 touched code and tests together, 850 code only, 327 tests only | `git log --name-only` classification over `scripts|src` vs `tests/` | Tests land within the same PR, after or alongside code; no red-then-green commit pattern seen |
| T4 | Thresholds lines 80 / statements 80 / functions 70 / branches 70, `all: true`, 159 exclusions | `vitest.config.js` lines 45–63 and exclude list | A real floor, narrowed by exclusions |
| T5 | `npm run test:coverage` runs in CI on push and PR | `javascript-testing.yml` "Run Vitest unit tests" | A drop below the floor fails CI |
| T6 | Cypress against `vite preview`, path-filtered workflows, sharded in release | `test-homepage.yml`, `test-dashboard.yml`, `test-news.yml`, `release.yml` `e2e` | E2E is part of the gate for UI changes and every release |
| T7 | No tests for Python or Bash deploy scripts; `cypress/**` not linted | `code-quality-assessment.md` Testing and Linting | Known gaps |

### Deployment

| # | Observation | Evidence | Inference |
|---|---|---|---|
| D1 | `deploy-s3.yml` is `workflow_dispatch` only; push-on-`main` added 2026-02-10 (`0097ba5875`) and removed 2026-05-17 (`3c77b66788`) | `git log -S"push:" -- .github/workflows/deploy-s3.yml` | Production deploys are deliberately manual (reason to confirm: likely build time and cost, see D3) |
| D2 | No `environment:` key, no required reviewers in `deploy-s3.yml` or `release.yml` | `grep environment` | Dispatch rights are the only approval gate |
| D3 | Deploy timeout 90 minutes ("routinely runs >15 minutes as the article corpus grows") | `deploy-s3.yml` line 28; commit "Increase timeout to 90 minutes for S3 deploy" (2026-08-30) | Deploy-on-merge would be expensive with the current build |
| D4 | Post-deploy check: CloudFront invalidation waited on, then the production domain is probed for the Mermaid runtime with 4 retries | `deploy-s3.yml` lines 386–465 | A narrow smoke test exists; no automated rollback |
| D5 | `release.yml`: manual, semver input, bump plus tag pushed to `main` atomically, parallel build/test/E2E, SBOM, SLSA, GitHub Release, Pages docs deploy, npm publish last | `release.yml` header and jobs | Release is independent of the production S3 deploy |
| D6 | `RELEASE_PROCESS.md` says a release deploys to S3/CloudFront; `release.yml` contains no S3 step | `RELEASE_PROCESS.md` lines 89–99; `grep -c -i s3 release.yml` = 0 | Doc drift; production update is a separate dispatch |
| D7 | Releases per month: 2 (May), 25 (Jun), 27 (Jul), 20 (Aug), 14 (Sep), 13 (Oct), 2 (Nov) | count of `chore(release): bump version to v1.*` commits | Frequent small releases, mostly carrying dependency bumps |
| D8 | One production target plus GitHub Pages DR; no staging | `architecture.md`, `deploy-s3.yml` env block, no staging references in workflows | Differs from the org default "deploy on merge to staging" |
| D9 | No IaC; AWS resources referenced by name | `technology-stack.md`, `dependencies.md` | Infrastructure changes happen outside the repo |

### Code Style

| # | Observation | Evidence | Inference |
|---|---|---|---|
| C1 | No formatter or `.editorconfig` | file listing | Formatting by convention only |
| C2 | ESLint recommended plus typescript-eslint, `no-explicit-any` error, ignores `cypress/**` | `eslint.config.js` | Strong type-safety stance |
| C3 | ESLint fails the `quality-checks.yml` job on any error (exit 1) | `quality-checks.yml` lines 58–73 | Lint is a blocking gate on PRs to `main` |
| C4 | Strict TS everywhere, 3 `eslint-disable`, no `@ts-ignore` | `code-quality-assessment.md` | Suppressions are rare |
| C5 | 2-space indent, single quotes, semicolons, `.js` import suffixes, `@module` headers, section comment banners | `src/browser/main.ts` | The house style an agent should match |
| C6 | Front-end rules: semantic HTML5, ARIA, no inline styles, CSS custom properties, WCAG 2.1 AA, 14 languages | `.github/copilot-instructions.md` "Architecture & Design"; `CONTRIBUTING.md` | Documented conventions |

## Interview Decisions

Source: `practices-discovery-questions.md`, answered by the human on 2026-12-04.

| Q | Decision | Effect on the artifacts | Matches current state? |
|---|---|---|---|
| Q1 | A: squash-merge PRs; direct pushes to `main` only for release automation and trivial maintainer fixes | Way of Working: merge style and direct-push policy | Yes (W2, W3, W6), and it narrows who pushes directly |
| Q2 | A: all Hack23 ISMS change rules are hard rules (change classes, CEO approval for agent/MCP config and `copilot-setup-steps.yml`, human review plus DCO for AI-assisted code) | Way of Working governance; Mandated rules for change classes, human review, and DCO; Forbidden rule for CEO approval | Documented (W8); enforcement not visible |
| Q3 | A: no walking skeleton; the codebase is mature | Walking Skeleton: off | Yes (S1) |
| Q4 | B: TDD from now on | Testing Posture `Methodology: tdd`, with red-green-refactor Ordering in the same PR | **No.** History shows test-after (T1–T3); TDD is the affirmed go-forward choice |
| Q5 | C: count the browser dashboards in coverage and raise the bar | Testing Posture coverage direction; no new number invented (thresholds will be set when the work is done) | **No.** Dashboards are mostly in the 159 exclusions (T4) |
| Q6 | D: staging that deploys on merge to `main`; production gated by manual approval | Deployment target practice, with today's state recorded as the gap | **No.** No staging; production is manual dispatch only (D1, D2, D8) |
| Q7 | A: only the maintainer (repo owner) deploys and releases | Deployment; Mandated rule | Consistent with a one-maintainer repo; not enforced by environment protection (D2) |
| Q8 | A: rollback = re-dispatch `deploy-s3.yml` from a known-good commit | Deployment rollback | Yes (D4: no automated rollback) |
| Q9 | A: the newsroom is paused on purpose | Way of Working and Deployment context | Explains no content since 2026-06-13 (W9) |
| Q10 | C: ESLint stylistic rules, no Prettier | Code Style formatter direction | **No.** Not configured yet (C1) |
| Q11 | A: all 9 candidate rules are hard constraints | `discovered-rules.md`: labels removed; Q2 additions (DCO, change classes) and the Q7 rule added | n/a |

## Interpretations

- The affirmed deployment practice (Q6) now matches the org default in `aidlc/spaces/default/memory/org.md` (deploy on merge to staging, production gated), but the project does not implement it yet. `team-practices.md` records it as the target, and records manual-only `deploy-s3.yml` with no staging as the gap. Closing the gap also needs staging infrastructure, and there is no IaC (D9).
- The Q4 TDD choice is a deliberate break from history. Code Generation in future intents should follow the affirmed `tdd` Methodology and Ordering, not the historic pattern.
- The Q5 coverage direction gives no number on purpose. The current 80/80/70/70 floor stays the enforced minimum until new thresholds are set.
- Q7 is recorded as a hard rule because the human stated it as a restriction. Q1, Q5, Q6, Q8, and Q10 are practices, not hard rules.

## Unresolved Uncertainty

- Exact coverage thresholds once the dashboards are included (Q5): deferred to that work.
- How staging will be provisioned (Q6) without IaC in the repo: not decided in this stage.
- Whether branch protection or environment protection will enforce Q1 and Q7, or whether they stay as conventions: not decided.
- What counts as a "trivial maintainer fix" for a direct push (Q1): left to the maintainer's judgment.
