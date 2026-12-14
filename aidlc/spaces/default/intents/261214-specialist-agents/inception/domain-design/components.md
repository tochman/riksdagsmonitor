# Components: restart the newsroom with specialist agents

Upstream: `inception/requirements-analysis/requirements.md` (requirements), `codekb/riksdagsmonitor/architecture.md` (architecture, Newsroom Layer), `codekb/riksdagsmonitor/component-inventory.md` (component-inventory), and the team practices in `memory/team.md` (team-practices). Answers are cited as Q1 to Q7 from `domain-design-questions.md`; decisions as ADR-001 to ADR-008 from `decisions.md`.

The new pipeline is eleven building blocks of new code. Each block owns one step or one concern, and the blocks hand work to each other through files in the run folder (Q4). Today's download CLIs, aggregator, renderer, news index and gate checks are reused as existing modules. They appear below as external dependencies of the new blocks, and the small changes they need are listed at the end.

## Catalogue

```yaml
components:
  - name: BundleCollector
    summary: Collects one run's public data into the run folder without any AI call.
    behaviour: >
      Works out the run window (since the previous weekday run; Monday covers Friday to Sunday; a hand-started
      run takes a date). Wakes the Riksdag MCP server with up to 6 tries 20 seconds apart and, if it stays
      down, ends the run before any AI call with the reason in the run log. Downloads government bills,
      motions, committee reports and interpellations through the existing download CLI, one document set per
      type, plus votes on the window's committee reports, the calendar and IMF, SCB and Riksbank context. A
      failed context source is noted and does not stop the run. In election mode it also gathers the val.se
      result and seat changes and the government formation, and Riksdag documents from election day, as
      context for one election article. With no new documents in any type it stops the run with "no new
      documents". It sends nothing to the Claude API and reads no reader or member data.
    responsibilities:
      - Run window and election mode
      - Waking the MCP server and the no-data stop
      - The data bundle and one document set per document type
    depends_on:
      - component: RunLog
        interaction: records the window, document counts, failed context sources and any stop reason
        style: sync
    dependents:
      - component: RunCoordinator
        interaction: reads the bundle and document sets from the run folder
    external_dependencies:
      - name: Parliamentary Data Downloader (existing scripts/download-parliamentary-data/)
        kind: other
        purpose: downloads documents per type and writes manifests and document JSON
      - name: Economic and Agency Data Clients (existing imf-fetch, scb-fetch, riksbank-fetch, fetch-voting-records, fetch-calendar)
        kind: other
        purpose: context data for the specialists
      - name: riksdag-regering MCP server on Render
        kind: third-party-api
        purpose: Riksdag and government documents, votes and calendar
      - name: val.se
        kind: third-party-api
        purpose: election result and seat changes (election mode only)
    entities:
      - name: DataBundle
        identifier: bundleId
        attributes: [bundleId, runDate, windowStart, windowEnd, electionMode, documentCounts, contextSources, failedSources]
      - name: DocumentSet
        identifier: documentSetId
        attributes: [documentSetId, documentType, dokIds, manifestPath, documentCount]

  - name: RunCoordinator
    summary: Plans a run and takes each article end to end within the budget.
    behaviour: >
      Orders the document types with new documents by count, most first, ties alphabetical by type. In
      election mode it plans one election article instead. For each article in turn it asks BudgetGuard
      whether the article's worst case still fits; if not, that type and all later ones are skipped for cost.
      An article runs end to end before the next starts: the specialists in parallel, the Opus article, the
      gate, one repair attempt on gate failure or a failed Opus call, then the Swedish translation with one
      repair attempt. An article whose specialists all failed, or that fails the gate or translation twice,
      is dropped with its reason. When BudgetGuard reports the monthly limit reached, the run makes no
      further call and keeps the articles already finished. It records every outcome in the run log.
    responsibilities:
      - The article order and the skip-for-cost decision
      - Running one article end to end, including the repair attempts
      - Each article's outcome (published, skipped for cost, dropped) and its reason
    depends_on:
      - component: BundleCollector
        interaction: reads the bundle and document sets from the run folder
        style: async
      - component: BudgetGuard
        interaction: asks whether an article's worst case fits before starting it
        style: sync
      - component: SpecialistRunner
        interaction: runs the article's specialists in parallel
        style: sync
      - component: ArticleWriter
        interaction: writes the English article from the handoffs, and repairs it once
        style: sync
      - component: ArticleGate
        interaction: checks the English article
        style: sync
      - component: ArticleTranslator
        interaction: writes and checks the Swedish article
        style: sync
      - component: RunLog
        interaction: records outcomes, gate results and which specialists answered
        style: sync
    dependents:
      - component: ArticlePublisher
        interaction: reads which articles publish from the run folder
    external_dependencies: []
    entities:
      - name: RunPlan
        identifier: runId
        attributes: [runId, runDate, electionMode, articleOrder]
        references:
          - entity: DataBundle
            owned_by: BundleCollector
            relationship: each run plan is made from one data bundle
      - name: ArticleOutcome
        identifier: articleId
        attributes: [articleId, documentType, status, reason, specialistsAnswered]
        references:
          - entity: ArticleDraft
            owned_by: ArticleWriter
            relationship: an outcome names the English article it is about, when one was written
          - entity: SwedishArticle
            owned_by: ArticleTranslator
            relationship: a published outcome names its Swedish article

  - name: SpecialistRunner
    summary: Runs any specialist role on its slice of the bundle and returns a checked handoff.
    behaviour: >
      Loads a role definition (its short guide and the bundle parts it reads), builds the request from only
      those parts with the shared bundle part marked for prompt caching, and calls Claude Sonnet 5.5 through
      ClaudeGateway. Checks the answer against the shared handoff schema (findings, evidence with document
      references and links, confidence, open questions). A call failure, an empty answer or an invalid
      handoff is returned as a failed specialist, never thrown past the coordinator. Five roles run every
      time; the election role is one more definition, used only in election mode.
    responsibilities:
      - Role definitions and the bundle slice each role reads
      - The shared handoff schema and its check
    depends_on:
      - component: ClaudeGateway
        interaction: sends the specialist request
        style: sync
    dependents:
      - component: RunCoordinator
        interaction: runs the article's specialists in parallel
    external_dependencies: []
    entities:
      - name: RoleDefinition
        identifier: roleId
        attributes: [roleId, guidePath, bundleParts, model, maxTokens, electionOnly]
      - name: Handoff
        identifier: handoffId
        attributes: [handoffId, articleId, roleId, status, findings, evidence, confidence, openQuestions]
        references:
          - entity: DocumentSet
            owned_by: BundleCollector
            relationship: each handoff analyses one document set

  - name: ArticleWriter
    summary: Writes the English article from the handoffs with Claude Opus 5.5.
    behaviour: >
      Sends the successful handoffs to Claude Opus 5.5 and writes the article's files into the type's run
      folder, only files the aggregation order names, with the six parts (executive brief, why it matters,
      key findings, notes on the top 3 to 5 documents, what to watch, risks) and the specialists' evidence
      cited. Missing specialists are not mentioned in the article. On a repair it sends the gate's failures
      back once with the draft.
    responsibilities:
      - The English article content and its files in the run folder
      - The one repair attempt from gate failures
    depends_on:
      - component: ClaudeGateway
        interaction: sends the orchestrator request
        style: sync
    dependents:
      - component: RunCoordinator
        interaction: writes the English article from the handoffs, and repairs it once
    external_dependencies: []
    entities:
      - name: ArticleDraft
        identifier: articleId
        attributes: [articleId, documentType, files, attempt]
        references:
          - entity: Handoff
            owned_by: SpecialistRunner
            relationship: each article is written from the handoffs of its specialists

  - name: ArticleGate
    summary: Checks an English article with the four existing checks.
    behaviour: >
      Runs exactly four checks as library calls: no stubs, the executive brief's structure, validate-article,
      and English-only text. Returns every failure line so the writer can repair. Does not use the old
      23-file artifact rule.
    responsibilities:
      - The pass or fail of an English article and its failure lines
    depends_on: []
    dependents:
      - component: RunCoordinator
        interaction: checks the English article
    external_dependencies:
      - name: Analysis Gate checks (existing scripts/agentic/gate-checks/no-stubs.ts, executive-brief.ts, executive-brief-h1.ts)
        kind: other
        purpose: stub and executive brief checks
      - name: Content Validators (existing scripts/validators/article/)
        kind: other
        purpose: validate-article
      - name: Language check (existing scripts/check-analysis-language.ts)
        kind: other
        purpose: English-only text
    entities:
      - name: GateResult
        identifier: gateResultId
        attributes: [gateResultId, articleId, attempt, passed, failures]
        references:
          - entity: ArticleDraft
            owned_by: ArticleWriter
            relationship: each gate result checks one attempt of one article

  - name: ArticleTranslator
    summary: Translates a whole English article into Swedish with Claude Sonnet 5.5.
    behaviour: >
      Sends the whole assembled English article to Claude Sonnet 5.5 in one direct call with no agent loop
      and writes `article.sv.md`. Runs ArticleTranslationValidator on it; on a failed call or a failed check
      it repairs once with the mismatches, then reports the article as failed. Writes English and Swedish
      only.
    responsibilities:
      - The Swedish article file and its one repair attempt
    depends_on:
      - component: ClaudeGateway
        interaction: sends the translation request
        style: sync
      - component: ArticleTranslationValidator
        interaction: checks the Swedish article against the English one
        style: sync
    dependents:
      - component: RunCoordinator
        interaction: writes and checks the Swedish article
    external_dependencies: []
    entities:
      - name: SwedishArticle
        identifier: articleId
        attributes: [articleId, path, attempt]
        references:
          - entity: ArticleDraft
            owned_by: ArticleWriter
            relationship: each Swedish article translates one English article

  - name: ArticleTranslationValidator
    summary: Checks that a Swedish article matches its English source in structure and facts.
    behaviour: >
      Compares the Swedish and English articles: the same headings in the same order, the same links, the
      same document references (dok_id) and the same figures. Lists every mismatch. Also usable as a CLI
      beside the existing executive-brief translation validator.
    responsibilities:
      - The structural and factual match between the two language versions
    depends_on: []
    dependents:
      - component: ArticleTranslator
        interaction: checks the Swedish article against the English one
    external_dependencies: []
    entities:
      - name: TranslationCheckResult
        identifier: checkId
        attributes: [checkId, articleId, passed, mismatches]
        references:
          - entity: SwedishArticle
            owned_by: ArticleTranslator
            relationship: each check result checks one Swedish article

  - name: ClaudeGateway
    summary: The single way any part of the pipeline calls the Claude Messages API.
    behaviour: >
      Wraps @anthropic-ai/sdk. Every call has a model, a max_tokens limit, a timeout and prompt-caching
      markers for shared parts. Before sending, it asks BudgetGuard to admit the call's worst case; after a
      reply it reports the usage. Retries rate-limit, overloaded and server errors at most twice with capped
      backoff and jitter, each retry admitted and recorded like a call. A spend-limit refusal from the API is
      reported to BudgetGuard as the monthly limit reached. The API key comes only from the environment; it
      is never logged.
    responsibilities:
      - Timeouts, retries and prompt caching for Claude calls
      - Admission and usage reporting for every call
    depends_on:
      - component: BudgetGuard
        interaction: admits each call's worst case and records its usage
        style: sync
    dependents:
      - component: SpecialistRunner
        interaction: sends the specialist request
      - component: ArticleWriter
        interaction: sends the orchestrator request
      - component: ArticleTranslator
        interaction: sends the translation request
    external_dependencies:
      - name: Claude Messages API (@anthropic-ai/sdk)
        kind: third-party-api
        purpose: Sonnet 5.5 and Opus 5.5 requests
    entities: []

  - name: BudgetGuard
    summary: Holds the run's $4 budget, the prices and the record of every call.
    behaviour: >
      Holds the price per model for input, output, cache-write and cache-read tokens. Admits a call only if
      the spent amount plus the call's worst case (its full max_tokens of output at list price) stays at or
      under $4.00; otherwise refuses it. Answers whether an article's worst case still fits. Records every
      call's tokens and estimated cost per agent, labelled as an estimate. Once the monthly limit is
      reported, it refuses every further call of the run.
    responsibilities:
      - The $4 ceiling per run and the monthly-limit stop
      - Prices and the per-call cost record
    depends_on: []
    dependents:
      - component: ClaudeGateway
        interaction: admits each call's worst case and records its usage
      - component: RunCoordinator
        interaction: asks whether an article's worst case fits before starting it
    external_dependencies: []
    entities:
      - name: RunBudget
        identifier: runId
        attributes: [runId, ceilingUsd, spentUsd, monthlyLimitReached, priceTable]
      - name: CallRecord
        identifier: callId
        attributes: [callId, articleId, agent, model, inputTokens, outputTokens, cacheWriteTokens, cacheReadTokens, estimatedCostUsd, retries]

  - name: RunLog
    summary: Writes the run log every run leaves, including a stopped one.
    behaviour: >
      Writes `run-log.json` in the run folder: the window, the document counts per type, every call record,
      which specialists answered per article, the gate results, each article's outcome and reason, and any
      stop reason. Writes on every exit path, so a run that stopped early still has a log. Never writes the
      API key or any secret.
    responsibilities:
      - The run log file and its content
    depends_on: []
    dependents:
      - component: BundleCollector
        interaction: records the window, document counts, failed context sources and any stop reason
      - component: RunCoordinator
        interaction: records outcomes, gate results and which specialists answered
      - component: ArticlePublisher
        interaction: reads the run log for the pull request summary
    external_dependencies: []
    entities:
      - name: RunLog
        identifier: runId
        attributes: [runId, window, documentCounts, callRecords, specialistsAnswered, gateResults, outcomes, stopReason]
        references:
          - entity: CallRecord
            owned_by: BudgetGuard
            relationship: the run log lists every call record of the run
          - entity: ArticleOutcome
            owned_by: RunCoordinator
            relationship: the run log lists every article outcome of the run

  - name: ArticlePublisher
    summary: Turns the run's published articles into one pull request with a cost summary.
    behaviour: >
      Reads which articles publish, assembles each with the existing aggregator (limited to its order list),
      renders the English and Swedish pages with the existing renderer, updates the news index, writes the
      pull request summary (tokens and cost per agent and in total, which specialists answered, types skipped
      for cost and articles dropped with reasons) and opens one pull request for the run. With no article to
      publish it opens none. It is the only part that writes to the repository; nothing merges without the
      maintainer.
    responsibilities:
      - The one pull request per run and its summary
      - Assembling and rendering the published articles
    depends_on:
      - component: RunCoordinator
        interaction: reads which articles publish from the run folder
        style: async
      - component: RunLog
        interaction: reads the run log for the pull request summary
        style: async
    dependents: []
    external_dependencies:
      - name: Article Aggregator and Renderer (existing scripts/aggregate-analysis.ts, scripts/render-articles.ts, scripts/render-lib/)
        kind: other
        purpose: article.md assembly and the English and Swedish pages
      - name: Site Index Generators (existing scripts/generate-news-indexes.ts)
        kind: other
        purpose: the news index
      - name: GitHub pull requests (gh CLI)
        kind: third-party-api
        purpose: the run's pull request
    entities:
      - name: PullRequestSummary
        identifier: runId
        attributes: [runId, costPerAgent, totalCost, specialistsAnswered, skippedTypes, droppedArticles]
        references:
          - entity: RunLog
            owned_by: RunLog
            relationship: each summary is made from one run log
```

