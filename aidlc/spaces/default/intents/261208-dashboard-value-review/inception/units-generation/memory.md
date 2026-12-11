<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T12:57:15Z — Added edges for shared older-module files (U3 to Parties, Coalitions, Anomaly detection, Risk) even though they are not code calls: the stage rule lets edge-free units be built in separate copies, and these would edit one file twice.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T12:57:15Z — The plan question said the build order is chosen in Delivery Planning, but this plan has no Delivery Planning stage (12 stages). The unit files say the approved hub order (FR4.3) is applied when Construction starts.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T12:57:15Z — Kept the four free dashboards as separate units [Q1] rather than one: each is approved on its own (FR3.2), and a unit is one approval.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T12:57:15Z — The requirement text updates (FR2.2, FR6.1, FR6.2, FR6.3) are proposed as part of U1; confirm when Construction starts.
