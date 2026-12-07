<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-07T08:00:00Z — Q1 A (protect the data) collided with the CSVs being committed to the public repo; asked Q5, answer A: the daily refresh stops committing protected datasets and uploads them to the private bucket.
- 2026-12-07T08:00:00Z — Read "protected datasets" as datasets used only by subscriber dashboards; a dataset shared with a free dashboard stays public (recorded as an assumption in components.md).

- 2026-12-07T09:00:00Z — Revision after review R-01 to R-03: found every CSV is copied from the public Hack23/cia repo and the loader falls back to it; asked Q6, answer A. The gate now protects the dashboards, not the data. Removed CiaDataLoader, DataPublisher and the private-bucket path; ADR-002 and ADR-005 rewritten; theme script is now a first-party file (R-06).
- 2026-12-07T09:00:00Z — Corrected my own claim that the members' check caches status; it calls the server each page, so the design adds a 5-minute sessionStorage cache.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs

- 2026-12-07T08:00:00Z — Reusing the members' file service (ADR-002) adds a server call per subscriber dashboard view, accepted for real data protection.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
