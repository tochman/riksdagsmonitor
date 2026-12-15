# Business Rules: U2 `u2-bundle-collector`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U2), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Answers Q1 to Q4 are in `functional-design-questions.md`.

```yaml
rules:
  # BR1 - run window and options
  - id: BR1.1
    statement: A run covers the days since the previous weekday run.
    category: calculation
    applies_to: RunWindow
    trigger: collect starts
    logic: >
      basisDate = the hand-start date if given, else the run date (Europe/Stockholm).
      IF basisDate is Monday THEN window = previous Friday to Sunday.
      ELSE IF basisDate is Tuesday to Friday THEN window = the day before.
      ELSE (Saturday or Sunday, only by hand) window = the previous Friday through the day before basisDate.
    violation: not applicable
    source: FR1.3

  - id: BR1.2
    statement: A hand-start date is used as the basis date of the window (Q2).
    category: validation
    applies_to: RunRequest
    trigger: manual run with a date
    logic: IF the date is not a valid ISO date or lies after the run date THEN collect fails before any fetch
    violation: the job fails with "invalid date"; stop reason none, no later job runs
    source: FR8.1

  - id: BR1.3
    statement: The election option is only accepted on a run started by hand.
    category: validation
    applies_to: RunRequest
    trigger: collect starts
    logic: election = true only when trigger = manual
    violation: a scheduled run ignores the option
    source: FR8.1, FR9.2

  # BR2 - documents
  - id: BR2.1
    statement: The four document types are collected in the fixed order propositions, motions, committeeReports, interpellations, one document set each, with one date-filtered search per type.
    category: policy
    applies_to: DocumentSet
    trigger: after the MCP server answers
    logic: >
      For each type call the existing MCP client's `searchDocumentsWithDiagnostics({ doktyp, from_date: window.start, to_date: window.end, limit: 500 })`
      (`scripts/mcp-client/methods/documents.ts`, MCP tool `search_dokument`), with doktyp prop, mot, bet and ip.
      The old `downloadAllDocuments` and the per-type fetch tasks are not used: they take only `limit` and `rm`, have no date filter, and swallow errors.
      Merge by dokId and keep only documents whose published date lies inside the window.
      For the documents kept, the summary and the first 4,000 characters of full text come from the existing `fetchDocumentDetails`; a document whose details fail is kept with its search metadata only.
    violation: not applicable
    source: FR1.1, FR1.2

  - id: BR2.2
    statement: A document set holds only what a specialist can read; the rest is listed, not dropped silently (Q1).
    category: calculation
    applies_to: DocumentSet
    trigger: building each document set
    logic: >
      estimatedTokens(document) = ceil(characters of its JSON / 3).
      Sort the type's documents by significance (BR2.5), highest first, ties by newest then dokId.
      Add documents while the set's total stays at or under DOCUMENT_SET_TOKEN_BUDGET = 18,000.
      A document that does not fit goes to leftOut; later smaller documents may still fit.
      The full text is cut to its first 4,000 characters before estimating.
    violation: not applicable
    source: FR1.1

  - id: BR2.5
    statement: Significance is a new, explained score computed by the collector, because the downloader has no per-document score.
    category: calculation
    applies_to: BundleDocument
    trigger: building each document set
    logic: >
      Start at 0, then add:
      propositions: +3 for every government bill (all are kept first; a window rarely holds more than a few).
      motions: +2 for a committee motion (subtyp kommittémotion, a party's main motion); +1 for each extra party among the signers; +1 if it answers a government bill in the same window.
      committeeReports: +2 if the window's votes include a vote on it; +1 if it treats a government bill; +1 if the vote had reservations.
      interpellations: +1 if it is answered in the window; +1 if it is addressed to the prime minister.
      All types: +1 if full text was found.
      The score and its parts are stored with the document, so readers and tests can see why it ranked where it did.
    violation: not applicable
    source: FR1.1

  - id: BR2.3
    statement: Only public fields reach the bundle.
    category: constraint
    applies_to: BundleDocument
    trigger: writing a document
    logic: copy only the BundleDocument attributes from public Riksdag, val.se, IMF, SCB and Riksbank responses; never read Supabase, member accounts or reader data
    violation: not applicable
    source: FR1.7

  - id: BR2.4
    statement: With no new documents in any of the four types, the run stops after collecting.
    category: policy
    applies_to: RunLogRecord
    trigger: all four document sets have foundCount 0 (and, in election mode, no election documents)
    logic: setStopReason(no-new-documents); write the bundle and run log; no AI call follows
    violation: not applicable
    source: FR1.6

  # BR3 - MCP server and context
  - id: BR3.1
    statement: The MCP server is woken before any fetch; if it stays down, the run stops before any AI call.
    category: policy
    applies_to: RunLogRecord
    trigger: collect starts
    logic: >
      Send the MCP tools/list request, each try with a 30-second limit, up to 6 tries, 20 seconds apart.
      IF no try returns a tools list THEN setStopReason(mcp-unavailable), write the run log and exit 0.
    violation: not applicable
    source: FR1.5

  - id: BR3.2
    statement: A failed context source is noted and the run goes on.
    category: policy
    applies_to: ContextSource
    trigger: a context fetch fails or times out
    logic: record status failed with a short error type; add its name to the run log's failedSources; continue
    violation: not applicable
    source: FR1.4

  - id: BR3.3
    statement: A failed document-type fetch fails the run; it is not treated as "no documents".
    category: policy
    applies_to: DocumentSet
    trigger: the search call for a type throws (transport error, timeout or MCP error) after the MCP server answered
    logic: >
      Retry the type once after 20 seconds. IF it throws again THEN collect fails with the type and error type in the run log, so an empty day is never invented.
      Only a search that returned without error and with resultCount 0 counts as "no documents" for that type.
      IF resultCount reaches the limit of 500 THEN the type is marked `truncated: true` and the run log says so; the run goes on.
    violation: the job fails; no later job runs
    source: FR1.1, FR1.6

  - id: BR3.4
    statement: Context covers votes on the window's committee reports, the Riksdag calendar for the coming 14 days, and the latest IMF, SCB and Riksbank figures the existing clients fetch.
    category: policy
    applies_to: ContextSource
    trigger: after the document sets
    logic: >
      One context file per source in `context/<name>.json`, each fetched with its existing client and written as a ContextFile (entities.md).
      Each file's `digest` is cut to at most 4,000 characters (about 1,000 estimated tokens), so the five digests together stay under 5,000 estimated tokens (BR2.6).
      The full response is kept in `raw` for the record but is never sent to Claude.
    violation: not applicable
    source: FR1.4

  - id: BR2.6
    statement: A specialist's input fits U1's cap of 30,000 counted tokens with room to spare.
    category: constraint
    applies_to: DocumentSet, ContextFile
    trigger: design rule, checked by a contract test
    logic: >
      U1 refuses a call when ceil(count x 1.05) > 30,000, so at most 28,571 counted tokens are usable.
      Budget: role guide at most 4,000 + context digests at most 5,000 + one document set at most 18,000 = 27,000, leaving 1,571 for the instructions U4 adds.
      The estimate characters / 3 is cautious for Swedish and English text (usually closer to 4 characters a token), so real counts are expected to be lower.
      U4 owns the role guide's size and the instructions; U2 guarantees only the 18,000 and 5,000 parts.
    violation: not applicable
    source: FR1.1, FR1.4

  # BR4 - election run
  - id: BR4.1
    statement: The election run downloads val.se's published result files for the 2026 Riksdag election and keeps them as they are (Q3).
    category: policy
    applies_to: ElectionContext
    trigger: election mode
    logic: >
      Fetch each configured val.se result address; keep the file in `election-cycle/valse/`, with its address, sha256 and fetch time.
      Parse it into `election-cycle/result-summary.json`: one row per party with vote share, seats, and change in seats since 2022.
      Only the summary is sent to Claude (at most 2,000 estimated tokens); the raw files are kept for the record.
      A failed download, or a file that cannot be parsed into the summary, is a failed context source `valse`.
    violation: not applicable
    source: FR9.2

  - id: BR4.2
    statement: The election run gathers the government formation from Riksdag documents and votes since election day (Q4).
    category: policy
    applies_to: ElectionContext
    trigger: election mode
    logic: through the MCP server, find the speaker's proposal of a prime minister, the prime minister vote and the government statement dated on or after 2026-09-13; any not yet found is simply absent and noted
    violation: not applicable
    source: FR9.2

  - id: BR4.3
    statement: The election run also gathers the four document types from election day to the window end, as context, with the same fitting rule.
    category: policy
    applies_to: ElectionContext
    trigger: election mode
    logic: >
      As BR2.1 over [2026-09-13, window end], written to `election-cycle/documents.json`; the run writes no per-type articles (ADR-008).
      The election specialist reads one combined set, so the four types share one fill (BR2.2 order, by significance) under the same 18,000 budget,
      with the formation documents (BR4.2, at most 3,000 estimated tokens, filled first) and the result summary (BR4.1, at most 2,000) counted inside that 18,000.
      The other five specialists of the election article read the same combined set.
    violation: not applicable
    source: FR9.2

  # BR5 - bundle contract
  - id: BR5.1
    statement: The bundle is versioned, checked when written, and written last.
    category: constraint
    applies_to: DataBundle
    trigger: end of collect
    logic: >
      Document sets and context files are written first; bundle.json (bundleVersion 1) is written last, so its presence means a complete bundle.
      It passes the same type guard U4 uses to read it before it is written.
    violation: the job fails with "bundle check failed"
    source: FR1.1

  - id: BR5.2
    statement: Collect records the window, the counts per type and the failed sources in the run log.
    category: policy
    applies_to: RunLogRecord
    trigger: end of collect, whatever the outcome
    logic: write window, documentCounts (found and included per type), leftOut counts, truncated types and failedSources through U1's run log (the run log itself is U1's, FR10.1)
    violation: not applicable
    source: FR1.4, FR1.6
```

