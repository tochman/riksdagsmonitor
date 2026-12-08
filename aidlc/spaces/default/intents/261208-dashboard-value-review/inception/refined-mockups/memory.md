<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T12:41:56Z — Drew the 14 dashboard boards with figures extracted from the CIA exports instead of the rough boards' illustrative numbers; the person chose to refine all 14 now [Q1], and an honest board needs real figures. Values the extraction did not reach stay in [brackets] rather than being invented.
- 2026-12-08T12:41:56Z — Used placeholder names (Member N, Minister N) on every board; real names on a private design canvas add nothing to the design and would put real people next to risk scores.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T12:41:56Z — Requirements FR2.2 (2023/24 as the newest full session) rests on a false premise: that session holds 6 recorded votes and full vote-by-vote records end in 2013/14. Asked the person as Q8; they chose party data to 2026 for Attendance and Parties and 2013/14, clearly dated, for Close votes and Government alignment. The FR2.2 text is not edited here.
- 2026-12-08T12:41:56Z — Risk has no score history, so its "against last term" comparison was dropped and the board shows risk levels instead; noted for the Risk review (FR4.2).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T12:41:56Z — Kept a note under each board listing its replacements and caveats rather than a "Replaced" label inside the board; the board stays as it would look when built, and the maintainer still sees every replacement (FR2.3).
- 2026-12-08T12:41:56Z — Variant boards (dark, phone) import the Parties and member profile boards instead of copying them, so they cannot drift; the Arabic boards pass translated data to the shared components.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T12:41:56Z — The Coalitions export has no date column; its "Data as of" needs a source at build time.
- 2026-12-08T12:41:56Z — Per-party colours for the profile initials need a contrast check when the shared tokens are added.
