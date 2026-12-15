# Functional Specification: U2 `u2-bundle-collector`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR1.1 to FR1.7, FR8.1, FR9.2), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Entities are in `entities.md` and rules in `rules.md`, each the source of truth for its content; this file is the source of truth for the workflow and state machine. No `stories.md` exists, so the unit is traced by functional requirements.

## Workflow: the `collect` job

1. **Open the run log.** Install U1's process guard, then call `openRunLog('collect')`. This creates `run-log.json` with schemaVersion 1. Collect makes no Claude call and needs no API key.
2. **Read the run request** from the workflow inputs. Check the date (BR1.2) and the election option (BR1.3), then work out the window (BR1.1).
3. **Wake the MCP server** (BR3.1). If it stays down, set the stop reason `mcp-unavailable`, close the run log and exit 0. The workflow then skips analyse.
4. **Collect the document sets** (BR2.1 to BR2.3, BR2.5, BR3.3). Handle the four types in the fixed order, with one date-filtered `search_dokument` call per type for the whole window. Fetch details for the documents, score them, and fill the set by significance. Write `<type>/documents.json` for each type.
5. **Election mode only** (BR4.1 to BR4.3). Fetch the val.se files into `election-cycle/valse/` and parse the seat summary. Then fetch the formation documents and the four types since election day into one combined set in `election-cycle/documents.json`.
6. **No-new-documents check** (BR2.4). If every type has foundCount 0 and, in election mode, there are no election documents, set the stop reason `no-new-documents`. Step 7 is then skipped, and steps 8 and 9 still run so the stop is recorded.
7. **Collect the context** (BR3.4, BR3.2). Only when no stop reason is set: each source goes to `context/<name>.json` as a ContextFile.
8. **Write `bundle.json` last** (BR5.1), after it passes the type guard.
9. **Close the run log** (BR5.2) with the window, the counts, the left-out counts and the failed sources.

### Run folder after collect

```
analysis/daily/<run date>/
  run-log.json            (U1)
  call-journal.jsonl      (U1, empty: no calls)
  bundle.json
  propositions/documents.json
  motions/documents.json
  committeeReports/documents.json
  interpellations/documents.json
  context/{votes,calendar,imf,scb,riksbank}.json
  election-cycle/...      (election mode only)
```

### Worked window examples (BR1.1)

| Basis date | Day | Window |
|---|---|---|
| 2026-10-05 | Monday | 2026-10-02 to 2026-10-04 |
| 2026-10-06 | Tuesday | 2026-10-05 |
| 2026-10-10 | Saturday (by hand) | 2026-10-09 |
| 2026-10-11 | Sunday (by hand) | 2026-10-09 to 2026-10-10 |

### Token budget of a specialist's input (BR2.2, BR2.6)

| Part | Owner | At most (estimated tokens) |
|---|---|---|
| Role guide | U4 | 4,000 |
| Context digests (5 × 4,000 characters) | U2 | 5,000 |
| One document set, or the election combined set | U2 | 18,000 |
| Instructions U4 adds | U4 | 1,571 |
| **Usable under U1's cap** (30,000 ÷ 1.05) | U1 | **28,571** |

The estimate (characters ÷ 3) needs no API call and is cautious, because real text usually runs closer to 4 characters a token. If it is still too low, U1's gateway refuses the call with `input-too-large`, and U4 treats that as a failed specialist.

### Finding documents (BR2.1, BR3.3)

The old `downloadAllDocuments` and its fetch tasks cannot be reused: they take only `limit` and `rm`, have no date filter, and catch and swallow each call's error. Collect instead calls the existing MCP client's `searchDocumentsWithDiagnostics` (MCP tool `search_dokument`) with `doktyp`, `from_date`, `to_date` and `limit: 500`, and `fetchDocumentDetails` for each kept document. A thrown search is a failure, retried once. A search that returns with no rows is a real empty type. A full page of 500 is marked truncated.

## State machine: collect outcome

```mermaid
stateDiagram-v2
  [*] --> waking
  waking --> stopped_mcp: 6 tries failed (BR3.1)
  waking --> collecting: tools list returned
  collecting --> failed: a type fetch failed twice (BR3.3)
  collecting --> stopped_empty: no new documents (BR2.4)
  collecting --> complete: documents found
  stopped_mcp --> [*]
  stopped_empty --> [*]
  complete --> [*]
  failed --> [*]
```

