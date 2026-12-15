# Functional Specification: U1 `u1-claude-budget`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR4.1, FR4.2, FR4.4, FR4.5, FR4.6, FR10.1, FR10.2), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Entities are defined in `entities.md` and rules in `rules.md`; both are the source of truth for their content. This file is the source of truth for the workflows and the state machine. No `stories.md` exists, so the unit is traced by functional requirements.

## Workflows

### W1. Start a job

1. Read the price file and `CallKindLimits`; fail the job if a model lacks a price (BR2.8).
2. Fail the job if `ANTHROPIC_API_KEY` is unset (BR2.7).
3. Collect only: create a new `RunLogRecord` (schemaVersion 1, stopReason none). Analyse and publish: read `run-log.json` from the workflow artifact; on a version mismatch write `run-log.error.json` and fail, leaving the unreadable log as it is (BR3.1).
4. Fold any `call-journal.jsonl` lines not yet in the log into it (BR3.2).
5. Rebuild the `RunBudget` from the call records in the log: spentUsd is their sum, reservedUsd is 0, monthlyLimitReached is set if any record has outcome monthly-limit. Set the job deadline to start plus 55 minutes (BR2.10).
6. Analyse only: if the run attempt is above 1, set stopReason rerun-refused (BR3.6). If stopReason is not none, make no call and end the job (BR3.3).

### W2. Make one Claude call

Input: the call kind, the agent label, the article id (if any), the request content with its cacheable parts marked.

1. Count the input tokens with the token-counting endpoint (Q2). A failed count is retried at most twice; after that the call is not sent and is recorded as count-failed (BR2.9). If the count is over the kind's `maxInputTokens`, record outcome input-too-large and return a failure (BR2.2).
2. If the job could not finish this call before its deadline, refuse with out-of-time and set stopReason time-limit (BR2.10).
3. Ask BudgetGuard to admit: compute the reservation and admit or refuse in one step (BR1.1, BR1.2). If monthlyLimitReached, refuse with outcome monthly-limit (BR1.7). A refusal is recorded and returned as a failure; nothing is sent.
4. Send the request as a stream with the kind's model and `max_tokens`, a 10-minute timeout and the SDK's own retries turned off (BR2.1, BR2.5).
5. On a reply: settle the reservation and book the actual cost (BR1.3). If stop_reason is max_tokens or refusal, record truncated or refusal and return a failure (BR2.6); any other stop reason than end_turn is a failure too (BR2.4). Otherwise record ok and return the reply.
6. On an error: book as BR1.4 says: nothing for an error status before generation, the reported usage when there is one, and the whole reservation when usage is unknown (timeout, lost connection, aborted stream). A 402 billing_error sets monthlyLimitReached and stopReason monthly-limit (BR1.7). If retryable and fewer than 3 attempts, wait and go back to step 2 as the next attempt (BR2.3). Otherwise return a failure with the error type (BR2.4).

Every attempt, and every refusal, appends one `CallRecord` to `call-journal.jsonl` the moment it settles, before the next admission (BR3.2). The gateway never throws past its caller: every outcome is a typed result.

### W3. Check whether an article fits

Input: the number of specialists (5, or 6 in election mode).

1. Compute the article's worst case from `CallKindLimits` and the prices (BR1.5).
2. Return fits when spent + reserved + worst case is at most $4.00. The check changes nothing.
3. The caller decides what follows: when no article has started yet, U4 sets stopReason budget-too-small through `setStopReason` (BR1.6).

### W4. End a job

1. Fold the journal into the log, then add the job's `JobEntry` (name, start, end, exit, error type if any).
2. Replace any secret-like value with "[redacted]" (BR3.4).
3. Write `run-log.json` to the run folder. This runs on normal and thrown exits. For a cancelled or timed-out job, which never reaches this step, the journal already holds every call, and the workflow uploads the run folder with `if: always()`; the next job folds it in (BR3.2).

## Worked worst case of one article (Q1)

Prices per million tokens; every input token at the cache-write price, every output at full `max_tokens`.

| Call | Model | Input cap | Input cost | `max_tokens` | Output cost | Worst case |
|---|---|---|---|---|---|---|
| Specialist (each) | Sonnet 5.5 | 30,000 | 30,000 × $2.50 = $0.075 | 6,000 | 6,000 × $10 = $0.060 | $0.135 |
| 5 specialists | | | | | | $0.675 |
| Writer | Opus 5.5 | 40,000 | 40,000 × $5 = $0.200 | 16,000 | 16,000 × $20 = $0.320 | $0.520 |
| Writer repair | Opus 5.5 | 60,000 | 60,000 × $5 = $0.300 | 16,000 | $0.320 | $0.620 |
| Translation | Sonnet 5.5 | 18,000 | 18,000 × $2.50 = $0.045 | 20,000 | 20,000 × $10 = $0.200 | $0.245 |
| Translation repair | Sonnet 5.5 | 40,000 | 40,000 × $2.50 = $0.100 | 20,000 | $0.200 | $0.300 |
| **Article (5 specialists)** | | | | | | **$2.36** |
| **Election article (6 specialists)** | | | | | | **$2.50** |

