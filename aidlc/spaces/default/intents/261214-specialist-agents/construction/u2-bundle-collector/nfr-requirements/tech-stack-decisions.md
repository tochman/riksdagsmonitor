# Tech Stack Decisions: U2 `u2-bundle-collector`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules), `inception/requirements-analysis/requirements.md` (requirements: NFR7) and `codekb/riksdagsmonitor/technology-stack.md` (technology-stack). U1's decisions (Node 25 with TypeScript run by `tsx`, strict mode, hand-written type guards, Vitest) apply unchanged.

| Decision | Choice | Why | Rejected |
|---|---|---|---|
| Riksdag data | The existing MCP client in `scripts/mcp-client/` (`searchDocumentsWithDiagnostics`, `fetchDocumentDetails`, `fetchVotingRecords`, `fetchCalendarEvents`) | Already handles the transport, retries inside the client and document-type mapping. No new dependency. | The old `downloadAllDocuments` and fetch tasks: no date filter, errors swallowed (review-01 R-01, R-02). Calling data.riksdagen.se directly: a second Riksdag client to maintain. |
| Context data | The existing clients, imported as library functions: `getDefaultImfClient().getLatestWeoIndicator` (`scripts/imf/client.ts`), `getDefaultSCBClient().getTableData` (`scripts/scb-client.ts`), `fetchRiksbankPayload` with its `timeoutMs` option (`scripts/riksbank-fetch.ts`), and the MCP client's `fetchVotingRecords` and `fetchCalendarEvents` | Same code as the old newsroom and already tested | Running the fetch scripts as commands: harder to test and to time-limit |
| val.se | Node's built-in `fetch` with an `AbortController` limit and a host allow-list | One-off use, so it needs no client library | A new HTTP library |
| File writes | `node:fs` with write-to-temp then rename | Atomic `bundle.json` (NFR3.5) | Writing in place |
| Checks | Hand-written type guards for every bundle file, shared with U4 | Matches U1 (NFR U1 Q1); no new dependency | Zod: a new dependency, and zod 4.6.5 already has an open advisory through the SDK |
| Code location | `scripts/newsroom/collect/` (collector), `scripts/newsroom/bundle/` (types, guards, readers shared with U4), entry `scripts/newsroom/collect.ts` | Keeps the contract in one module both jobs import | Putting the readers in U4: the contract would then belong to the reader, not the writer |

## Testability (NFR7)

- **NFR7.3** Collect is written test-first with Vitest, with fake MCP, fake context clients, a fake `fetch` and a fake clock. Tests live in `tests/newsroom/collect/` and `tests/newsroom/bundle/`. No test reaches the network. Measured: the unit's coverage at or above the floor (lines 80, statements 80, functions 70, branches 70).
- **NFR7.4** One contract test pins the input budget against U1's limits (BR2.6), and one pins the recorded `search_dokument` response (NFR3.6). Measured: both tests exist and pass.
