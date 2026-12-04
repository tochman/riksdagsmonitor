<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-04T08:05:00Z — Domain Design run on a bugfix-scope discovery: modelled the existing system as built (12 components) rather than designing new code; FR8 treated as realised by the model itself.
- 2026-12-04T08:05:00Z — File-mediated handovers (CIA CSVs, baked stats, prebuild chrome rewrite) modelled as `async` interactions, since the catalogue's style enum has no build-time value.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T08:18:17Z — Revision for the person's change request (fix the two major and four minor review points): beyond those, corrected two facts found while re-checking: the registry holds 13 article types, not 14 (the 14th workflow is news-translate), and only 3 of 12 dashboard files use the shared error helpers, not 5. Also quoted two YAML summaries whose colons broke the catalogue's parse. The questions file's earlier "5 of 12" note was left as written; the correction is in F2.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-04T08:05:00Z — Vote, Speech and CalendarEvent kept as entities despite having no declared types; identifiers labelled "not typed in code" instead of dropping the concepts (finding F1).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-04T08:05:00Z — Code Generation will carry documentation-only changes (DD-Q4 = A); its plan must state plainly that the deliverables are documents, not code.
