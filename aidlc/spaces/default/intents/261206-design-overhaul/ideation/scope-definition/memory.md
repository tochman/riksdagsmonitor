<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

- 2026-12-06T17:03:36Z — Read Q7 B ("Lighthouse on every page in scope") as every public page in the default language; whether the 14 language variants each need their own Lighthouse run is left for requirements analysis.
- 2026-12-06T17:03:36Z — Settled review findings R-01, R-03, R-04 and R-05 from the intent review through Q2, Q6 and Q7. R-02 (how each US-0405 check is verified) belongs in requirements, so no question was asked here.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
