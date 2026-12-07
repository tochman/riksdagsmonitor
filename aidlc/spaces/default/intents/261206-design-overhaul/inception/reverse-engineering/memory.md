<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-06T18:05:00Z — Focused scan chosen by the person; the old full-repo coverage is kept as prose but recorded as shallow, since it could not be re-verified.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-06T18:05:00Z — 560 older news pages (Feb to early Apr 2026) have no shared frame and rely on the legacy stylesheet; requirements must say whether they count as "every public page".
- 2026-12-06T18:05:00Z — politician-dashboard, political-intelligence and sitemap pages are public but were only skimmed; requirements should decide whether they are in scope.
