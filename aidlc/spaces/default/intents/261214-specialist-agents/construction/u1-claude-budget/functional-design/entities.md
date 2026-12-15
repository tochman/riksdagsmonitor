# Entities: U1 `u1-claude-budget`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U1), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements: FR4.1, FR4.2, FR4.4, FR4.5, FR4.6, FR10.1, FR10.2) and `inception/domain-design/components.md` (components: ClaudeGateway, BudgetGuard, RunLog). Answers Q1 to Q4 are from `functional-design-questions.md`.

The entity RunLog from Domain Design is renamed **RunLogRecord** here, so it no longer shares its name with the RunLog component (Domain Design review R-05).

```yaml
entities:
  - name: PriceTable
    owner: BudgetGuard
    description: List prices per model, read from the repository price file at start (Q3).
    attributes:
      - { name: models, type: map<modelId, ModelPrice>, required: true, constraints: "must contain every model in CallKindLimits" }
      - { name: currency, type: text, required: true, allowed: [USD] }
      - { name: checkedOn, type: date, required: true, description: "day the maintainer last checked the prices" }
    constraints:
      - every price is a non-negative number in USD per million tokens

  - name: ModelPrice
    owner: BudgetGuard
    description: One model's prices (value object inside PriceTable).
    attributes:
      - { name: inputPerMTok, type: decimal, required: true, min: 0 }
      - { name: outputPerMTok, type: decimal, required: true, min: 0 }
      - { name: cacheWritePerMTok, type: decimal, required: true, min: 0, description: "5-minute cache write" }
      - { name: cacheReadPerMTok, type: decimal, required: true, min: 0 }

  - name: CallKindLimits
    owner: ClaudeGateway
    description: Fixed model and limits per kind of call (Q1).
    attributes:
      - { name: kind, type: enum, required: true, unique: true, allowed: [specialist, writer, writer-repair, translation, translation-repair] }
      - { name: model, type: text, required: true, allowed: [claude-sonnet-5-5, claude-opus-5-5] }
      - { name: maxInputTokens, type: integer, required: true, min: 1 }
      - { name: maxOutputTokens, type: integer, required: true, min: 1, description: "the max_tokens sent; thinking counts within it" }
    values:
      - { kind: specialist, model: claude-sonnet-5-5, maxInputTokens: 30000, maxOutputTokens: 6000 }
      - { kind: writer, model: claude-opus-5-5, maxInputTokens: 40000, maxOutputTokens: 16000 }
      - { kind: writer-repair, model: claude-opus-5-5, maxInputTokens: 60000, maxOutputTokens: 16000 }
      - { kind: translation, model: claude-sonnet-5-5, maxInputTokens: 18000, maxOutputTokens: 20000 }
      - { kind: translation-repair, model: claude-sonnet-5-5, maxInputTokens: 40000, maxOutputTokens: 20000 }

  - name: RunBudget
    owner: BudgetGuard
    description: The run's budget state; one per run, rebuilt in each job from the run log's call records.
    attributes:
      - { name: runId, type: text, required: true, unique: true }
      - { name: ceilingUsd, type: decimal, required: true, default: 4.00 }
      - { name: spentUsd, type: decimal, required: true, default: 0, min: 0 }
      - { name: reservedUsd, type: decimal, required: true, default: 0, min: 0, description: "sum of open reservations (Domain Design review R-01)" }
      - { name: monthlyLimitReached, type: boolean, required: true, default: false }
    constraints:
      - spentUsd + reservedUsd <= ceilingUsd at all times
    relationships:
      - { to: Reservation, cardinality: one-to-many, direction: RunBudget holds open Reservations }
      - { to: CallRecord, cardinality: one-to-many, direction: RunBudget is the sum of its CallRecords }

  - name: Reservation
    owner: BudgetGuard
    description: The worst-case cost held for one admitted call until it settles.
    attributes:
      - { name: reservationId, type: text, required: true, unique: true }
      - { name: callId, type: text, required: true, references: CallRecord }
      - { name: amountUsd, type: decimal, required: true, min: 0 }
      - { name: state, type: enum, required: true, allowed: [open, settled, released] }

  - name: CallRecord
    owner: BudgetGuard
    description: One Claude call or retry, as sent and as billed (FR4.5).
    attributes:
      - { name: callId, type: text, required: true, unique: true }
      - { name: articleId, type: text, required: false, description: "absent for calls outside an article" }
      - { name: agent, type: text, required: true, description: "e.g. specialist:documents, writer, translation" }
      - { name: kind, type: enum, required: true, allowed: [specialist, writer, writer-repair, translation, translation-repair] }
      - { name: model, type: text, required: true }
      - { name: attempt, type: integer, required: true, min: 1, max: 3, description: "1 = first try, 2-3 = retries" }
      - { name: inputTokens, type: integer, required: true, min: 0 }
      - { name: outputTokens, type: integer, required: true, min: 0 }
      - { name: cacheWriteTokens, type: integer, required: true, min: 0 }
      - { name: cacheReadTokens, type: integer, required: true, min: 0 }
      - { name: reservedUsd, type: decimal, required: true, min: 0 }
      - { name: estimatedCostUsd, type: decimal, required: true, min: 0, description: "at list price; labelled an estimate" }
      - { name: outcome, type: enum, required: true, allowed: [ok, refused-by-budget, input-too-large, count-failed, out-of-time, truncated, refusal, api-error, timeout, monthly-limit] }
      - { name: errorType, type: text, required: false, description: "API error type, never a message body" }

  - name: RunLogRecord
    owner: RunLog
    description: The content of run-log.json, carried across the three jobs (Q4).
    attributes:
      - { name: schemaVersion, type: integer, required: true, allowed: [1] }
      - { name: runId, type: text, required: true }
      - { name: mode, type: enum, required: true, allowed: [scheduled, manual, election] }
      - { name: window, type: object, required: false, description: "start and end, written by collect" }
      - { name: documentCounts, type: map<documentType, integer>, required: false }
      - { name: failedSources, type: list<text>, required: false }
      - { name: stopReason, type: enum, required: true, default: none, allowed: [none, mcp-unavailable, no-new-documents, budget-too-small, monthly-limit, time-limit, rerun-refused] }
      - { name: callRecords, type: list<CallRecord>, required: true, default: [] }
      - { name: articles, type: list<ArticleOutcome>, required: true, default: [], description: "written by analyse; shape owned by U4: per article its type, status (published, skipped-for-cost, dropped), reason, specialists that answered and gate results" }
      - { name: jobs, type: list<JobEntry>, required: true, description: "one entry per job: name, started, finished, exit" }
    constraints:
      - contains no secret value
    relationships:
      - { to: CallRecord, cardinality: one-to-many, direction: RunLogRecord lists every CallRecord of the run }

  - name: CallJournal
    owner: RunLog
    description: "`call-journal.jsonl` in the run folder: one CallRecord per line, appended as each call settles (BR3.2)."
    attributes:
      - { name: lines, type: list<CallRecord>, required: true, constraints: "append-only; folded into RunLogRecord.callRecords at job end or next job start" }
      - { name: foldedUpTo, type: integer, required: true, default: 0, description: "line count already folded into run-log.json, so no record is counted twice" }
```

## Summary

- **PriceTable** and **ModelPrice** hold the list prices from the repository price file.
- **CallKindLimits** fixes the model, input cap and `max_tokens` for each of the five kinds of call (Q1).
- **RunBudget** holds the $4 ceiling, what is spent, and what is **reserved** for calls in flight. **Reservation** is the worst case held for one admitted call.
- **CallRecord** is one call or retry as sent and as billed.
- **RunLogRecord** is the content of `run-log.json`, read, extended and written back by each of the three jobs (Q4). Its `articles` part has a shape owned by U4; U1 carries it unchanged.
- **CallJournal** is `call-journal.jsonl`: every call is appended the moment it settles, so a cancelled or timed-out job keeps its spend on record (BR3.2).
