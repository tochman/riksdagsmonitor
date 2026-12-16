<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:00:59Z — Q2 was answered with "we already use riksdagsmonitor.netlify.app", which gives the address but not the plan. The plan limits are recorded as assumption A2 for infrastructure design to check rather than asked again.
- 2026-12-14T13:00:59Z — Q3 (token only in production) combined with Q4 (draft then publish) meant two approvals per merge. I asked Q7 as a follow-up, and the maintainer chose one approval: upload the draft, probe it, then publish.
- 2026-12-14T13:00:59Z — Q1 puts the Supabase side in scope, but project rules forbid agents deploying to Supabase. FR5 therefore documents the steps the maintainer takes, and FR4 changes only the repository's own settings (`config.toml`).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:00:59Z — The practices say "each merge deploys to a test address, then the maintainer promotes". The answers replace that with one approval before the draft upload, and the publish is gated by the probe. This is the maintainer's choice, recorded as FR1.2 to FR1.5.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