<!-- Text fallback: collect starts by waking the MCP server. If 6 tries fail it stops with mcp-unavailable. Otherwise it collects. A type that fails twice fails the job. No documents gives a stop with no-new-documents. Otherwise the bundle is complete and analyse runs. -->

## Entity-relationship view (derived from entities.md)

```mermaid
erDiagram
  DataBundle ||--|{ DocumentSetEntry : "indexes one per type"
  DocumentSetEntry ||--|| DocumentSet : "points to file"
  DocumentSet ||--o{ BundleDocument : "includes"
  DocumentSet ||--o{ DocumentRef : "lists left out"
  DataBundle ||--o{ ContextSource : "records"
  ContextSource ||--o| ContextFile : "points to file"
  DataBundle ||--o| ElectionEntry : "has in election mode"
  ElectionEntry ||--|| ElectionContext : "points to file"
  ElectionEntry ||--o| ResultSummary : "points to file"
  ElectionContext ||--o{ SourceFile : "keeps val.se files"
```

<!-- Text fallback: bundle.json (DataBundle) indexes one DocumentSetEntry per type, each pointing to a DocumentSet file that includes BundleDocuments and lists left-out DocumentRefs. It records ContextSources, each pointing to a ContextFile when ok. In election mode it has an ElectionEntry pointing to the ElectionContext file and the ResultSummary file; the ElectionContext keeps the val.se SourceFiles. -->

## Rules summary (derived from rules.md)

- **Window (BR1.1 to BR1.3)**: Monday covers Friday to Sunday and Tuesday to Friday cover the day before. A hand-start date is the basis date, and the election option is accepted on hand-started runs only.
- **Documents (BR2.1 to BR2.6)**: four types in a fixed order with one date-filtered search each, scored by a new, explained significance score, and filled up to 18,000 estimated tokens with the rest listed. Only public fields are kept, the run stops when nothing is new, and the parts of a specialist's input fit U1's cap.
- **MCP server and context (BR3.1 to BR3.4)**: the server is woken first, or the run stops. A failed context source is noted and the run goes on. A thrown type search fails the job. Context digests are capped.
- **Election (BR4.1 to BR4.3)**: val.se files kept, with a parsed seat summary sent on. The formation comes from Riksdag documents and votes. The four types since election day form one combined set under the same 18,000.
- **Bundle (BR5.1, BR5.2)**: versioned, checked and written last, with counts and failures in the run log.

## Interface for U4

- `readBundle(runFolder)` returns the `DataBundle` after its type guard, or fails if `bundle.json` is missing, invalid or of another `bundleVersion`.
- `readDocumentSet(runFolder, entry)` reads `entry.file`, checks its sha256 against the entry, and returns the `DocumentSet` after its guard. A set with `included` empty means no article for that type.
- `readContext(runFolder, bundle)` returns the digests of the ok context sources, in the fixed order votes, calendar, imf, scb, riksbank.
- `readElection(runFolder, bundle)` returns the `ElectionContext` and the `ResultSummary` if present.
- U2 owns these readers and their guards, so the contract lives in one module that both jobs import.

## Tests to write first (TDD)

- **Window**: one test per row of the worked examples. A date after the run date fails, and the election option on a scheduled run is ignored.
- **Search**: one call per type with the window's `from_date` and `to_date`. A thrown search is retried once and then fails the job. An empty result is a real empty type, and 500 rows mark the type truncated.
- **Significance**: one test per scoring part of BR2.5, with the parts stored.
- **Fitting**: documents are ranked by significance, the 18,000 budget is respected, a smaller document can fit after a big one is left out, and the counts add up.
- **Input budget contract**: 4,000 + 5,000 + 18,000 + 1,571 ≤ 30,000 ÷ 1.05, read from U1's limits so a change to the cap breaks the test.
- **Public fields only**: a source record with extra fields is reduced to BundleDocument.
- **Wake-up**: 6 failed tries on a fake clock give `mcp-unavailable` and no fetch, and a success on try 3 goes on.
- **A failed context source** is noted and the run continues. A type that fails twice fails the job.
- **No documents** gives `no-new-documents`, a written bundle and no context fetch.
- **Election mode**: val.se files kept with sha256 and parsed into the seat summary, with an unparsable file treated as a failed source. Formation documents since 2026-09-13. The combined set stays under 18,000.
- **Bundle**: written last, passes the guard, and is versioned. It holds no documents, and each set file's sha256 matches its entry.
