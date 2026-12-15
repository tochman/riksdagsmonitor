## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T18:27:01Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR1.2 (with functional-design/rules.md BR3.2) | NFR1.2 promises that possible spend never passes $4.00 "including ... a killed job". BR3.2 journals a call only when it settles, is released or is refused. A call in flight when the job is cancelled or times out has no journal line, so the next job rebuilds spentUsd without it (up to $0.62 for a writer repair). The spec's killed-job test only covers calls that already settled. A SIGKILL or cancel during an append can also leave a torn last line in `call-journal.jsonl`. NFR7.2 says a file that fails its guard stops the job, so the next job would fail instead of folding the journal in. | Add a requirement for a write-ahead journal line at admission. A line with no matching settlement must count as fully spent when the next job rebuilds the budget. Add a requirement that a torn trailing journal line is tolerated, not fatal. Add a test for each. Alternatively, narrow NFR1.2 to say that the in-flight call of a killed job is outside the $4.00 guarantee and covered only by the Console's monthly limit. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR3.1 and tech-stack-decisions.md > Claude client | The 10-minute "timeout" is set as an SDK request timeout. In the Stainless-style SDKs (the Anthropic TypeScript SDK is one) that timeout, as I recall it, is cleared once response headers arrive. I could not confirm this here because the SDK is not installed. If so, a stream that stalls after it starts is not bounded. BR1.4 (whole reservation booked on timeout), NFR2.1 (55-minute deadline margin) and NFR2 (60-minute run) all assume a call ends within 10 minutes. A stalled stream could hold the job until the 60-minute job timeout kills it. That is exactly the killed-job gap in the finding above. | Require a hard per-call wall-clock limit of 10 minutes covering the whole stream, for example an AbortSignal deadline passed to the stream, and not only the SDK `timeout` option. Add a test with a fake stream that stalls after its first event and must abort at 10 minutes. State this in NFR3.1 and in the tech-stack row. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR2.1, NFR3.1 (with functional-design/functional-spec.md W2 step 1 and rules.md BR2.9) | NFR2.1 only checks the deadline at admission, which is W2 step 2. The token count in W2 step 1 runs first. BR2.9 allows up to three count attempts with backoff, and no NFR sets a timeout for the count request. NFR3.1 only covers streamed calls. At the SDK default of about 10 minutes, a stuck count endpoint could use up to about 30 minutes before the deadline check runs. The run's 60-minute limit (NFR2) is then not guaranteed. | Add a requirement that count requests have their own short timeout, for example 30 seconds, and that the deadline check (BR2.10) also runs before each count attempt. The requirement must also state a total time bound for the count retries. Add a fake-clock test for it. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR1.2 | The hard "never passes $4.00" guarantee rests on the reserved input being `countTokens` output, which the API describes as an estimate. The actual billed input can differ slightly, so actual cost could exceed its reservation. | Add a small input safety margin (for example a percentage) to the reservation. Alternatively, state that $4.00 is a list-price estimate with this tolerance, and cap the effect by the Console limit. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/tech-stack-decisions.md > Thinking and effort (with functional-design/entities.md > CallKindLimits) | Effort per kind (Q2) appears only in the tech-stack table. `CallKindLimits` in entities.md has no effort field, and no NFR requires or tests it. The table says "adaptive thinking" for Opus but does not say whether thinking is enabled for the Sonnet kinds. NFR5.1's field allow-list names "effort" and "thinking" without the actual API parameter names. | Add a requirement stating effort and thinking per kind, with the parameter names. Add a test that each kind sends them. Add effort to `CallKindLimits`, or state that it lives in the gateway. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR4.1 and NFR7.1 | NFR4.1 says the key is never part of a log line. Its only verification is a test of the run-log entry. Console output and thrown errors are not tested. NFR7.1 claims every rule BR1.1 to BR3.6 has a test. The spec's test list does not name BR1.5 edge cases, BR1.6, BR2.1, BR2.2, BR2.5 or BR3.5. | Extend the NFR4.1 test to cover console output and a thrown error's message. Either list the missing rule tests in NFR7.1 or word it as "each rule is covered by at least one test". | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u1-claude-budget/nfr-requirements/security-requirements.md > NFR1.2 and tech-stack-decisions.md > Run log storage | The kill-recovery guarantee assumes the journal reaches the next job. The journal travels as a workflow artifact uploaded with `if: always()`. A runner crash, or a hard cancel that skips the upload step, loses the journal and with it the reservation. The text does not say what happens then, and it does not say whether a retry of an in-flight call gets a new callId, so dedup by callId could hide a real second spend. | Add one line: a missing or unreadable journal in a later job stops the job, or books the worst case. State that each retry is a separate call with its own callId and its own reservation. | New |

> R-01 Reviewer note: NFR1.2 now requires a write-ahead journal: a `reserved` line at admission, a `settled` line at the end, unmatched reservations booked in full, dedup by callId. NFR7.2 tolerates only a torn last line. tech-stack-decisions.md "Run log storage" matches.

> R-02 Reviewer note: NFR2.2 sets a hard 10-minute AbortController limit on the whole stream, books the full reservation as `timeout`, and has a never-ending-stream test.

> R-03 Reviewer note: NFR2.3 sets a 30-second limit per count and runs the deadline check before each count attempt. Three attempts take about 2 minutes at most.

> R-04 Reviewer note: NFR1.4 adds a 1.05 margin, rounded up, with a test. Whether 5% is enough is a tuning question, not a design gap.

> R-05 Reviewer note: NFR7.3 fixes effort and adaptive thinking per kind and tests them. This matches Q2 and the tech-stack "Thinking and effort" row.

> R-06 Reviewer note: NFR4.1 and NFR4.2 now cover the journal, the error file and console output. NFR7.1 requires a rule-to-test table in the code plan.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| None listed for this stage | Not run | Review is by reading the artifacts against upstream. |

### Summary

All six prior findings are resolved by the revision. The only new point is a Minor gap about journal loss when the upload step cannot run, and about callId semantics for retries. Neither blocks the design.
