<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T12:11:12Z — profiles limited to current members and ministers; Q5 was framed around about 350 current members and 24 ministers, so former members get no page and show as plain text. Recorded as an assumption the maintainer can widen.
- 2026-12-08T12:11:12Z — refreshing the ballot export listed as out of scope; Q1 answer A keeps the data as it is, so a refresh is not part of this work.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T12:11:12Z — NFR4 sets a 1 MB per-file limit on page data; the row-level exports (14 MB, 11 MB) would make drill-down unusable on phones, so drill-down data is prepared at build time. The limit is a default, flagged as an assumption.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
