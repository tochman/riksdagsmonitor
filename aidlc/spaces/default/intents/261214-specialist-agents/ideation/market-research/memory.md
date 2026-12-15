<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14 — the old gh-aw newsroom fails on schedule: Copilot answers 400 'model not supported' for claude-opus-5.5. Maintainer chose to fix it by leaving Copilot through this work (US-0206/0207), not by changing Copilot settings or the model; the old schedules stay on and keep failing until then.
- 2026-12-14 — the epic already decided the build (US-0207); market research confirmed it against Tool Runner, Managed Agents and gh-aw rather than reopening it.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14 — Batches for the first measured runs or synchronous? Batches halve cost but may delay results; requirements should decide.
