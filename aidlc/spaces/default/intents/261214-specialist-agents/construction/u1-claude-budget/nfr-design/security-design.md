# Security Design: U1 `u1-claude-budget`

Upstream: `construction/u1-claude-budget/nfr-requirements/security-requirements.md` (NFR1.1 to NFR8.1), `tech-stack-decisions.md`, and `construction/u1-claude-budget/functional-design/functional-spec.md`, `rules.md`, `entities.md`. No design questions were needed: the NFR requirements and the answered questions of both earlier stages settle every choice below.

U1 is a library, so this file holds the security design and the design of its cost, time, reliability and observability controls. The module layout is in `logical-components.md`.

## 1. One door to the API (NFR1.1)

- `scripts/newsroom/claude/client.ts` is the only module that imports `@anthropic-ai/sdk`. It builds the client with `maxRetries: 0` and exports nothing but `createGateway()`.
- `eslint.config.js` gets, for every file except `client.ts`:
  - a `no-restricted-imports` rule with the pattern `@anthropic-ai/*` (the SDK and any other Anthropic package);
  - a `no-restricted-syntax` rule that forbids `process.env.ANTHROPIC_API_KEY` and `process.env['ANTHROPIC_API_KEY']`, and any dynamic `import()` whose argument starts with `@anthropic-ai/`.

  Lint already blocks merges (`quality-checks.yml`).
- A test scans every file under `scripts/newsroom/` for the strings `@anthropic-ai/`, `ANTHROPIC_API_KEY` and `api.anthropic.com`, and expects them in `client.ts` only. This also catches a raw `fetch` to the API host, which lint cannot see.

## 2. Budget design (NFR1.2, NFR1.3, NFR1.4)

**Admission lock.** BudgetGuard holds one promise chain. `reserve()` and `settle()` each append their work to the chain, so reservations and settlements run one at a time in the job's single Node process, while the API calls themselves still run in parallel. Each task is appended as `chain = chain.then(task)` with its own result promise returned to the caller, and the chain itself continues from `task` settled either way, so one failing task can never wedge the tasks behind it.

**Failure policy (fail closed).** BudgetGuard has a `broken` flag.

| What fails | What happens |
|---|---|
| Appending the `reserved` line | The call is not sent. The in-memory reservation is released, the guard turns `broken`, and the job stops with error type `journal-write-failed` in the run log (or in `run-log.error.json` if the log cannot be written either). |
| Appending the `settled` line | The guard turns `broken`, and the job stops the same way. The `reserved` line is already on disk, so the next fold-in books the whole reservation, which is the safe side. |
| Any other throw inside a chain task | The guard turns `broken`. |
| Any admission while `broken` | Refused with outcome `api-error`, error type `budget-guard-broken`. No call is sent. |

**Reservation.** `margined = ceil(countedInput × 1.05)` (NFR1.4). The input cap of BR2.2 is checked on `margined`, so a call is refused with `input-too-large` when `margined > maxInputTokens`. Then `reservation = margined × cacheWritePerMTok / 1e6 + maxOutputTokens × outputPerMTok / 1e6` (BR1.2). Because `margined ≤ maxInputTokens`, no single reservation can exceed its kind's worst case, so `articleFits()`, the $2.36 and $2.50 figures and the contract test all stay correct with the margin. Amounts are kept as integer micro-dollars (millionths of a dollar), so sums never drift with floating point; the run log shows dollars with four decimals.

**Write-ahead journal (NFR1.2).** Each call gets a fresh `callId` (a random UUID) per attempt; a retry is a new attempt with its own `callId`, linked by a shared `requestId`. So a retry's spend is never hidden by dedup.

| Moment | Line appended to `call-journal.jsonl` |
|---|---|
| Admitted, before sending | `{"type":"reserved","callId",…,"reservedMicros"}` |
| Ended (any outcome) | `{"type":"settled","callId",…,"costMicros","outcome",…}` |
| Refused before admission | `{"type":"settled",…,"costMicros":0,"outcome":"refused-by-budget"}` (no `reserved` line) |

The journal is opened once per job in append mode. Each line is written with one `writeSync` of the whole line plus `\n`, followed by `fsyncSync`, so a line is on disk before the call is sent and is either whole or the torn last line of a killed job. The fsync makes this hold for a lost runner disk write too, as far as the runner's disk survives at all. If the disk does not survive, the artifact upload does not happen either, and the case below applies. When a job folds the journal in (W1 step 4), it:

1. skips a torn last line and notes `journal-torn-line` in the run log (NFR7.2);
2. pairs lines by `callId`; a `reserved` with no `settled` is booked at `reservedMicros` with outcome `timeout` and error type `job-ended`;
3. ignores a `callId` already in `run-log.json`, so folding twice changes nothing.

**Where the journal can still be lost.** The journal reaches the next job only through the run-folder artifact, uploaded with `if: always()`. A hard runner loss that skips that step loses the journal. The analyse job is then not re-run (BR3.6, `rerun-refused`), so no later AI call is made on a budget that lacks it; the Console's $100 monthly limit stays the outer cap (C-04). This residual risk is accepted.

