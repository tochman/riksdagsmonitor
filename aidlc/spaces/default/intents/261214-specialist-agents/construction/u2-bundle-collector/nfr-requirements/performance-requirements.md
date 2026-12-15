# Performance Requirements: U2 `u2-bundle-collector`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules), `inception/requirements-analysis/requirements.md` (requirements: NFR2) and `codekb/riksdagsmonitor/technology-stack.md` (technology-stack). Each newsroom job runs on its own runner with U1's 55-minute job deadline (U1 NFR2.1). That deadline is collect's hard limit, so collect's time does not eat into analyse's.

- **NFR2.2** The collect job takes **about 5 minutes** on a typical weekday and stays under **15 minutes** whenever the MCP server answers within its per-call limits. The worst case is bounded at **35 minutes**, under U1's 55-minute deadline, by the phase budgets in NFR2.3. Measured: `collect.seconds` in the run log, and a unit test on a fake clock that drives every phase to its budget and checks the total.
- **NFR2.3** Each phase has a time budget. When a phase reaches its budget, it stops and the run goes on with what it has.

  | Phase | Typical | Worst case (budget) | At the budget |
  |---|---|---|---|
  | Wake-up: 6 tries × 30 s + 5 waits × 20 s (BR3.1) | 10 s | 280 s | stop `mcp-unavailable` |
  | Votes on the window's committee reports: 1 search | 5 s | 3 min (client tries, + 1 collect retry) | votes source failed, no vote points (NFR3.4) |
  | Four type searches (BR2.1, BR3.3) | 20 s | 12 min (each 3 min as above) | the job fails (a thrown search) |
  | Document details: at most 200 calls, 4 at a time (NFR2.4) | 2 min | **10 min** | remaining documents not fetched; left out with metadata |
  | Context: 4 more sources (calendar, IMF, SCB, Riksbank), 60 s each, 2 at a time | 1 min | 2 min | that source failed |
  | Election only: val.se files, formation and details (50 calls) | 2 min | 8 min | that source failed, or left out |
  | **Total** | **about 5 min** | **about 35 min** | under the 55-minute deadline |

- **NFR2.4** Document details are fetched with at most **4 calls at a time**, each with the MCP client's 30-second limit, within the 10-minute details budget. The fetch and ranking order is fixed:
  1. Score every row of the type on its search metadata alone (BR2.5 without the full-text point).
  2. Fetch details in that order until the fetched documents' estimated size reaches **27,000** (1.5 × the 18,000 set budget), or the type's call cap (NFR2.8) is reached. The 1.5 margin leaves room for documents that BR2.2 skips as too big, and for re-ranking.
  3. Add the full-text point and re-rank the fetched documents. The point can only raise a document by 1, so a document that was not fetched would at best tie a fetched one.
  4. Fill the set from the fetched documents only (BR2.2). Every document that was not fetched goes to `leftOut`, with its search metadata.

  Measured: unit tests on a fake client, covering call order, the 27,000 stop, re-ranking and the not-fetched documents in `leftOut`.
- **NFR2.5** Collect makes **no Claude call**, so it adds nothing to the $4 run budget (FR1.1). Measured: the run log's call records stay empty after collect, and a test checks that collect imports nothing from `scripts/newsroom/claude/`.
