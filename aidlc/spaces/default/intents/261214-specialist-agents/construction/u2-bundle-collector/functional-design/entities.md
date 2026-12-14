# Entities: U2 `u2-bundle-collector`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U2), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR1.1 to FR1.7, FR8.1, FR9.2), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components: BundleCollector, DataBundle, DocumentSet). Answers Q1 to Q4 are in `functional-design-questions.md`. Run-log entities (RunLogRecord, stop reasons) belong to U1 and are only used here.

```yaml
entities:
  - name: RunRequest
    owner: BundleCollector
    description: What started the run, read from the workflow inputs.
    attributes:
      - { name: trigger, type: enum, required: true, allowed: [scheduled, manual] }
      - { name: date, type: date, required: false, description: "hand-start date (FR8.1); defaults to the run date" }
      - { name: election, type: boolean, required: true, default: false }
    constraints:
      - election is only true when trigger is manual
      - date, when given, is a valid ISO date not after the run date

  - name: RunWindow
    owner: BundleCollector
    description: The days whose documents the run covers (FR1.3, Q2).
    attributes:
      - { name: start, type: date, required: true }
      - { name: end, type: date, required: true }
      - { name: basisDate, type: date, required: true, description: "the run date, or the hand-start date" }
    constraints:
      - start <= end < basisDate

  - name: DataBundle
    owner: BundleCollector
    description: "`bundle.json` in the run folder: the index U4 reads (ADR-004)."
    attributes:
      - { name: bundleVersion, type: integer, required: true, allowed: [1] }
      - { name: bundleId, type: text, required: true, unique: true, description: "the run id" }
      - { name: runDate, type: date, required: true }
      - { name: window, type: RunWindow, required: true }
      - { name: electionMode, type: boolean, required: true }
      - { name: documentSets, type: list<DocumentSetEntry>, required: true, description: "one per document type, in the fixed type order; empty sets included. The documents themselves are only in each set's file" }
      - { name: contextSources, type: list<ContextSource>, required: true }
      - { name: election, type: ElectionEntry, required: false, description: "present only in election mode" }
      - { name: createdAt, type: datetime, required: true }
    relationships:
      - { to: DocumentSetEntry, cardinality: one-to-many }
      - { to: ContextSource, cardinality: one-to-many }
      - { to: ElectionEntry, cardinality: one-to-one, optional: true }

  - name: DocumentSetEntry
    owner: BundleCollector
    description: The bundle's index line for one document set; bundle.json holds this, never the documents.
    attributes:
      - { name: documentType, type: enum, required: true, allowed: [propositions, motions, committeeReports, interpellations] }
      - { name: file, type: text, required: true, description: "`<type>/documents.json`" }
      - { name: foundCount, type: integer, required: true, min: 0 }
      - { name: includedCount, type: integer, required: true, min: 0 }
      - { name: leftOutCount, type: integer, required: true, min: 0 }
      - { name: truncated, type: boolean, required: true, description: "the search returned its 500 limit (BR3.3)" }
      - { name: sha256, type: text, required: true, description: "of the set file, so U4 can tell it is the file collect wrote" }

  - name: DocumentSet
    owner: BundleCollector
    description: The new documents of one type in the window; the whole content of `<type>/documents.json`.
    attributes:
      - { name: bundleVersion, type: integer, required: true, allowed: [1] }
      - { name: documentType, type: enum, required: true, allowed: [propositions, motions, committeeReports, interpellations] }
      - { name: folder, type: text, required: true, description: "same as documentType; the run subfolder" }
      - { name: foundCount, type: integer, required: true, min: 0, description: "all new documents of the type in the window" }
      - { name: included, type: list<BundleDocument>, required: true }
      - { name: leftOut, type: list<DocumentRef>, required: true, default: [], description: "documents that did not fit (Q1)" }
      - { name: estimatedTokens, type: integer, required: true, min: 0 }
    constraints:
      - foundCount = count(included) + count(leftOut)
      - estimatedTokens <= DOCUMENT_SET_TOKEN_BUDGET (BR2.2)

  - name: BundleDocument
    owner: BundleCollector
    description: One document as the specialists read it.
    attributes:
      - { name: dokId, type: text, required: true, unique: true }
      - { name: title, type: text, required: true }
      - { name: published, type: date, required: true }
      - { name: organ, type: text, required: false, description: "committee or ministry" }
      - { name: authors, type: list<text>, required: false, description: "party or minister names as published" }
      - { name: significance, type: integer, required: true, min: 0, description: "the collector's score (BR2.5)" }
      - { name: significanceParts, type: list<text>, required: true, description: "why, e.g. [\"committee motion +2\", \"3 parties +2\"]" }
      - { name: summary, type: text, required: true, description: "the document's own summary text, or its first part" }
      - { name: fullTextExcerpt, type: text, required: false }
      - { name: sourceUrl, type: url, required: true, description: "data.riksdagen.se address" }

  - name: DocumentRef
    owner: BundleCollector
    description: A left-out document, so readers can still see it exists.
    attributes:
      - { name: dokId, type: text, required: true }
      - { name: title, type: text, required: true }
      - { name: sourceUrl, type: url, required: true }

  - name: ContextSource
    owner: BundleCollector
    description: One context source (FR1.4) and how fetching it went.
    attributes:
      - { name: name, type: enum, required: true, allowed: [votes, calendar, imf, scb, riksbank, valse, formation, electionDocuments] }
      - { name: status, type: enum, required: true, allowed: [ok, failed, skipped] }
      - { name: file, type: text, required: false, description: "relative path in the run folder when ok" }
      - { name: errorType, type: text, required: false, description: "short reason when failed; no response body" }
      - { name: fetchedAt, type: datetime, required: true }

  - name: ContextFile
    owner: BundleCollector
    description: The whole content of `context/<name>.json`.
    attributes:
      - { name: bundleVersion, type: integer, required: true, allowed: [1] }
      - { name: name, type: enum, required: true, allowed: [votes, calendar, imf, scb, riksbank] }
      - { name: fetchedAt, type: datetime, required: true }
      - { name: sourceUrls, type: list<url>, required: true }
      - { name: digest, type: text, required: true, description: "plain-text summary for the specialists, at most 4,000 characters (BR3.4); the only part sent to Claude" }
      - { name: raw, type: json, required: true, description: "the client's response as returned, kept for the record" }

  - name: ElectionEntry
    owner: BundleCollector
    description: The bundle's index of the election context, in bundle.json.
    attributes:
      - { name: electionDay, type: date, required: true, default: "2026-09-13" }
      - { name: file, type: text, required: true, description: "`election-cycle/documents.json`, an ElectionContext" }
      - { name: resultSummaryFile, type: text, required: false, description: "`election-cycle/result-summary.json`, absent when val.se failed" }
      - { name: sha256, type: text, required: true }

  - name: ElectionContext
    owner: BundleCollector
    description: The election run's combined set (FR9.2, Q3, Q4); the whole content of `election-cycle/documents.json`.
    attributes:
      - { name: bundleVersion, type: integer, required: true, allowed: [1] }
      - { name: electionDay, type: date, required: true, default: "2026-09-13" }
      - { name: resultFiles, type: list<SourceFile>, required: true, description: "val.se files kept as downloaded in `election-cycle/valse/`; not sent to Claude" }
      - { name: formationDocuments, type: list<BundleDocument>, required: true, description: "speaker's proposal, prime minister vote, government statement; at most 3,000 estimated tokens" }
      - { name: documentsSinceElection, type: DocumentSet, required: true, description: "the four types from election day to the window end in one combined fill (BR4.3)" }
      - { name: estimatedTokens, type: integer, required: true, description: "result summary + formation + documents, at most 18,000" }

  - name: ResultSummary
    owner: BundleCollector
    description: The whole content of `election-cycle/result-summary.json`, parsed from val.se (BR4.1).
    attributes:
      - { name: bundleVersion, type: integer, required: true, allowed: [1] }
      - { name: electionDay, type: date, required: true }
      - { name: parties, type: "list<{ party: text, voteShare: decimal, seats: integer, seatChange: integer }>", required: true }
      - { name: sourceFile, type: text, required: true, description: "the val.se file it was parsed from" }

  - name: SourceFile
    owner: BundleCollector
    description: A downloaded file kept as it is.
    attributes:
      - { name: url, type: url, required: true }
      - { name: file, type: text, required: true }
      - { name: sha256, type: text, required: true }
      - { name: fetchedAt, type: datetime, required: true }
```

## Summary

- **RunRequest** and **RunWindow** turn the workflow inputs into the days the run covers.
- **DataBundle** is `bundle.json`, the versioned index U4 reads. It holds a **DocumentSetEntry** per type (counts, file, sha256), never the documents.
- Each **DocumentSet** is the whole of `<type>/documents.json`. It holds the **BundleDocuments** that fit and lists the rest as **DocumentRefs** (Q1).
- **ContextSource** records each context fetch in the bundle, so a failed source is visible but does not stop the run. Each **ContextFile** holds a short digest for Claude and the raw response for the record.
- **ElectionEntry**, **ElectionContext**, **ResultSummary** and **SourceFile** hold the election run's combined set: the val.se files, the parsed seat summary, the formation documents and the documents since election day.
- Every file U4 reads carries `bundleVersion: 1` and has a type guard, which collect runs before writing and U4 runs when reading.