## Component Diagram

```mermaid
flowchart LR
  BC[BundleCollector]
  RC[RunCoordinator]
  SR[SpecialistRunner]
  AW[ArticleWriter]
  AG[ArticleGate]
  AT[ArticleTranslator]
  ATV[ArticleTranslationValidator]
  CG[ClaudeGateway]
  BG[BudgetGuard]
  RL[RunLog]
  AP[ArticlePublisher]

  BC -->|"records window and stops"| RL
  RC -->|"reads bundle (files)"| BC
  RC -->|"does the article fit"| BG
  RC -->|"run specialists"| SR
  RC -->|"write and repair article"| AW
  RC -->|"check article"| AG
  RC -->|"translate article"| AT
  RC -->|"record outcomes"| RL
  SR -->|"specialist call"| CG
  AW -->|"Opus call"| CG
  AT -->|"translation call"| CG
  AT -->|"check translation"| ATV
  CG -->|"admit and record call"| BG
  AP -->|"reads outcomes (files)"| RC
  AP -->|"reads run log (files)"| RL
```

<!-- Text fallback: BundleCollector records the window and any stop in RunLog. RunCoordinator reads the bundle from BundleCollector's files, asks BudgetGuard whether an article fits, runs SpecialistRunner, ArticleWriter, ArticleGate and ArticleTranslator for each article in turn, and records outcomes in RunLog. SpecialistRunner, ArticleWriter and ArticleTranslator call Claude only through ClaudeGateway, which admits and records every call with BudgetGuard. ArticleTranslator checks its output with ArticleTranslationValidator. ArticlePublisher reads the outcomes and the run log from the files and opens the pull request. -->

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| BundleCollector | Collects one run's public data, no AI | RunLog | RunCoordinator | DataBundle, DocumentSet |
| RunCoordinator | Plans the run, takes each article end to end within budget | BundleCollector, BudgetGuard, SpecialistRunner, ArticleWriter, ArticleGate, ArticleTranslator, RunLog | ArticlePublisher | RunPlan, ArticleOutcome |
| SpecialistRunner | Runs any role on its bundle slice, checks the handoff | ClaudeGateway | RunCoordinator | RoleDefinition, Handoff |
| ArticleWriter | Writes and repairs the English article (Opus) | ClaudeGateway | RunCoordinator | ArticleDraft |
| ArticleGate | Four existing checks on the English article | none | RunCoordinator | GateResult |
| ArticleTranslator | Whole-article Swedish translation (Sonnet) | ClaudeGateway, ArticleTranslationValidator | RunCoordinator | SwedishArticle |
| ArticleTranslationValidator | Swedish matches English in headings, links, references, figures | none | ArticleTranslator | TranslationCheckResult |
| ClaudeGateway | The only way to call Claude: timeouts, retries, caching | BudgetGuard | SpecialistRunner, ArticleWriter, ArticleTranslator | none |
| BudgetGuard | $4 ceiling, prices, call records, monthly-limit stop | none | ClaudeGateway, RunCoordinator | RunBudget, CallRecord |
| RunLog | `run-log.json` on every exit path | none | BundleCollector, RunCoordinator, ArticlePublisher | RunLog |
| ArticlePublisher | One pull request per run with the cost summary | RunCoordinator, RunLog | none | PullRequestSummary |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| DataBundle | BundleCollector | bundleId | runDate, windowStart, windowEnd, electionMode, documentCounts, contextSources, failedSources | none |
| DocumentSet | BundleCollector | documentSetId | documentType, dokIds, manifestPath, documentCount | none |
| RunPlan | RunCoordinator | runId | runDate, electionMode, articleOrder | DataBundle |
| ArticleOutcome | RunCoordinator | articleId | documentType, status, reason, specialistsAnswered | ArticleDraft, SwedishArticle |
| RoleDefinition | SpecialistRunner | roleId | guidePath, bundleParts, model, maxTokens, electionOnly | none |
| Handoff | SpecialistRunner | handoffId | articleId, roleId, status, findings, evidence, confidence, openQuestions | DocumentSet |
| ArticleDraft | ArticleWriter | articleId | documentType, files, attempt | Handoff |
| GateResult | ArticleGate | gateResultId | articleId, attempt, passed, failures | ArticleDraft |
| SwedishArticle | ArticleTranslator | articleId | path, attempt | ArticleDraft |
| TranslationCheckResult | ArticleTranslationValidator | checkId | articleId, passed, mismatches | SwedishArticle |
| RunBudget | BudgetGuard | runId | ceilingUsd, spentUsd, monthlyLimitReached, priceTable | none |
| CallRecord | BudgetGuard | callId | articleId, agent, model, inputTokens, outputTokens, cacheWriteTokens, cacheReadTokens, estimatedCostUsd, retries | none |
| RunLog | RunLog | runId | window, documentCounts, callRecords, specialistsAnswered, gateResults, outcomes, stopReason | CallRecord, ArticleOutcome |
| PullRequestSummary | ArticlePublisher | runId | costPerAgent, totalCost, specialistsAnswered, skippedTypes, droppedArticles | RunLog |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| BundleCollector | Parliamentary Data Downloader (existing) | other | Documents per type, manifests, document JSON |
| BundleCollector | Economic and Agency Data Clients (existing) | other | Votes, calendar, IMF, SCB and Riksbank context |
| BundleCollector | riksdag-regering MCP server on Render | third-party-api | Riksdag and government data |
| BundleCollector | val.se | third-party-api | Election result and seats (election mode) |
| ArticleGate | Analysis Gate checks (existing no-stubs, executive-brief, executive-brief-h1) | other | Stub and brief checks |
| ArticleGate | Content Validators (existing validators/article) | other | validate-article |
| ArticleGate | Language check (existing check-analysis-language) | other | English-only text |
| ClaudeGateway | Claude Messages API (@anthropic-ai/sdk) | third-party-api | Sonnet 5.5 and Opus 5.5 |
| ArticlePublisher | Article Aggregator and Renderer (existing) | other | article.md and the EN and SV pages |
| ArticlePublisher | Site Index Generators (existing) | other | News index |
| ArticlePublisher | GitHub pull requests (gh CLI) | third-party-api | The run's pull request |

