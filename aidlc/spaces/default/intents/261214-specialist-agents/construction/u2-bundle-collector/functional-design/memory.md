<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T19:55:00Z — Q1's answer named "the downloader's existing significance score", but no per-document score exists (review R-01). Kept the answer's intent (rank by significance) with a new, explained score (BR2.5); tell the person.
- 2026-12-14T19:55:00Z — the old downloadAllDocuments and fetch tasks are not reused (no date filter, errors swallowed); collect calls the MCP client's date-filtered search_dokument directly (R-01, R-02).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T19:55:00Z — val.se's 2026 result file format is not known until it is published; the parser for the seat summary must be built against the real file, so an unparsable file is a failed source rather than a crash.
