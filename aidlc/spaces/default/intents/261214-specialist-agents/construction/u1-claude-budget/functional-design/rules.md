# Business Rules: U1 `u1-claude-budget`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U1), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Answers Q1 to Q4 are from `functional-design-questions.md`.

```yaml
rules:
  # BR1 - budget
  - id: BR1.1
    statement: A run's Claude calls together cost at most $4.00, estimated at list price.
    category: constraint
    applies_to: RunBudget
    trigger: every admission
    logic: IF spentUsd + reservedUsd + a new reservation > ceilingUsd THEN the call is not admitted
    violation: the call is refused with outcome refused-by-budget and nothing is sent
    source: FR4.1

  - id: BR1.2
    statement: A call is admitted only after its worst case is reserved, in one step.
    category: calculation
    applies_to: Reservation
    trigger: before every call and every retry
    logic: >
      IF the counted input exceeds the kind's maxInputTokens THEN refuse with input-too-large.
      ELSE reservation = countedInput x cacheWritePerMTok + maxOutputTokens x outputPerMTok (both / 1,000,000);
      admit and add it to reservedUsd in the same step, IF spentUsd + reservedUsd + reservation <= ceilingUsd.
      Admissions are serialised, so calls started in parallel can never together pass the ceiling (Domain Design review R-01).
    violation: refused-by-budget; nothing is sent
    source: FR4.2

  - id: BR1.3
    statement: When a call returns, its reservation is released and its actual cost is booked.
    category: calculation
    applies_to: CallRecord
    trigger: reply received
    logic: >
      actual = inputTokens x inputPerMTok + outputTokens x outputPerMTok + cacheWriteTokens x cacheWritePerMTok
      + cacheReadTokens x cacheReadPerMTok (all / 1,000,000); remove the reservation from reservedUsd; add actual to spentUsd
    violation: not applicable
    source: FR4.5

  - id: BR1.4
    statement: A call that fails books its reported usage; a call whose usage is unknown books its whole reservation.
    category: calculation
    applies_to: Reservation
    trigger: error, timeout, lost connection or aborted stream
    logic: >
      IF the API answered with an error before generating (an HTTP error status with no stream started) THEN book 0.
      ELSE IF the failure carries final usage THEN book it as in BR1.3.
      ELSE (timeout, lost connection or aborted stream after the request was accepted) book the whole reservation as the
      call's cost, because the API may have billed up to max_tokens. The reservation is released and its amount moved to spentUsd.
    violation: not applicable
    source: FR4.5

  - id: BR1.5
    statement: An article starts only if its whole worst case still fits.
    category: calculation
    applies_to: RunBudget
    trigger: before an article starts (asked by U4; the check has no side effects)
    logic: >
      articleWorstCase = number of specialists x specialist worst case + writer + writer-repair + translation + translation-repair,
      each at its maxInputTokens and maxOutputTokens. IF spentUsd + reservedUsd + articleWorstCase <= ceilingUsd THEN fits.
      With the limits of Q1: $2.36 for 5 specialists, $2.50 for 6.
    violation: the article does not start (U4 skips it for cost)
    source: FR4.2

  - id: BR1.6
    statement: When not even the first article fits, the run stops with stop reason budget-too-small.
    category: policy
    applies_to: RunLogRecord
    trigger: the first article's fits check fails
    logic: >
      IF no article has started AND the first does not fit THEN the caller (U4's RunCoordinator) sets stopReason = budget-too-small
      through setStopReason (Domain Design review R-02). U1 supplies the value and the check; whether an article has started is
      known to U4, which holds the article order.
    violation: not applicable
    source: FR4.2

  - id: BR1.7
    statement: When the API reports the account's spend limit is reached, no further call is made in the run.
    category: policy
    applies_to: RunBudget
    trigger: an API error with status 402 and type billing_error
    logic: set monthlyLimitReached; no retry; every later admission is refused with outcome monthly-limit; stopReason = monthly-limit
    violation: not applicable
    source: FR4.6

  # BR2 - Claude calls
  - id: BR2.1
    statement: Every call uses its kind's model and max_tokens, is streamed, and has a 10-minute timeout.
    category: constraint
    applies_to: CallKindLimits
    trigger: every call
    logic: model and max_tokens come only from CallKindLimits; a model outside it is refused before sending
    violation: refused, outcome api-error, with the reason in the run log
    source: FR4.2

  - id: BR2.2
    statement: Input is never cut to fit; an input over its cap fails that call.
    category: validation
    applies_to: CallKindLimits
    trigger: before admission
    logic: IF counted input > maxInputTokens THEN outcome input-too-large, no call
    violation: the caller treats it as a failed call (a specialist gap, or a failed article)
    source: FR4.2

  - id: BR2.3
    statement: Retryable failures are retried at most twice, each retry admitted and booked like a call.
    category: policy
    applies_to: CallRecord
    trigger: rate limit (429), overloaded (529), server error (5xx), timeout or connection error
    logic: >
      wait 2 s x 2^attempt plus up to 1 s of random jitter, capped at 30 s; admit again (BR1.2); attempt 2 and 3 only.
      The SDK's own retries are turned off so every retry passes through the budget.
    violation: after the third attempt the call fails with its last outcome
    source: FR4.2

  - id: BR2.4
    statement: Non-retryable errors, and anything not classified, fail at once.
    category: policy
    applies_to: CallRecord
    trigger: 400, 401, 402, 403, 404 or 413 replies, or any status or stop reason not named in BR2.3, BR2.6 or end_turn
    logic: no retry; outcome api-error with the error type (402 also follows BR1.7); an unexpected stop reason such as pause_turn is a failed call
    violation: not applicable
    source: FR4.2

  - id: BR2.5
    statement: Shared prompt parts are marked for prompt caching; the Batches API is not used.
    category: policy
    applies_to: ClaudeGateway
    trigger: building a request
    logic: the caller marks shared parts (role guide, shared bundle part) as cacheable; the gateway sends direct Messages requests only
    violation: not applicable
    source: FR4.4

  - id: BR2.6
    statement: A reply cut off at max_tokens, or a model refusal, is a failed call; no fallback model is used.
    category: policy
    applies_to: CallRecord
    trigger: stop_reason max_tokens or refusal
    logic: outcome truncated or refusal; the reply text is not used. No server-side fallback, so every call stays on a priced model.
    violation: the caller treats it as a failed call
    source: FR4.2

  - id: BR2.7
    statement: The API key comes only from the environment and never appears in output.
    category: authorization
    applies_to: ClaudeGateway
    trigger: start of a job
    logic: >
      IF ANTHROPIC_API_KEY is unset THEN the job fails before any call. Errors are recorded by type and status only,
      never by message body or request headers.
    violation: the job fails with "missing API key"
    source: FR10.2

  - id: BR2.8
    statement: Every model in CallKindLimits must have a price before a job starts.
    category: validation
    applies_to: PriceTable
    trigger: start of a job
    logic: IF the price file lacks a model or a price field THEN the job fails before any call
    violation: the job fails with the missing model named
    source: FR4.5

  - id: BR2.9
    statement: A failed token count fails the call closed; there is no estimate fallback.
    category: policy
    applies_to: CallRecord
    trigger: the token-counting request returns an error or times out
    logic: >
      Retryable count failures (429, 529, 5xx, timeout, connection) are retried at most twice with the BR2.3 backoff.
      Counting is free, so count requests reserve and book nothing. After the last try, or on any other error, the call is
      not sent and is recorded with outcome count-failed and the error type.
    violation: the caller treats it as a failed call
    source: FR4.2

  - id: BR2.10
    statement: No call is admitted when the job could not finish it before its deadline.
    category: constraint
    applies_to: RunBudget
    trigger: before every admission
    logic: >
      The job deadline is its start plus 55 minutes (the job timeout is 60, NFR2). IF the deadline minus now is less than
      the call timeout (10 minutes) THEN refuse with outcome out-of-time and set stopReason = time-limit. Articles already
      finished are kept.
    violation: not applicable
    source: FR4.2

  # BR3 - run log
  - id: BR3.1
    statement: One run-log.json travels through the three jobs; each job reads it, checks its version, adds its part and writes it back.
    category: policy
    applies_to: RunLogRecord
    trigger: start and end of each job
    logic: >
      collect creates it; analyse and publish read it from the workflow artifact. IF schemaVersion is not 1 THEN the job fails
      without touching the unreadable log and writes `run-log.error.json` beside it with the job, the time and "version mismatch".
      Each job appends its JobEntry and its own fields and never removes another job's fields.
    violation: the job fails with "run log version mismatch"
    source: FR10.1

  - id: BR3.2
    statement: Every settled call is saved at once, so a lost or cancelled job keeps its spend on record.
    category: policy
    applies_to: CallRecord
    trigger: every settled, released or refused call; and job end, whatever the reason
    logic: >
      Each CallRecord is appended as one line to `call-journal.jsonl` in the run folder as soon as it settles, before the
      next admission. At job end, normal or thrown, the journal is folded into `run-log.json`. The workflow uploads the run
      folder with `if: always()`, so a timed-out or cancelled job still leaves its journal. When a job starts and finds a
      journal not yet folded in, it folds it in before rebuilding the budget.
    violation: not applicable
    source: FR10.1

  - id: BR3.6
    statement: A re-run of a failed analyse job makes no AI call; a new run is started instead.
    category: policy
    applies_to: RunLogRecord
    trigger: analyse starts with a run attempt number above 1 (GITHUB_RUN_ATTEMPT)
    logic: >
      A re-run reads collect's artifact, which does not hold the spend of the failed attempt, so its budget cannot be
      trusted. It sets stopReason = rerun-refused and makes no call. The maintainer starts a new run by hand, which is a new
      run with its own $4, and the Console's monthly limit still caps the total.
    violation: not applicable
    source: FR4.1

  - id: BR3.3
    statement: A stop reason other than none means no later job makes an AI call.
    category: policy
    applies_to: RunLogRecord
    trigger: collect ends, or the budget stops the run
    logic: >
      stopReason values: none, mcp-unavailable, no-new-documents, budget-too-small, monthly-limit, time-limit, rerun-refused.
      The workflow skips analyse when collect wrote mcp-unavailable or no-new-documents (Units Generation review R-02);
      analyse refuses to start a call when it reads a stop reason set before it began.
    violation: not applicable
    source: FR10.1

  - id: BR3.4
    statement: The run log never contains a secret.
    category: constraint
    applies_to: RunLogRecord
    trigger: every write
    logic: IF any value contains the API key or a string starting with "sk-ant-" THEN it is replaced with "[redacted]" before writing
    violation: not applicable
    source: FR10.2

  - id: BR3.5
    statement: Costs in the run log are per call and per agent, and labelled as list-price estimates.
    category: calculation
    applies_to: CallRecord
    trigger: every write
    logic: each CallRecord carries its tokens and estimatedCostUsd; totals per agent and per run are derived, not stored twice
    violation: not applicable
    source: FR4.5
```

