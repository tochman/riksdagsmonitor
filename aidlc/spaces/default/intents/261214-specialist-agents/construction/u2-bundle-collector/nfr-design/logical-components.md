# Logical Components: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions), the other NFR requirement files of this unit (performance-requirements, security-requirements, scalability-requirements, reliability-requirements, observability-requirements) and `functional-design/functional-spec.md` (functional-spec).

## Modules

| Module | Role | Depends on |
|---|---|---|
| `scripts/newsroom/collect.ts` | entry point: process guard, `installGuardedFetch` before any client is built, `openRunLog('collect')`, builds `CollectClients`, runs the collector, `process.exit(code)` | collect/, U1 run-log |
| `scripts/newsroom/collect/guarded-fetch.ts` | process-wide fetch wrapper: https and host allow-list, manual redirects, phase-signal merge, 5 MB body cap | `hosts.ts`, `phases.ts` |
| `scripts/newsroom/collect/clients.ts` | the `CollectClients` interface and its real implementation over the existing clients; tests inject fakes | MCP, IMF, SCB and Riksbank clients |
| `scripts/newsroom/collect/run-request.ts` | `parseRunRequest`, `computeWindow` (BR1.1 to BR1.3) | U1 clock |
| `scripts/newsroom/collect/phases.ts` | `runPhase`, phase budgets, deadline check | U1 clock |
| `scripts/newsroom/collect/wake.ts` | `wakeMcp`: hand-built `tools/list` probe, JSON or SSE reply | guarded fetch |
| `scripts/newsroom/collect/phases.ts` (as above) | also holds the current phase signal in an `AsyncLocalStorage` | `node:async_hooks` |
| `scripts/newsroom/collect/documents.ts` | searches, details queue, scoring, filling (BR2.1 to BR2.5) | MCP client, `significance.ts`, `fill.ts` |
| `scripts/newsroom/collect/significance.ts` | BR2.5 score and its parts (pure) | none |
| `scripts/newsroom/collect/fill.ts` | estimate, rank and fill (BR2.2, pure) | none |
| `scripts/newsroom/collect/context.ts` | the five context sources and their digests | IMF, SCB, Riksbank and MCP clients, `hosts.ts` |
| `scripts/newsroom/collect/election.ts` | val.se, result summary parse, formation, combined set | `hosts.ts`, `documents.ts` |
| `scripts/newsroom/collect/hosts.ts` | allow-list and `fetchAllowed` | none |
| `scripts/newsroom/collect/write.ts` | atomic writes, sha256, folder cap | `node:fs`, `node:crypto` |
| `scripts/newsroom/bundle/types.ts`, `guards.ts`, `readers.ts`, `collect-report.ts` | the contract U4 and U5 import: types, guards, `readBundle`, `readDocumentSet`, `readContext`, `readElection`, `readCollectReport` | none (U1 types only) |

`bundle/` has no dependency on `collect/`, so U4 imports the contract without pulling in the fetch code.

## Failure domains and blast radius

| Failure | Blast radius |
|---|---|
| MCP server down | the run stops at wake-up with `mcp-unavailable`; nothing is spent |
| one type search fails twice | the collect job fails; analyse and publish do not run; nothing is spent |
| a details call, a context source or val.se fails | that document or source only; the run goes on and the run log says what is missing |
| a phase hits its budget | that phase's remaining work only |
| a bad bundle file | U4's guard refuses it before any Claude call |

## Shared resources

- The Render-hosted Riksdag MCP server, which is shared with nothing else in this pipeline. Collect keeps at most 4 calls in flight.
- The run folder, which U2 writes and U4 reads. U2 writes only during collect, and `bundle.json` comes last.
- U1's run log, where U2 writes only the `collect` key, plus a stop reason and notes.
