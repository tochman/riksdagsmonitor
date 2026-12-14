## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T21:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | scripts/newsroom/collect/clients.ts > createCollectClients > searchDocuments (and the `get_kalender`, `search_voteringar`, `get_dokument` readers) | Only the `search_dokument` reply is pinned by recorded fixtures. The votes path (`handelser`, `grupper`, `nej`), the calendar path and the `get_dokument` text shape (`text.text`) are tested only against shapes the tests invent in `clients.test.ts`. If the live shapes differ, votes and calendar fail every day. That is recorded as a failed source, not hidden, but the scoring input (vote points) is lost. | Record one fixture each for `get_kalender`, `search_voteringar` and `get_dokument` with `record-search-fixtures.ts`, and add contract tests like `search.contract.test.ts`. | New |
| R-02 | Minor | scripts/newsroom/collect/clients.ts > searchDocuments paging loop | When a reply has no `traffar`, `resultCount` is set to `rows.length + list.length`. The loop then stops after the first page, so a full page of 100 is returned with `truncated` false and no note. This is a silent cut. | When `traffar` is missing, throw `McpReplyError`, or keep paging until a short page, and mark the type truncated when the limit is reached. | New |
| R-03 | Minor | scripts/newsroom/bundle/guards.ts > RELATIVE_FILE | The pattern allows `..` in every segment after the first (for example `context/../../x` matches). `ContextSource.file`, `SourceFile.file`, `ResultSummary.sourceFile` and `ElectionEntry` paths are validated only by this pattern. U1 and U4 readers today use fixed names, but a later reader that opens `resultFiles[].file` would be open to traversal. | Reject `.` and `..` segments in `RELATIVE_FILE` and add a guard test for them. | New |
| R-04 | Minor | scripts/newsroom/collect/write.ts > enforceFolderCap | The 25 MB cap only drops `raw` from context files. Up to 3 val.se files (each up to 5 MB) and the sets are never reduced, and nothing is noted or thrown when the folder is still over the cap. Stray `.tmp-<pid>` files from a crashed earlier run also count. | Record a note such as `folder-over-cap` when the folder is still over after dropping raw. Either fail the write or state in the plan that the cap is best-effort. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u2-bundle-collector/functional-design/rules.md > BR3.4 (4,000-character digest), BR2.5 (full-text point) | Deviations 1 and 4 are sound. 5 digests x ceil(3,000/3) = 5,000 fits the 5,000-token context part exactly, while 4,000 characters would give 6,670 under the chars/3 estimate, so the spec was inconsistent. The 200-character and placeholder rule for `hasFullText` is also reasonable. Neither change is written back into rules.md, so U4 and later reviewers read stale numbers. | Update BR3.4 and BR2.5 in rules.md to 3,000 characters and the 200-character/placeholder rule, or log them as accepted design changes. | New |
| R-06 | Minor | scripts/newsroom/collect/collector.ts > collectElection phase and electionOutput | If the election phase is skipped (less than 5 minutes before the deadline), `sourceOf` records the three election sources as `failed` with `phase-budget`, not `skipped`. A skipped phase and a budget overrun look the same in the bundle. A details call aborted by the phase budget is also stored as a failed call (kept with metadata) and not as not-fetched (left out by reference). | Use `skippedElectionSources` when the phase was skipped. After an abort, treat unfetched rows as not-fetched. | New |
| R-07 | Minor | scripts/newsroom/collect/clients.ts > searchVotes (`hadReservations`) | `hadReservations` is `nej > 0` in any vote group. That is true for nearly every contested vote, so the "+1 vote with reservations" point of BR2.5 loses its meaning. The developer reported this as an approximation. The digest text "with votes against" is honest. | Keep the approximation, but rename the score part label to match what is measured, or leave a tracked TODO with the US-0208 follow-up. | New |

### Judgement of the reported deviations

- Digest cap 3,000: accepted (see the BR3.4 finding). The contract test pins it.
- Live MCP arguments and `McpReplyError`: accepted. The error stops an invented empty day (BR2.4). Only `search_dokument` is backed by fixtures (first finding).
- Buffered guarded fetch: accepted. The 5 MB cap holds for a declared length and while reading; the endless-stream test checks that reading stops. Errors carry fixed text with no URL, host or `400`. The Riksbank manual redirect passes only on `redirect: 'manual'`, and every later hop goes through the guard again, so the allow-list is checked twice. The phase and caller signals are combined, and `raceAbort` rejects even for a fetch that ignores its signal.
- `hasFullText` threshold: accepted.
- Extra tests and the happy-dom environment: accepted.
- `NEWSROOM_RUN_DIR` and `GITHUB_RUN_ID` in the entry, an empty val.se list (election run records `valse` failed, BR4.1 allows it), and a search budget hit failing the job (no invented empty day): accepted.
- Atomic writes and re-run refusal: write to a temp file then rename, `bundle.json` last after `isDataBundle`, and `assertNoBundle` before the run log opens. The window between the second check and the final write is not locked, but there is a single job per run folder.
- Phase budgets sum to 2,710 s, with optional phases skipped under 5 minutes before the deadline; the worst-case test checks the sum.
- No use of `any` and no lint or ts suppressions were found in the U2 code and tests.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/newsroom/collect/ tests/newsroom/bundle/ tests/newsroom/integration/u2-collect.test.ts` | PASS: 20 files, 224 tests | Matches the code summary. |
| `npx tsc --noEmit -p tsconfig.scripts.json` | PASS: no output | Type clean. |
| `npx eslint scripts/newsroom tests/newsroom` | PASS: no output | Lint clean, including the new restricted-import block. |

### Summary

No Critical or Major finding. The guarded fetch, the atomic write order, the phase budgets and the bundle contract are sound and covered by real assertions. The open items are Minor: missing recorded fixtures for the votes, calendar and details replies, a silent cut when `traffar` is missing, a path guard that allows `..`, and spec text that still shows the old digest numbers.
