<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations

- 2026-12-08T11:09:21Z — Counted the politician dashboard as the 14th dashboard; the hub lists 13 dashboards, and the request says 14, so the politician dashboard (linked from the hub but not in its table) makes up the count. Recorded as an assumption for the person to confirm.

<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T11:14:00Z — Correction: the politician dashboard is the 9th row of the 14-row hub table and a subscriber dashboard (src/browser/dashboards/access-policy.ts), not a 14th extra; Q5's context wrongly grouped it with the free ones. Removed the wrong assumption and fixed the counts to 4 free + 10 subscriber.
