<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14 — Focused scan chosen; first publish refused because snapshot named folders without a trailing slash; fresh snapshot with slashes gave the same store and source fingerprint, so the scan was reused and published.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14 — Scan findings for design: aggregator publishes every root .md, not only the ordered ones; no file for a translated article body (validate-file-ownership forbids article.<lang>.md); old schedules still in news-*.lock.yml; analysis-reader rule 'AI must read it all as context' vs passing excerpts to the Opus writer; existing mcp-client reusable.