## Rules Summary

| ID | Rule | Source |
|---|---|---|
| BR1.1 | Window: Monday covers Fri–Sun, Tue–Fri the day before | FR1.3 |
| BR1.2 | A hand-start date is the window's basis date | FR8.1 |
| BR1.3 | Election option only on a hand-started run | FR8.1, FR9.2 |
| BR2.1 | Four types in fixed order, one date-filtered `search_dokument` call each | FR1.1, FR1.2 |
| BR2.2 | Fill each set by significance up to 18,000 estimated tokens; list the rest | FR1.1 |
| BR2.5 | New significance score, with its parts stored | FR1.1 |
| BR2.6 | Role guide 4,000 + context 5,000 + set 18,000 fits U1's 30,000 cap | FR1.1, FR1.4 |
| BR2.3 | Only public fields reach the bundle | FR1.7 |
| BR2.4 | No new documents: stop after collecting | FR1.6 |
| BR3.1 | Wake the MCP server: 6 tries, 20 s apart, else stop | FR1.5 |
| BR3.2 | A failed context source is noted, the run goes on | FR1.4 |
| BR3.3 | A thrown search fails the run; a full page is marked truncated | FR1.1, FR1.6 |
| BR3.4 | Context: votes, calendar, IMF, SCB, Riksbank, digests capped | FR1.4 |
| BR4.1 | Election: val.se files kept, a parsed seat summary sent | FR9.2 |
| BR4.2 | Election: formation from Riksdag documents and votes | FR9.2 |
| BR4.3 | Election: one combined set since election day under 18,000 | FR9.2 |
| BR5.1 | Bundle versioned, checked, written last | FR1.1 |
| BR5.2 | Window, counts and failed sources in the run log | FR1.4, FR1.6 |
