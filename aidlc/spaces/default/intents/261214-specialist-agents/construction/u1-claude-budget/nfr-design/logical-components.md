# Logical Components: U1 `u1-claude-budget`

Upstream: `construction/u1-claude-budget/nfr-requirements/security-requirements.md`, `tech-stack-decisions.md`, and `construction/u1-claude-budget/functional-design/functional-spec.md`. The design behind each part is in `security-design.md`.

U1 runs inside each of the three newsroom jobs (collect, analyse, publish) as a library in one Node process. It has no infrastructure of its own.

## Modules

| Module (under `scripts/newsroom/`) | Holds | NFRs | Failure domain |
|---|---|---|---|
| `claude/client.ts` | The only SDK import; reads the API key; maps SDK errors to `{ status, errorType }` | NFR1.1, NFR4.1, NFR5.1 | One call |
| `claude/limits.ts` | Model, input cap, `max_tokens` and effort per call kind | NFR7.3, NFR1.3 | Build time (contract test) |
| `claude/prices.json` | List prices per model, date checked | NFR1.3 | Job start |
| `claude/gateway.ts` | `callClaude()`: count, deadline check, admission, stream with abort, retries, settlement | NFR2.1 to NFR2.3, NFR3.1, NFR8.1 | One call (never throws past its caller) |
| `budget/budget-guard.ts` | Admission lock, reservations, `articleFits()`, monthly-limit state | NFR1.2, NFR1.4 | The run |
| `run-log/journal.ts` | Write-ahead `call-journal.jsonl`, fold-in with torn-line handling and dedup | NFR1.2, NFR7.2 | The run |
| `run-log/run-log.ts` | `openRunLog()`, `closeRunLog()`, `setStopReason()`, `recordArticles()` | NFR8.1 | The run |
| `run-log/redact.ts` | `redact()` used by every writer and console line | NFR4.2 | — |
| `run-log/process-guard.ts` | Handlers for uncaught exceptions and rejections that print only redacted error names | NFR4.1, NFR4.2 | The job |
| `run-log/guards.ts` | Type guards for the price file, the run log and journal lines | NFR7.2 | Job start |
| `shared/clock.ts` | Injected clock for deadline, backoff and tests | NFR2.1 to NFR2.3 | — |

```mermaid
flowchart LR
  caller["U2 / U4 callers"] --> gateway["gateway.ts"]
  gateway --> budget["budget-guard.ts"]
  gateway --> client["client.ts"]
  client --> api[("Claude API")]
  budget --> journal["journal.ts"]
  gateway --> runlog["run-log.ts"]
  journal --> redact["redact.ts"]
  runlog --> redact
  runlog --> guards["guards.ts"]
  journal --> guards
  gateway --> limits["limits.ts + prices.json"]
  budget --> limits
```

<!-- Text fallback: callers in U2 and U4 use gateway.ts only. The gateway asks budget-guard.ts to admit and settle, calls the API through client.ts, and records to run-log.ts. The budget guard writes the journal through journal.ts. Both writers pass everything through redact.ts and read files through guards.ts. The gateway and budget guard read limits.ts and prices.json. -->

## Blast radius

| Failure | What it affects | Contained by |
|---|---|---|
| One call fails or times out | That call only; the caller gets a typed failure | Gateway result type; reservation booked in full on unknown usage |
| Budget, time or monthly limit reached | The rest of the run makes no call; finished articles stay | Stop reason in the run log; U4 publishes what it has |
| Job killed | That job; its reservations survive in the journal | Write-ahead journal, upload with `if: always()`, `rerun-refused` |
| Malformed file | The job stops before any call | Type guards |
| Journal write fails, or the budget guard throws | No further call in that job; the reservation already on disk is booked in full by the next job | Fail-closed `broken` state in BudgetGuard |
| Leaked secret | Prevented, not contained | Single key reader, error mapping, `redact()` everywhere |

## Shared resources

- **The run folder**: written by U1 (`run-log.json`, `call-journal.jsonl`, `run-log.error.json`) and by U2, U4 and U5 for their own files. U1 never touches another unit's files.
- **The $4 run budget and the Console's $100 monthly limit**: shared by every call of a run; owned by BudgetGuard.
- **The API rate limits** of the account: shared with nothing else in this project.