**Price and limit guard (NFR1.3).** `tests/newsroom/claude/prices.contract.test.ts` loads the shipped `prices.json` and `limits.ts`, and fails when a model in the limits has no price, or when the article worst case for 5 or 6 specialists is above $4.00.

## 3. Time limits (NFR2.1, NFR2.2, NFR2.3)

- `jobStart` is the clock's time when the job's entry point calls `openRunLog()`, its first act. The job deadline is `jobStart + 55 min`, read from an injected clock. The entry point starts within seconds of the job, so the 5 minutes left before the 60-minute job timeout cover setup, the last write and the artifact upload.
- **Count**: before each count attempt the gateway checks `deadline − now ≥ 10 min + 30 s`; each count runs under its own `AbortController` that fires at 30 s.
- **Call**: before admission the same deadline check runs (BR2.10). The call's `AbortController` fires at 10 minutes from the moment it is sent, and covers the whole stream, whatever the SDK does with its own timeout once headers arrive. An abort is outcome `timeout`, booked at the whole reservation (BR1.4).
- Backoff waits use the same clock, so tests run with a fake clock and no real waiting.

## 4. Retries and error classes (NFR3.1)

| Class | Statuses and conditions | Action |
|---|---|---|
| Retryable | 429, 529, 500 to 599, timeout, connection error | Up to 2 retries. Before retry `r` (1 or 2), wait `min(30 s, 2 s × 2^r) + jitter`, where jitter is uniform from 0 to 1 s: about 4 s, then about 8 s. If a 429 carries `retry-after`, wait `min(30 s, retry-after)` instead. Each attempt is counted and admitted afresh. |
| Monthly limit | 402 with type `billing_error` | No retry; `monthlyLimitReached`; stop reason `monthly-limit` |
| Fatal | 400, 401, 403, 404, 413, any other status, any stop reason other than `end_turn`, `max_tokens` or `refusal` | No retry; outcome `api-error` |
| Reply unusable | `max_tokens` (truncated), `refusal` | No retry; outcome `truncated` or `refusal` |

## 5. The API key and redaction (NFR4.1, NFR4.2)

- `client.ts` reads `process.env.ANTHROPIC_API_KEY` once; if it is empty the job fails with "missing API key" before any call. The key is never passed to another module.
- Errors from the SDK are mapped at the boundary to `{ status, errorType }`. The original error object, its message and its headers are dropped and never reach a log.
- One `redact(value)` function is applied to every object before it is written to `run-log.json`, `call-journal.jsonl` or `run-log.error.json`, and to every console line U1 prints. It replaces the exact key and any `sk-ant-` followed by key characters with `[redacted]`.
- U1 never prints request or reply bodies to the console.
- **Uncaught errors**: `run-log/process-guard.ts`, installed by every entry point before its first act, handles `uncaughtException` and `unhandledRejection`. It writes only `redact(error.name)` and a fixed message to stderr, records the error type in the run log, and exits non-zero. Any error thrown by U1's own code, SDK or not, is caught at the gateway boundary and reduced to `{ status, errorType }`. So no stack trace or message body from any source reaches the console or a file.

## 6. Permissions, dependencies and data (NFR4.3, NFR4.4, NFR5.1, NFR5.2)

- U1 writes only inside the run folder; it needs no repository write and no network host other than `api.anthropic.com`. The job permissions are set by U5's workflow (read-only except publish).
- `@anthropic-ai/sdk` is added with an exact version; dependency review and CodeQL run as for every dependency.
- Requests carry only: `model`, `max_tokens`, `system`, `messages`, `thinking`, `output_config.effort`. No `inference_geo` (the API default, `global`), no `metadata`, no `fallbacks`. A test snapshots the request keys per call kind.

## 7. Effort and thinking per kind (NFR7.3)

`limits.ts` holds, per kind, the model, `maxInputTokens`, `maxOutputTokens` and `effort`: specialist `medium`; writer and writer repair `high`; translation and translation repair `low`. Every request sends `thinking: {type: "adaptive"}`.

## 8. Checking files on read (NFR7.2)

`guards.ts` has one type guard per file shape: `isPriceTable`, `isRunLogRecord`, `isJournalLine`. Each checks every field the code reads, with its type and its allowed values. A file that fails stops the job before any call, with the file name and the first failing field in the run log (a separate `run-log.error.json` when the log itself is unreadable, BR3.1).

## 9. Tests and the rule-to-test table (NFR7.1, NFR8.1)

Code Generation's plan carries a table with one row per rule BR1.1 to BR3.6 and per requirement NFR1.1 to NFR8.1, naming the test file and test that covers it. Tests use a fake client (implementing only `countTokens` and `stream`), a fake clock and a temporary run folder. Each `outcome` value has a test that checks its one-line reason in the run log (NFR8.1).
