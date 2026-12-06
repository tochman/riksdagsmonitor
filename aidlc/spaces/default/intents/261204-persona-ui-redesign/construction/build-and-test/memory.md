<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-06T11:45:00Z — Loop-back 1 to code-generation for u5-dashboards: NFR2 Not Met (hub 78, attendance 82, committee workload 53 on Lighthouse mobile); planned fix is summary CSVs for committee workload and attendance, static finding headings, and an eager hub banner with lazy d3 and chart loading.
- 2026-12-06T11:45:00Z — Per-unit Vitest commands were not re-run one by one: each is a subset of the full-suite coverage run, which passed every file. The person asked for the full suite once near the end instead of repeated runs.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
