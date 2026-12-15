# Code Summary: U1 `u1-claude-budget`

U1 is the newsroom's single door to Claude, its $4.00 budget guard with a write-ahead journal, and the run log carried through the collect, analyse and publish jobs. It was built test first (TDD), layer by layer, following the approved plan's 17 steps. Change classification: **Normal** (new code with no effect on the live site; human review and DCO sign-off before merge).

## Files created

Application code under `scripts/newsroom/`:

| File | Holds |
|---|---|
| `shared/types.ts` | Value types and the enum value lists (call kinds, models, outcomes, stop reasons, journal lines, run log) |
| `shared/clock.ts` | The injected `Clock`, the real `systemClock` and the `TestClock` used by every test |
| `claude/limits.ts` | Model, input cap, `max_tokens` and effort per call kind, frozen; the ceiling and time limits |
| `claude/prices.json` | List prices checked on 2026-12-14: Sonnet 5.5 $2 / $10 (cache write $2.50, read $0.10), Opus 5.5 $4 / $20 (cache write $5, read $0.20) |
| `claude/prices.ts` | Price-file loader and the integer micro-dollar cost arithmetic (margin, reservation, worst cases, actual cost) |
| `claude/gateway.ts` | `ClaudeGateway.callClaude()`: count with a 30 s abort, deadline check, admission, stream with a 10-minute hard abort, classification, settlement and budgeted retries |
| `claude/client.ts` | The only SDK import and key read; `createGateway()`; SDK error mapping to status and error type |
| `budget/budget-guard.ts` | `BudgetGuard`: promise-chain lock, reservations, settlement, `articleFits()`, monthly limit, deadline, fail-closed `broken` state |
| `run-log/guards.ts` | Type guards for the price file, `run-log.json` and journal lines, naming the first failing field |
| `run-log/redact.ts` | `redact()`, `redactString()`, `setRedactionSecret()` and `safeConsole` |
| `run-log/journal.ts` | Write-ahead `call-journal.jsonl` (append, `writeSync` and `fsyncSync` per line), reading with torn-line handling, and folding with dedup by `callId` |
| `run-log/run-log.ts` | `openRunLog()`, `RunLog` (`close`, `setStopReason`, `recordArticles`, `setFields`, `addNote`), `withRunLog()`, `writeRunLogError()`, `deriveTotals()` |
| `run-log/process-guard.ts` | `installProcessGuard()` for uncaught exceptions and unhandled rejections |

Tests under `tests/newsroom/`: `helpers.ts`, `run-log/{guards,redact,journal,run-log,process-guard}.test.ts`, `claude/{limits,prices.contract,gateway,client,single-door}.test.ts`, `budget/budget-guard.test.ts`, `shared/clock.test.ts` and `integration/u1-three-jobs.test.ts`.

## Files modified

- `package.json` and `package-lock.json`: `@anthropic-ai/sdk` added to `dependencies`, pinned exactly at `1.20.0` with `npm install --save-exact` (NFR4.4).
- `eslint.config.js`: one block for `scripts/newsroom/**/*.ts`, excluding `client.ts`. It sets `no-restricted-imports` for `@anthropic-ai/*`, and `no-restricted-syntax` for `process.env.ANTHROPIC_API_KEY` (dot and bracket forms) and for a dynamic `import()` of `@anthropic-ai/` (NFR1.1).
- `docs/features/epic-02-newsroom.md` and `docs/FEATURES.md`: US-0207, its epic status line and the epic's row set to 🚧 In progress (story-lifecycle rule).
- `tsconfig.scripts.json` and `vitest.config.js`: not changed. They already include `scripts/**/*.ts` and `tests/**/*.test.ts`.

## Key implementation decisions

- **Money in integer micro-dollars.** Prices are scaled to integers before multiplying, and a partial micro-dollar is rounded up. The margin is `ceil(count × 105 / 100)` in integer arithmetic. The contract test asserts the exact worst cases: 2,360,000 for 5 specialists and 2,495,000 for 6.
- **The gateway never throws.** Every path returns `{ ok: true, reply, text, record }` or `{ ok: false, outcome, errorType, record }`. A failed count is retried at most twice and then recorded as `count-failed`, with nothing sent. A retry goes back to the deadline check and a fresh admission without recounting (W2 step 6).
- **Hard aborts on the injected clock.** Each count and each stream races an `AbortController` timer on the `Clock`. The race rejects at the limit even if the work ignores its signal (NFR2.2), and the work's own late rejection is swallowed.
- **Error classification.** These map as follows:
  - A status error is an HTTP error before any stream, so it books 0.
  - A failure with no status is a lost connection or an SSE error event mid-stream. It books the whole reservation.
  - A local timeout books the whole reservation and may be retried.
  - A 402 or `billing_error` is the monthly limit, with no retry.
  - An unknown thrown value becomes `unexpected-error` and is not retried.
  - Stop reasons: `max_tokens` gives `truncated`, `refusal` gives `refusal`, and any other non-`end_turn` stop gives `api-error` with error type `stop_reason:<value>`. Each books its reported usage.
