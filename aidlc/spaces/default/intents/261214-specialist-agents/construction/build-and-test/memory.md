<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T13:34:39Z — the units' coverage commands only work with the options in the documented order; with --coverage.include last, every project file was counted and the target failed

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T13:34:39Z — Loop-back 1: U5 goes back to Code Generation to add two GitHub hosts to the lists in newsroom.yml (review finding R-01); details in the Loop-Back Log in test-results.md
- 2026-12-15T13:34:39Z — added scripts/newsroom/tools to the entry list in knip.json; the recorder that is run by hand failed the blocking unused-file check

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T13:34:39Z — the time of real runs, the monthly limit and the branch rule of the environment newsroom can only be shown by a first run or the maintainer's setup