## Rules Summary

| ID | Rule | Source |
|---|---|---|
| BR1.1 | At most $4.00 per run | FR4.1 |
| BR1.2 | Reserve the worst case before each call, in one step | FR4.2 |
| BR1.3 | On reply: release reservation, book actual cost | FR4.5 |
| BR1.4 | On failure: book reported usage; unknown usage books the whole reservation | FR4.5 |
| BR1.5 | An article starts only if its whole worst case fits ($2.36, or $2.50 with 6 specialists) | FR4.2 |
| BR1.6 | First article doesn't fit: stop with budget-too-small | FR4.2 |
| BR1.7 | 402 billing_error: no further call, stop with monthly-limit | FR4.6 |
| BR2.1 | Fixed model, max_tokens, streaming, 10-minute timeout per kind | FR4.2 |
| BR2.2 | Input over its cap fails the call, never cut | FR4.2 |
| BR2.3 | At most 2 retries with backoff and jitter, each one budgeted | FR4.2 |
| BR2.4 | Non-retryable or unclassified errors and stop reasons fail at once | FR4.2 |
| BR2.5 | Prompt caching on shared parts, no Batches | FR4.4 |
| BR2.6 | Truncated or refused reply is a failed call; no fallback model | FR4.2 |
| BR2.7 | API key from the environment only, never in output | FR10.2 |
| BR2.8 | Every model used must have a price | FR4.5 |
| BR2.9 | A failed token count fails the call closed, after two retries | FR4.2 |
| BR2.10 | No admission when the call could not finish before the 55-minute job deadline | FR4.2 |
| BR3.1 | One run log across the jobs, version-checked; a mismatch writes a separate error file | FR10.1 |
| BR3.2 | Each call saved at once to a journal, uploaded even on cancel or timeout | FR10.1 |
| BR3.3 | A stop reason blocks later AI calls | FR10.1 |
| BR3.4 | No secret in the run log | FR10.2 |
| BR3.5 | Costs per call and agent, labelled estimates | FR4.5 |
| BR3.6 | A re-run of analyse makes no AI call; start a new run instead | FR4.1 |