- **Request body.** It holds only `model`, `max_tokens`, `system` (when given), `messages`, `thinking: {type: "adaptive"}` and `output_config.effort`. There is no `inference_geo`, `metadata` or `fallbacks`. Cache markers set by callers pass through unchanged (BR2.5).
- **Secrets.** `client.ts` reads the key once and hands it to `setRedactionSecret()`. SDK errors are reduced to `{ status, errorType, retryAfterMs }` in `client.ts`. Every file write (journal, run log, error file) passes through `redact()`, and a string holding the key or `sk-ant-` is replaced whole by `[redacted]`.
- **Stop reasons at the door (BR3.3).** When a stop reason is set, `callClaude` records a refusal and sends nothing. It uses `monthly-limit` for the monthly limit and `out-of-time` for the time limit. Any other reason uses `refused-by-budget` with error type `stop-reason:<reason>`.
- **Run log.** It is written atomically (a temporary file, then a rename). U1-owned fields cannot be overwritten through `setFields()`. Totals per agent and per run are derived at every write and labelled `list-price estimate` (BR3.5). The journal is folded in at open and at close, and dedup by `callId` keeps that idempotent.

## Test results (unit-scoped only, per the team rule)

- `npx vitest run tests/newsroom/`: **13 files, 160 tests, all passed**.
- `npx tsc --noEmit -p tsconfig.scripts.json`: exit 0.
- `npx eslint scripts/newsroom tests/newsroom`: exit 0.
- Step 16 lint check: a scratch file under `scripts/newsroom/` importing the SDK and reading the key reported `no-restricted-imports` and `no-restricted-syntax`. The file was then removed. The same check is kept as a permanent test in `single-door.test.ts`.
- U1 coverage command (`npx vitest run tests/newsroom/ --coverage --coverage.include='scripts/newsroom/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85`): exit 0. All files: statements 98.59%, branches 95.39%, functions 99.37%, lines 99.38%. Every TypeScript module meets the per-module target of 90% lines and 85% branches:
  - lines: every TypeScript module is at 100%;
  - lowest branches: `guards.ts` at 90.62% and `clock.ts` at 90.9%.

  `prices.json` shows 0% only because the glob `scripts/newsroom/**` also matches that data file, which is read with `fs` and not imported. It is not in the full-suite coverage include (`scripts/**/*.ts`).
- No coverage threshold or configuration was changed.

## Tests written but not executed in this stage

- **Full suite**: `npm test` and `npm run test:coverage` were not run. The team rule runs the full suite once, at the end of the intent, and CI (`javascript-testing.yml`) runs it on the pull request.
- No U1 test was left unrun. No test calls the real Claude API.

## Deviations from the plan

1. **Extra module `scripts/newsroom/claude/prices.ts`.** The plan's file list names `prices.json` but no loader. The loader and the cost arithmetic live here so the contract test, the budget guard and the journal share one implementation.
2. **Extra test file `tests/newsroom/shared/clock.test.ts`.** Added to bring `clock.ts` up to the U1 per-module coverage target. A few coverage tests were also added to existing files after Green: `client.test.ts`, `gateway.test.ts`, `process-guard.test.ts` and `prices.contract.test.ts`.
3. **How the integration test kills analyse.** The plan says the kill is simulated "by throwing from the fake stream before `settled`". The gateway catches a throw and settles it, so a throw cannot leave a `reserved` line without a `settled` line. The test instead lets the writer's stream never answer, and abandons the analyse job without closing its run log or settling, the way a cancelled runner leaves it. Publish then books the reservation in full, as the plan expects.
4. **Field names and shapes.**
   - Call records keep money as integer `reservedMicros` and `costMicros` plus `estimatedCostUsd`, following the security design's integer micro-dollars. `entities.md` names `reservedUsd`.
   - Call records carry the `requestId` the security design adds.
   - The run log carries `notes` and a derived `totals`.
   - `run-log.error.json` uses `{ job, at, errorType }`.

## Open issues

- **Monthly spend cap as a 429.** The Claude API reference (`shared/error-codes.md`) says the monthly spend cap arrives as a 429 `rate_limit_error` with `error.details.error_code = "enforced_spend_limit_reached"`, while BR1.7 names a 402 `billing_error`. U1 implements BR1.7 as designed. A spend-cap 429 is treated as a rate limit: it is retried twice, each attempt booked at $0, and then fails as `api-error`, so later calls keep trying. The maintainer should decide whether that error code should also count as `monthly-limit`. It would be a small change in `client.ts` and `gateway.ts`.
- **Production audit.** `npm audit --omit=dev` now lists `zod` 4.6.5 (high, GHSA-mrhx-c7xc-m3w5). The SDK declares zod as an optional peer dependency, and zod was already in the lockfile through dev tooling (knip, lighthouse). The audit also lists `cross-spawn` and `ws` through cypress. A fix is available through a zod upgrade. It was not applied, because the plan names only the SDK install.
