<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T12:51:33Z — Treated the interface text layer, design tokens and Vite page sets as external dependencies, not components: this work only adds texts, tokens and pages to them, with no logic of their own.
- 2026-12-08T12:51:33Z — Gave person figures to DashboardDataBuilder rather than the profile generator, reading [Q4] "every prepared file" to include them, so drill-downs, the member lookup and profiles compute a figure once.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T12:51:33Z — US1.6 (maintainer review process) is traced as N/A: no code component realises it.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T12:51:33Z — Kept the drill-down panel inside DashboardFramework instead of a component of its own; its states and focus rules are framework rules and it has no meaning without a chart.
- 2026-12-08T12:51:33Z — Modelled the gate as calling the views, older modules and profile view (it hands containers over through the lazy loader), which keeps the graph acyclic: nothing calls back into the gate.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T12:51:33Z — The page count for profiles (about 5,200) must be measured against the 90-minute build in Functional Design.
