<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:20:46Z — infra scope has no domain or functional design; the component topology comes from nfr-design/logical-components.md and the codebase (netlify.toml, supabase/, .github/workflows/).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T13:20:46Z — artifact retention is 3 days instead of NFR6.4's 1 day (infrastructure Q3); NFR3.4 widened to push or workflow_dispatch on main, enforced also by the environment branch policy.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:20:46Z — kept one approval per merge and accepted *.netlify.app egress in the token-holding job (Q1, recorded for THREAT_MODEL.md) over a token-free probe job that would need two approvals.
- 2026-12-14T13:20:46Z — Stripe live keys from the start (Q4): the FR6 check starts a real checkout and cancels before paying.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T13:20:46Z — Netlify credit prices, deploy history length and the CLI's restoreSiteDeploy/getSite behaviour to be confirmed on the account and on the first run.
- 2026-12-14T13:20:46Z — requirements OQ4 (which branch carries the pull request) still open for code generation.
