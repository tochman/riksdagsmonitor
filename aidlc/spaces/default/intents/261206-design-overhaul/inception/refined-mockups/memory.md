<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-06T19:55:00Z — Checked the repo before asking: no dashboard is gated today (13 dashboard pages plus the politician dashboard, all free), and open-data/index.html states no licence. The hub mockup's 4/10 split was invented sample content.

## Deviations

- 2026-12-06T19:55:00Z — Scope change: the person kept the drawn split (Q1 C) and chose to gate the 10 dashboards in this work (Q8 A), overriding Scope Definition Q6 (behaviour unchanged). Recorded in mockups.md as a new requirement with its origin; Domain Design must decide what the gate protects, since the dashboard CSVs are public open data.
- 2026-12-06T19:55:00Z — The light control border #9aa3b0 from the earlier boards is 2.5:1 on white and fails 3:1; design-system-mapping.md sets #858e9b.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs

- 2026-12-06T19:55:00Z — The match rule stays the maintainer's judgement (Q6 B), keeping User Stories review R-02 as an accepted risk.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
