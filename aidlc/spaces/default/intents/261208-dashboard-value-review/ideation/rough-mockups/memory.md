<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-08T11:30:08Z — Q6 and Q7 were answered "No preference", so the summary is drawn as a ruled "In short" box (A) and the figures as a row with a data date and "How to cite this" line (C). Both are marked as picks in wireframes.md so the maintainer can change them.
- 2026-12-08T11:30:08Z — Q3 said the trend form is decided per dashboard, so three forms are drawn across the boards (thin last-term bar, period switch, side-by-side columns) as starting points rather than one standard.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

- 2026-12-08T11:30:08Z — Figures and names on the boards are sample content, not pulled from the CIA exports; drawing 14 dashboards with real figures would have meant building each dashboard's data now, which belongs to its own review. Member names are "Member N" placeholders so no real person is tied to invented numbers.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

- 2026-12-08T11:30:08Z — All 14 boards import one shared Dashboard component with per-dashboard data, instead of 14 hand-written pages. It keeps the pattern identical everywhere and mirrors building the shared parts once; the cost is that page copy is edited in each board's data rather than retyped in place on the canvas.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
