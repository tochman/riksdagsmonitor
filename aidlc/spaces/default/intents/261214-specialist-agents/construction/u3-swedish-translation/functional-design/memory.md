<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T08:52:34Z — Q1 says numbers are normalised and compared; scale words (billion/miljard, trillion/biljon) and am/pm times count as part of the number, because a wrong scale word is a wrong figure.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T08:52:34Z — the check goes past the four things FR6.3 names: table, fence and diagram shape, a 25 % length limit (both from the brief validator) and untranslated English paragraphs. They catch dropped or untranslated text that headings and figures miss.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T08:52:34Z — no second attempt after a budget, monthly-limit or time refusal: U1 would refuse it as well, so FR6.5 one repair attempt is not spent on a call that cannot be sent.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T08:52:34Z — how the analyse job gets the assembled article before translation, when Domain Design assembles it in publish; carried to U4.
