# Entities: U4 `u4-article-analysis`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U4), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements: FR2.1 to FR2.5, FR3.1 to FR3.3, FR4.3, FR4.6, FR5.1, FR5.2, FR6.5, FR9.1, FR9.3, FR9.4) and `inception/domain-design/components.md` (components: RunCoordinator, SpecialistRunner, ArticleWriter, ArticleGate). Answers Q1 to Q6 are from `functional-design-questions.md`. DataBundle, DocumentSet, ContextDigest and ElectionContext belong to U2, the run log and the call limits to U1, and TranslationResult to U3; they are only used here.

```yaml
entities:
  - name: RunPlan
    owner: RunCoordinator
    description: The articles of one run, in the order they are written (FR4.3, FR9.3).
    attributes:
      - { name: electionMode, type: boolean, required: true, description: "from the bundle" }
      - { name: articles, type: list<PlannedArticle>, required: true, constraints: "may be empty; exactly one, of type election-cycle, in election mode" }

  - name: PlannedArticle
    owner: RunCoordinator
    description: One article to write.
    attributes:
      - { name: articleId, type: text, required: true, unique: true, description: "<run date>-<type>" }
      - { name: documentType, type: enum, required: true, allowed: [propositions, motions, committeeReports, interpellations, election-cycle] }
      - { name: folder, type: path, required: true, constraints: "always articles/<documentType>/ in the run folder (BR3.2)" }
      - { name: foundCount, type: integer, required: true, min: 0 }
      - { name: roles, type: list<roleId>, required: true, constraints: "five, or six in election mode (BR1.1)" }

  - name: RoleDefinition
    owner: SpecialistRunner
    description: One specialist role, as data (ADR-005).
    attributes:
      - { name: roleId, type: enum, required: true, unique: true, allowed: [documents, votes-coalitions, economy, outlook-risks, stakeholders, election] }
      - { name: guide, type: path, required: true, description: "one short guide in the repository, at most 12,000 characters" }
      - { name: contextParts, type: list<enum>, required: true, allowed: [votes, calendar, imf, scb, riksbank], description: "the digests the role reads besides the document set; may be empty (BR1.2)" }
      - { name: electionOnly, type: boolean, required: true, default: false }

  - name: Handoff
    owner: SpecialistRunner
    description: What one specialist hands over, in the one shared schema (FR2.3). Written to handoffs/<documentType>/<roleId>.json.
    attributes:
      - { name: schemaVersion, type: integer, required: true, allowed: [1] }
      - { name: articleId, type: text, required: true }
      - { name: roleId, type: enum, required: true }
      - { name: summary, type: text, required: true, max: 800 }
      - { name: findings, type: list<Finding>, required: true, min: 1, max: 8, description: "most important first" }
      - { name: confidence, type: enum, required: true, allowed: [high, medium, low] }
      - { name: openQuestions, type: list<text>, required: true, max: 5, constraints: "each at most 300 characters; may be empty" }
      - { name: adjustments, type: list<text>, required: true, description: "what the check cut or dropped (BR1.5, BR1.6)" }
    constraints:
      - at most 12,000 characters as finished JSON, links and adjustments included (BR1.5), so six fit the writer's input
    relationships:
      - { to: Finding, cardinality: one-to-many }

  - name: Finding
    owner: SpecialistRunner
    description: One statement a specialist stands behind.
    attributes:
      - { name: statement, type: text, required: true, max: 500 }
      - { name: confidence, type: enum, required: true, allowed: [high, medium, low] }
      - { name: evidence, type: list<Evidence>, required: true, min: 1, max: 4 }

  - name: Evidence
    owner: SpecialistRunner
    description: What a finding rests on.
    attributes:
      - { name: source, type: text, required: true, description: "a dokId, the name of a context digest, or election-result (BR1.6)" }
      - { name: excerpt, type: text, required: true, max: 300 }
      - { name: url, type: url, required: false, description: "filled in from the bundle, never taken from the reply; absent for a context digest (BR1.6)" }

  - name: SpecialistOutcome
    owner: RunCoordinator
    description: Whether one specialist answered (FR2.4, FR10.1).
    attributes:
      - { name: roleId, type: enum, required: true }
      - { name: status, type: enum, required: true, allowed: [answered, failed] }
      - { name: failure, type: enum, required: false, allowed: [call-failed, empty-reply, invalid-handoff], constraints: "present exactly when failed" }
      - { name: detail, type: text, required: false, max: 200, description: "the call outcome of U1, or the first schema error" }

  - name: ArticleDraft
    owner: ArticleWriter
    description: One attempt at an English article, as files in the article folder.
    attributes:
      - { name: articleId, type: text, required: true }
      - { name: attempt, type: integer, required: true, allowed: [1, 2] }
      - { name: parts, type: "map<file name, text>", required: true, constraints: "exactly the files BR2.2 lists" }
    relationships:
      - { to: Handoff, cardinality: many-to-many, direction: ArticleDraft is written from Handoffs }

  - name: AssembledArticle
    owner: RunCoordinator
    description: article.md as it will be published, made from one ArticleDraft by the existing aggregator.
    attributes:
      - { name: markdown, type: text, required: true, constraints: "body at most 36,000 characters to pass (BR3.3)" }
      - { name: title, type: text, required: true, max: 70, description: "as the English page shows it (BR3.4)" }
      - { name: description, type: text, required: true, description: "as the English page shows it (BR3.4)" }
    relationships:
      - { to: ArticleDraft, cardinality: one-to-one }

  - name: GateResult
    owner: ArticleGate
    description: The outcome of checking one attempt (FR5.1).
    attributes:
      - { name: attempt, type: integer, required: true, allowed: [1, 2] }
      - { name: passed, type: boolean, required: true, constraints: "true exactly when failures is empty and leftOut is 0" }
      - { name: failures, type: list<GateFailure>, required: true, max: 30 }
      - { name: leftOut, type: integer, required: true, min: 0, description: "failures beyond the first 30" }

  - name: GateFailure
    owner: ArticleGate
    description: One line the writer can act on.
    attributes:
      - { name: check, type: enum, required: true, allowed: [reply, assembly, length, no-stubs, executive-brief, validate-article, english-only] }
      - { name: message, type: text, required: true, max: 300 }

  - name: ArticleOutcome
    owner: RunCoordinator
    description: How one planned article ended; one entry of `articles` in the run log, and what U5 reads.
    attributes:
      - { name: articleId, type: text, required: true, unique: true }
      - { name: documentType, type: enum, required: true }
      - { name: status, type: enum, required: true, allowed: [ready, skipped, dropped] }
      - { name: reason, type: enum, required: false, allowed: [cost, monthly-limit, time-limit, nothing-to-read, too-few-specialists, writer-failed, gate-failed, translation-failed], constraints: "present exactly when status is not ready; skipped uses the first four, dropped the last four (BR4.5)" }
      - { name: detail, type: text, required: false, max: 200 }
      - { name: folder, type: path, required: false, description: "present when ready" }
      - { name: files, type: list<path>, required: false, description: "present when ready: every file to publish, relative to folder (BR4.7)" }
      - { name: title, type: text, required: false, description: "the English title, when one was written" }
      - { name: words, type: integer, required: false, description: "words in the writer's own text" }
      - { name: specialists, type: list<SpecialistOutcome>, required: true, description: "empty when skipped" }
      - { name: gate, type: list<GateResult>, required: true, max: 2 }
      - { name: translation, type: TranslationSummary, required: false, description: "present when a translation was tried" }
    relationships:
      - { to: PlannedArticle, cardinality: one-to-one }

  - name: TranslationSummary
    owner: RunCoordinator
    description: U3's result as the run log keeps it.
    attributes:
      - { name: ok, type: boolean, required: true }
      - { name: attempts, type: integer, required: true, allowed: [0, 1, 2] }
      - { name: reason, type: enum, required: false, allowed: [too-long, call-failed, check-failed] }
      - { name: callOutcome, type: text, required: false }
      - { name: mismatches, type: list<text>, required: false, max: 51, description: "U3's lines, its last line counting the ones left out" }
```

## Summary

A RunPlan lists PlannedArticles. Each is analysed by five or six roles, whose RoleDefinitions are data. An answered role leaves a Handoff with Findings and their Evidence. The writer turns the handoffs into an ArticleDraft, the aggregator makes an AssembledArticle from it, and the gate gives each attempt a GateResult. Every planned article ends as exactly one ArticleOutcome.
