<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

- 2026-12-08T06:27:10Z — in-stage fix: `tests/image-optimization.test.ts` now skips `fixtures` folders; it had scanned U2's frozen pre-overhaul test page. Test config only.
- 2026-12-08T06:27:10Z — Loop-back 1 planned (NFR1 Not Met, CLS 0.283 from the frame header's language picker swap, root cause in u2-site-frame). Not yet executed: with stage-by-stage Construction the jump reopens all nine units for fresh plan approvals and reviews, so the person is asked how to run it (reopen all, switch to one unit at a time and reopen only U2, or accept the scores).
- 2026-12-08T08:33:20Z — run 2 in-stage fix: `member-pages-direction-a.cy.js` now waits for the members' access check before measuring edges (cold-visit timing failure). Test only.
- 2026-12-08T08:33:20Z — run 2 halt-and-ask instead of an autonomous loop-back: one of the two remaining Lighthouse fixes (splitting the 6 MB political intelligence page) is outside the design overhaul, and the person said they would decide on these two pages.
- 2026-12-08T10:05:00Z — run 3 passes every command; Lighthouse 15 of 16 at 90+; political intelligence (82) recorded as Not Met (accepted exception) rather than folded into Met, so the gate shows it plainly.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
- 2026-12-08T06:27:10Z — type errors in `supabase/functions/_shared/` (from `b908811df4`, an earlier piece of work on this branch) break `npm run build:lib`; outside this overhaul, flagged for the person.
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
