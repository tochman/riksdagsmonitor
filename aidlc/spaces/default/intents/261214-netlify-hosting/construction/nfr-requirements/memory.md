<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:07:46Z — infra scope has no functional design, so the NFR context came from requirements.md and the code knowledge base, as the stage file allows; the observability rows are numbered under NFR5 because they report its probe results.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T13:07:46Z — no SLO or health metric for the site, against the operation-phase guardrail; the maintainer chose no availability target (Q3), so the deploy probes stand as the health and error signals.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:07:46Z — build job outside the production environment, deploy job inside it; keeps the token away from npm ci and the build, at the cost of a 1-day artifact limit on late approvals.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T13:07:46Z — the exact restore-deploy CLI operation and the credit prices were taken from Netlify's public pages and a forum answer; confirm both against the pinned CLI and the account in infrastructure design.
