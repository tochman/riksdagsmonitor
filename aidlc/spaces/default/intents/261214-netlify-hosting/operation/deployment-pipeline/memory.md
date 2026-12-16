<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:34:56Z — with code generation skipped in the infra plan, this stage wrote the real files (workflow, CLI pin, probe script, docs) in a worktree of feat/us-0906-netlify-deploy, as ci-config.md said.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T13:34:56Z — artifact hosts not listed in harden-runner, following the repository's other block-mode workflows that upload artifacts; probe logic moved to scripts/probe-mermaid.sh so draft and production share it.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:34:56Z — kept the build steps copied from deploy-s3.yml (not a shared action) since deploy-s3.yml stays untouched; verification of the deploy is the first real run, not tests (one-off exception).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T13:34:56Z — ZAP active scan must exclude /api/ before /api/* is enabled (live Stripe keys); recorded as rollout step 3 in RELEASE_PROCESS.md, not yet implemented.
- 2026-12-14T13:34:56Z — actionlint/shellcheck not available locally; first CI run is the check.
