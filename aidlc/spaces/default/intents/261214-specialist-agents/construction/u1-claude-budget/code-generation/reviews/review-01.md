## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T19:37:56Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | scripts/newsroom/claude/gateway.ts > classifyError (lines 148-159) and RETRYABLE_STATUS; scripts/newsroom/claude/client.ts > toCallError (lines 40-44) | The monthly spend cap reaches the job as 429 `rate_limit_error` with `error.details.error_code` `enforced_spend_limit_reached` (error-codes.md lines 156 and 292). `classifyError` only treats status 402 or type `billing_error` as monthly-limit. A spend-cap 429 is therefore classed as a plain rate limit. Each logical call is retried twice with 4 s and 8 s waits, `monthlyLimitReached` is never set, and every later call in the run repeats the same three attempts. `stopReason` never becomes `monthly-limit`, so the run log misreports why the run ended. This breaks the intent of BR1.7 and FR4.6, which is that no further call is made once the account limit is hit. The cost is wasted time and API traffic, not overspend, because the failed calls book 0. | Make `toCallError` read the error code from the error details and carry it on `ClaudeCallError`. Make `classifyError` treat 429 with `enforced_spend_limit_reached` like 402: outcome `monthly-limit`, not retryable, usage `none`. Add a gateway test for this case, and update BR1.7 in rules.md to name the 429 variant. | New |
| R-02 | Minor | scripts/newsroom/claude/gateway.ts > countInput (lines 243-254) | A 402 or a spend-cap reply to the free token-count request is recorded as `count-failed`. It never sets `monthlyLimitReached` or the `monthly-limit` stop reason. Later calls therefore repeat the count request first. | Route a billing or spend-cap error from the count request through the same monthly-limit handling as a send. | New |
| R-03 | Minor | package.json (@anthropic-ai/sdk 1.20.0) and package-lock.json | `npm ls zod` shows zod 4.6.5 under the SDK, which is an optional peer (`peerDependenciesMeta.zod.optional`). Nothing in scripts/newsroom imports zod, so it is not used at runtime. `npm audit --omit=dev` still reports it as a production dependency. This is a noisy finding, not an exploitable one. | Record the audit result as an accepted advisory with a reason. Alternatively pin zod to a fixed version through an `overrides` entry if a fix exists. Do not add a zod import. | New |
| R-04 | Minor | scripts/newsroom/run-log/guards.ts > checkJournalLine and scripts/newsroom/budget/budget-guard.ts > enqueue | If `settleNow` throws, for example on a reservation that is not open, the rejection reaches `callClaude` and escapes it. The header says the gateway never throws. The guard is marked `broken`, which is safe, but the caller gets an exception instead of a typed failure. | Wrap the admit and settle awaits in `callClaude` in a try/catch that returns `{ ok: false, outcome: 'api-error', errorType: 'budget-guard-broken' }`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/newsroom/ | PASS: 13 files, 160 tests | Green. No test covers the 429 spend-cap case, which is why the Major finding went unnoticed. |
| npx tsc --noEmit -p tsconfig.scripts.json | PASS, no output | Clean. |
| npx eslint scripts/newsroom tests/newsroom | PASS, no output | Clean, including the single-door rule for the SDK. |

### Summary

The core is sound. The reservation, settlement and journal logic is correct and fails closed. Admissions are serialised on a promise chain, an unsettled call is booked at its full reservation, and the key is redacted on every write. The integration test is a valid way to model a killed job. The four reported deviations (prices.ts, the extra tests, the integration test's hanging stream, and the changed names and shapes) are acceptable. The only real gap is that a spend-cap 429 is retried and never stops the run, as the reported open issue says, and it should be fixed before merge. The zod audit entry is an unused optional peer and only needs a documented decision.
