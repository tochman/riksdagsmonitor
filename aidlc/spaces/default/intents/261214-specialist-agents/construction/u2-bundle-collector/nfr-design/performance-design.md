# Performance Design: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/performance-requirements.md` (performance-requirements: NFR2.2 to NFR2.5), `nfr-requirements/scalability-requirements.md` (scalability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## 1. Phase budgets through one guarded `fetch` (NFR2.2, NFR2.3)

The existing MCP, IMF, SCB and Riksbank clients each create their own `AbortController` and call `globalThis.fetch`. None of them takes a signal from the caller (review-01 R-01). Collect therefore does not try to pass a signal through them. Instead, its entry point installs **one guarded fetch** for the whole process before any client is built (`installGuardedFetch`, security-design §3). Besides the host checks, that wrapper merges the **current phase signal** into every request with `AbortSignal.any([callerSignal, phaseSignal])`.

- `runPhase(name, budgetMs, body)` creates the phase's `AbortController`, makes its signal the current phase signal (held in an `AsyncLocalStorage`, so concurrent details calls all see it), and aborts it at the budget.
- When the phase signal fires, every in-flight request of that phase rejects with an `AbortError`. A client retry made after that starts with an aborted signal and rejects at once, so a client's own retry loop cannot outlive the phase.
- The phase returns what it has finished, and its name goes to `collect.phaseBudgetsHit`.
- After `write`, the entry point calls `process.exit(code)` explicitly, so no stray client timer keeps the job alive.

Because every request is cut at its phase budget, the worst case is the **sum of the phase budgets**. It does not depend on the clients' inner retry timing: exponential back-off (2 s, then 4 s), the session start's own 30-second limit, and so on (review-01 R-02).

| Phase | Budget | At the budget |
|---|---|---|
| wake | 280 s | stop `mcp-unavailable` |
| votes (1 search, with collect's one retry) | 240 s | votes source failed, no vote points |
| search (4 types, one after another, each with collect's one retry) | 4 × 240 s = 960 s | the job fails |
| details | 600 s | remaining documents left out |
| context (4 sources, 2 at a time) | 120 s | the sources not done are failed |
| election (val.se, formation, 50 details) | 480 s | the parts not done are failed or left out |
| write | 30 s | no budget cut; local file writes only |
| **Total** | **2,710 s ≈ 45 min** | under U1's 55-minute job deadline, with about 10 minutes to spare |

Collect reads U1's deadline from `RunLog.deadline` and never imports `claude/limits.ts`. Before each optional phase (`details`, `election`, `context`) it checks that deadline. If fewer than **5 minutes** remain, it skips the phase, records the skip in `phaseBudgetsHit`, and goes straight to `write`.

**Typical figures.** About 5 minutes, and under 15 minutes, are **targets to confirm on the first live run**. They come from `collect.seconds` in the run log, not from a measurement made today.

**Node https fallback.** The MCP transport falls back to Node's `https.request` only when `fetch` throws an error whose message contains `typeerror`, `not implemented`, `bad request` or `400`. The guarded fetch's own errors (`HostNotAllowed`, `ResponseTooLarge`, `AbortError`) never use those words, and a test pins this. A fallback after a genuine network error therefore stays possible. It goes to the same allow-listed address (security-design §3) and is bounded by the MCP client's own 30-second limit and U1's job deadline. It is not bounded by the phase budget, and that is accepted.

## 2. Details fetch (NFR2.4, NFR2.8)

- A 4-worker queue is written in-house: about 20 lines, with no new dependency.
- For each type, collect walks the metadata-ranked list and queues details calls until the fetched estimate reaches 27,000 or 50 calls have been queued, then waits for the queue.
- It then re-ranks with the full-text point and fills the set (BR2.2). Documents it did not fetch go to `leftOut`.

## 3. No Claude call (NFR2.5)

`scripts/newsroom/collect/` imports nothing from `scripts/newsroom/claude/`. This is enforced in the merged ESLint block described in security-design §6 and by an import-graph unit test.

## 4. Testing time (review-01 R-08)

The injected Clock drives collect's own waits: the wake-up's 20-second gaps, the 20-second retry wait and the phase timers. It cannot drive the clients' internal `setTimeout` waits. Unit tests therefore fake the **client boundary**. Collect takes its clients as an injected `CollectClients` interface (MCP search and details, votes, calendar, IMF, SCB, Riksbank, val.se fetch), so no test runs a real client. The guarded fetch is tested on its own, with a fake `fetch` and Vitest fake timers.
