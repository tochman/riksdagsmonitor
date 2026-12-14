<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T00:00:00Z — Red, layer 1 (Step 3): `npx vitest run tests/newsroom/` failed with 2 files failing: "Failed to resolve import ../../../scripts/newsroom/claude/limits.js" and ".../run-log/guards.js"; Green: 18/18.
- 2026-12-14T00:00:00Z — Red, layer 2 (Step 6): 4 files failed: unresolved imports `claude/prices.js`, `run-log/journal.js`, `run-log/redact.js` (journal also from run-log.test); Green: 65/65.
- 2026-12-14T00:00:00Z — Red, layer 3 (Step 9): `tests/newsroom/budget/` failed: unresolved import `budget/budget-guard.js`; Green: 24/24 (89 in total).
- 2026-12-14T00:00:00Z — Red, layer 4 (Step 12): client, gateway and process-guard tests failed on unresolved imports; single-door failed with ENOENT on `scripts/newsroom/claude/client.ts`; the two lint-block tests already passed because Step 1 added the block. Green: 142/142.
- 2026-12-14T00:00:00Z — A retry goes back to the deadline check and a fresh admission without recounting tokens (W2 step 6 "go back to step 2").
- 2026-12-14T00:00:00Z — When a stop reason is set, the gateway refuses at the door: the monthly limit maps to monthly-limit, the time limit to out-of-time, any other reason to refused-by-budget with error type `stop-reason:<reason>`, because the outcome enum has no dedicated value.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T00:00:00Z — Added `scripts/newsroom/claude/prices.ts` (price loader and integer cost arithmetic), which the plan does not name; shared by the contract test, the budget guard and the journal.
- 2026-12-14T00:00:00Z — Added `tests/newsroom/shared/clock.test.ts` plus coverage tests in existing files after Green, to meet the U1 per-module target (90% lines, 85% branches); no threshold changed.
- 2026-12-14T00:00:00Z — The integration test simulates the analyse kill with a never-answering stream and an abandoned job, because a throw from the fake stream is caught and settled by the gateway by design.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T00:00:00Z — The API reference reports the monthly spend cap as a 429 with error_code `enforced_spend_limit_reached`; BR1.7 names a 402 billing_error. Should that code also count as monthly-limit?
- 2026-12-14T00:00:00Z — `npm audit --omit=dev` now lists zod 4.6.5 (high), an optional peer of the SDK that was already in the lockfile through dev tools; a zod upgrade was not applied (not in the plan).
