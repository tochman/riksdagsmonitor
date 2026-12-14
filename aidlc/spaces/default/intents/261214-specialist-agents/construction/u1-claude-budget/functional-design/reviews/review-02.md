## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T18:21:25Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/rules.md > BR1.4 and functional-spec.md > W2 step 5 | A call that times out, loses its connection or is aborted mid-stream has no usage report, so BR1.4 releases the reservation and books $0. The API may still have generated and billed up to `max_tokens` tokens on such a call. The next retry is then admitted against a budget that no longer holds the cost already incurred, so the $4.00 ceiling (BR1.1, FR4.1) is not a real bound once timeouts and retries happen. The worst-case arithmetic itself is correct: $2.36 and $2.495 (shown as $2.50) recompute from the stated prices, and thinking is inside `max_tokens`. | Say what is booked when usage is unknown. Either keep the call's reservation as its booked cost when the outcome is timeout or connection error with no usage, or book the usage seen from stream events and charge the worst case for the rest. Add a failing test: a timed-out call followed by retries must not let the run's real worst-case spend pass $4.00. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/functional-spec.md > W4 and rules.md > BR3.1, BR3.2 | `run-log.json`, including every `CallRecord`, is written only once, in a job's final step. A runner loss, a job timeout or a cancelled job loses all the job's call records and the spend they hold. A GitHub "re-run failed jobs" of analyse reads collect's artifact, so `spentUsd` restarts at 0 and the run can spend another $4. "Every exit path" is claimed for normal and thrown exits only. Also, a version mismatch (BR3.1) fails the job, yet BR3.2 still requires a log write, and what happens to the unreadable log is not defined. | Persist the log (or at least an append-only call journal) after every settled call, and define how a re-run of analyse recovers prior spend, or state that a re-run is a new run with a new budget and record that choice. Define the log write on a version-mismatch failure, for example writing a separate failure entry without touching the unreadable log. Add tests for a partial write and for a re-run. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/functional-spec.md > W2 step 1 and Q2 answer A | Every admission depends on a token-counting request, but the design has no failure path for it. A 429, a 5xx, a timeout or a count error has no outcome, is not covered by the retry rules (BR2.3 and BR2.4 speak of calls, not counts) and has no `CallRecord` outcome value. A developer must guess whether to retry, whether to fall back to the character estimate, or whether to fail the call. Counting is also an extra request per call, including each retry, that sits outside the retry budget and the 60-minute job limit (NFR2). | Define count failures: whether they are retried (with how many tries and which backoff), which outcome and `errorType` they record, and whether the call fails closed (refused) or falls back to the over-cautious character estimate. Add the matching test cases. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/rules.md > BR1.7, BR2.4 | BR1.7 includes "a refusal the API names as the usage limit", which has no checkable definition. The 402 `billing_error` is not in BR2.3's retryable list or BR2.4's non-retryable list (400, 401, 403, 404, 413), so its classification is implicit. Other stop reasons such as `pause_turn` are also unclassified. | Name the exact status and error type that map to monthly-limit, add 402 to the non-retryable handling, and say that any unclassified stop reason or status fails the call. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/rules.md > BR2.1, BR2.3 and requirements NFR2 | Each attempt may take up to 10 minutes, with up to 3 attempts per call. One article makes four sequential Opus and translation calls after its parallel specialists, so the worst case is far above the 60-minute job timeout. Nothing says what happens when time runs out, and the cost ceiling alone does not limit duration. | Add a time-budget rule, for example no new admission when less than the call's timeout remains, with its own outcome and a run-log stop reason. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/functional-spec.md > Interface for other units, W3 and entities.md > RunLogRecord, traceability.json > FR10.1 | `articleFits` is a query that also writes the stop reason, and BR1.6 needs to know "no article has started", but no entity field holds that. FR10.1 also requires the specialists that answered, the gate results and the skipped types with reasons. U1 maps FR10.1 only to BR3.1 to BR3.3 and gives `articles` to U4 with no named field for skipped types. | Make `articleFits` side-effect free, with the caller setting the stop reason, or add an `articlesStarted` count. State in the traceability which unit owns each FR10.1 content item. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/functional-spec.md > Worked worst case of one article; Tests to write first | The election article sums to $2.495 (0.81 + 0.520 + 0.620 + 0.245 + 0.300). The spec and the test list state $2.50, so an exact-value test would fail or a rounding rule would be guessed. | State that the figure is rounded, or have the test assert $2.495 (or compare within a tolerance). | New |
| R-08 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/functional-design/entities.md > CallJournal (foldedUpTo); rules.md > BR3.2 | A CallRecord is journaled only when it settles. A call that is admitted and then killed by a cancellation leaves no record, so its possible spend is missing from the log. `foldedUpTo` has no stated storage place, since the journal is a plain JSONL file. | Say in the design that callId deduplication is the folding guarantee, or say where `foldedUpTo` is stored. Optionally journal an "admitted" line at admission. | New |

> R-01 Reviewer note: BR1.4 books the whole reservation when usage is unknown (timeout, lost connection, aborted stream). Each retry is admitted on its own (BR2.3), so spent plus reserved cannot pass $4.00. The W2 step 6 text and the TDD list cover it.

> R-02 Reviewer note: CallJournal and BR3.2 append each call as it settles, and the workflow uploads with `if: always()`. W1 step 4 folds an unfolded journal in at job start. BR3.1 writes `run-log.error.json` on a version mismatch. BR3.6 refuses AI calls on a re-run of analyse, so spend restarting at 0 can no longer lead to a new call.

> R-03 Reviewer note: BR2.9 retries a failed count at most twice and then fails closed with outcome count-failed. The outcome is in the CallRecord enum and in W2 step 1.

> R-04 Reviewer note: BR1.7 now keys on status 402 with type billing_error. BR2.4 lists 402 and treats unclassified statuses and stop reasons such as pause_turn as failures.

> R-05 Reviewer note: BR2.10 sets a 55-minute deadline and refuses admission when less than 10 minutes remain. It sets stopReason time-limit, and the new value is in the enum and the state machine.

> R-06 Reviewer note: W3 and BR1.5 make articleFits side-effect free, and U4 sets budget-too-small. functional-spec.md names the unit that owns each FR10.1 item.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual cross-check of the worst-case arithmetic | $2.36 matches. $2.50 is a rounded $2.495. | See the first new finding. |
| Cross-references (BR, FR and entity IDs in the spec, rules and entities) | All resolve. | No broken reference. |

### Summary

All six prior findings are resolved. The remaining findings are two Minor items that do not block implementation.