So the first article always fits in $4.00, and the stop reason budget-too-small can only arise if the price file or the limits change. A second article starts only when the first cost $1.64 or less. Retries are not in the article worst case: each retry is admitted on its own (BR2.3), so a retry the budget cannot hold fails that call instead of crossing the ceiling. A call that times out keeps its whole reservation as spent (BR1.4), so the ceiling holds even when the API billed a call whose usage never reached us.

## State machine: Reservation

```mermaid
stateDiagram-v2
  [*] --> open: admitted (BR1.2)
  open --> settled: reply received, actual cost booked (BR1.3)
  open --> released: call failed; reported usage, or the whole reservation when usage is unknown, booked (BR1.4)
  settled --> [*]
  released --> [*]
```

<!-- Text fallback: a Reservation is created open when a call is admitted, becomes settled when a reply arrives and its actual cost is booked, or released when the call fails. -->

## State machine: RunLogRecord stop reason

```mermaid
stateDiagram-v2
  [*] --> none
  none --> mcp_unavailable: collect could not wake the MCP server
  none --> no_new_documents: collect found nothing new
  none --> budget_too_small: first article does not fit (BR1.6)
  none --> monthly_limit: API spend limit reached (BR1.7)
  none --> time_limit: job deadline too close for another call (BR2.10)
  none --> rerun_refused: analyse started as a re-run (BR3.6)
```

<!-- Text fallback: the stop reason starts as none and can change once, to mcp-unavailable or no-new-documents (set by collect), or budget-too-small, monthly-limit, time-limit or rerun-refused (set during analyse). Once set it never changes back. -->

## Entity-relationship view (derived from entities.md)

```mermaid
erDiagram
  PriceTable ||--|{ ModelPrice : "has one per model"
  RunBudget ||--o{ Reservation : "holds open"
  RunBudget ||--o{ CallRecord : "sums"
  Reservation ||--|| CallRecord : "is for"
  RunLogRecord ||--o{ CallRecord : "lists"
  CallKindLimits }o--|| ModelPrice : "priced by"
```

<!-- Text fallback: the PriceTable has one ModelPrice per model. A RunBudget holds open Reservations and sums its CallRecords. Each Reservation is for one CallRecord. The RunLogRecord lists every CallRecord. Each CallKindLimits row is priced by one ModelPrice. -->

## Rules summary (derived from rules.md)

- **Budget (BR1.1 to BR1.7)**: $4.00 per run; reserve the worst case before each call in one step; book actual cost on reply and the whole reservation when usage is unknown; an article starts only if its whole worst case fits; budget-too-small and monthly-limit (402) stops.
- **Claude calls (BR2.1 to BR2.10)**: fixed model and limits per kind; no input cutting; two budgeted retries; unclassified errors fail; no fallback model; API key from the environment only; every model priced; a failed count fails the call closed; no call that could not finish before the job deadline.
- **Run log (BR3.1 to BR3.6)**: one version-checked log across the jobs; every call journaled at once and uploaded even on cancel; a stop reason that blocks later AI calls; no secrets; costs labelled as estimates; no AI call on a re-run.

## Interface for other units

- `callClaude(kind, agent, articleId, request)` returns `{ ok: true, reply }` or `{ ok: false, outcome, errorType }`.
- `articleFits(specialistCount)` returns a boolean and changes nothing.
- `openRunLog(job)` / `closeRunLog()` and `setStopReason(reason)`; the `articles` part is written by U4 through `recordArticles(outcomes)`.

FR10.1 asks the run log for the window, the counts per type, each agent's tokens and cost, which specialists answered, the gate results and the types skipped with reasons. U1 owns the log file, the call records and the stop reason; U2 writes the window and counts; U4 writes, in `articles`, which specialists answered, the gate results and each skipped or dropped article with its reason.

## Tests to write first (TDD)

Each workflow and rule gets a failing Vitest test before the code, under `tests/newsroom/`, with a fake Claude client:

- Admission refuses the call that would pass $4.00, and three parallel calls never together pass it (BR1.1, BR1.2).
- The actual cost replaces the reservation; a failed call releases it (BR1.3, BR1.4).
- The worst case is $2.36 and $2.50 with the shipped price file (BR1.5).
- A 429 is retried twice with each retry booked; a 400 is not retried (BR2.3, BR2.4).
- A billing_error stops every later call (BR1.7).
- A max_tokens stop and a refusal are failures (BR2.6).
- A missing price or a missing key fails the job before any call (BR2.7, BR2.8).
- The run log is written after a thrown error, keeps earlier jobs' fields, rejects version 2 with a separate error file, and redacts an `sk-ant-` string (BR3.1 to BR3.4).
- A timed-out call books its whole reservation, and a timeout followed by two retries never lets the run's possible spend pass $4.00 (BR1.4).
- A journal left by a killed job is folded in once by the next job, with no record counted twice (BR3.2).
- A failed count is retried twice and then fails the call without sending it (BR2.9).
- No admission within 10 minutes of the deadline (BR2.10); no call on run attempt 2 (BR3.6); a 402 is not retried and a pause_turn stop is a failure (BR1.7, BR2.4).