## Changes to Existing Components

These are not new building blocks; the new ones need them changed.

| Existing component (component-inventory) | Change | Why |
|---|---|---|
| Article Aggregator and Renderer: `aggregator/aggregate.ts` | Publish only the files in `AGGREGATION_ORDER`; stop appending every other root `.md` | FR5.3; architecture, What gets published |
| Article Aggregator and Renderer: `render-articles.ts` and `render-lib/article.ts` | Use `article.sv.md` as the Swedish body when it exists and drop the "rest is in English" note on that page | FR6.2; ADR-007 |
| `scripts/validate-file-ownership.ts` | Allow `article.sv.md` in a run folder | FR6.1; ADR-007 |
| Agentic Newsroom Workflows: the 13 scheduled `news-*.md` and `.lock.yml` | Remove the `schedule:` triggers; keep the files | FR8.4; C-12 |
| Analysis Gate (`scripts/agentic/`) | No change; the old 23-file gate stays for the old workflows | ADR-006 |

## Rationale

| Component | Why it is its own building block |
|---|---|
| BundleCollector | Distinct concern and lifecycle: no AI, talks to external data sources, can run and fail on its own before any spend (FR1) |
| RunCoordinator | Owns the run's decisions (order, skip for cost, drop, repair) that span all the AI steps; keeps those rules in one place (FR4.3, FR5.2, FR6.5; ADR-002) |
| SpecialistRunner | One generic runner keeps the five roles and the election role alike; roles change as data, not code (FR2; ADR-005) |
| ArticleWriter | Distinct model, prompt and output (Opus, the article files) and the repair loop (FR3, FR5.2) |
| ArticleGate | A pure check with no AI and no writes; reuses existing checks and is testable in isolation (FR5.1; ADR-006) |
| ArticleTranslator | Distinct step with its own model, output file and repair (FR6.1, FR6.5) |
| ArticleTranslationValidator | A pure check usable from the translator and as a CLI, beside the existing brief validator (FR6.3; ADR-007) |
| ClaudeGateway | Isolates the third-party API (adapter); the only place for timeouts, retries, caching and the API key (NFR3, FR4.4; ADR-003) |
| BudgetGuard | The cost rule must hold for every call, including retries and repairs; one owner makes it impossible to bypass (FR4.1, FR4.2, FR4.5, FR4.6; ADR-003) |
| RunLog | Written on every exit path by three different steps; one owner keeps one format (FR10.1) |
| ArticlePublisher | The only part with write access to the repository; a separate job with its own permissions (FR7.3; ADR-004) |

**Alternatives Rejected** (see ADR-001): one orchestrator module doing coordination, budget and Claude calls together (hard to test, the cost rule can be bypassed by a new call site); and one module per specialist (six near-identical modules; ADR-005).
