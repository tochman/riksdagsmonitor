<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-04T10:30:00Z — Code Generation carried documents only (ADR-006); the TDD contract was applied as document checks run before (Red) and after (Green) the edits, since a Vitest file would be code (C1).
- 2026-12-04T10:30:00Z — "Archive" was defined as removal from the working tree with the restore commit (`7013442c`) recorded in the summary report, because moving files to an archive folder would create new Markdown paths.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-04T10:30:00Z — Check 3b cannot come out empty as written: its pattern also matches same-folder `media-framing-analysis.md` links in generated trees (`analysis/daily/**`, `docs/api/**`), which must not be hand-edited, and the summary report names the removed files on purpose. Plan Step 3 treated check 7 as a pass-before check, but it fails before the edits by design. The plan's "Step 8" for the report means Step 10.
- 2026-12-04T10:30:00Z — A few small corrections beyond the listed items, on the same documents and same kind of fact: two non-existent npm commands in `BCPPlan.md`, two rows for the deleted `scripts/ai-analysis/` in `analysis/README.md`, the test count and "dual deployment" claim in `README.md`, and the missing `agentic-workflows` entry in `SKILLS.md`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-04T10:30:00Z — `THREAT_MODEL.md` still names "Claude Opus 4.8" in about 25 places (it was outside check 4's file list); line 1908 even pairs that name with `engine.model: claude-opus-5`. Correcting it belongs to the owner's overdue threat-model review.
- 2026-12-04T10:30:00Z — The "Next review" column in the `ARCHITECTURE.md` portfolio matrix disagrees with several document headers; only the owner may change review records.
