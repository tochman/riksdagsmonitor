# Components: Riksdagsmonitor domain model (as built)

This is the domain model of Riksdagsmonitor **as it is today**, checked against the code at commit `7013442c` (FR8). It describes the existing system and is not a design for new code. It is the reference that later work, starting with the redesign, plans against.

Choices from `domain-design-questions.md`:

- **DD-Q1 = A:** 12 domain components grouped into three areas: the data side, the AI newsroom and the public site. Each maps to the code-knowledge-base components it covers.
- **DD-Q2 = A:** build and governance tooling is left out of the catalogue and listed under "Supporting, not modelled".
- **DD-Q3 = B:** the model is strictly as-built. This round's documentation deliverables (FR9–FR12) are outside it (see "Outside the model").
- **DD-Q4 = A:** the documentation changes run in a Code Generation step added after this stage (OQ1).

**How to read the evidence.** Every entity names the code element it was checked against (FR8.2). "**not typed in code**" means the concept exists in behaviour but has no declared type. "**documentation only**" means the concept is described in documents but was not found in code. The model presents neither as a typed, implemented concept.

## Component Catalogue

```yaml
components:
  # ── Data side ────────────────────────────────────────────────
  - name: RiksdagDataAcquisition
    summary: Fetches parliamentary documents, votes, speeches and calendar events from the riksdag-regering MCP server and stores the day's data.
    behaviour: >
      Calls the riksdag-regering MCP server over JSON-RPC 2.0 with session handling, retry, timeout and error
      classification (scripts/mcp-client/). Normalises the raw doktyp code to a readable type
      (scripts/mcp-client/document-types.ts). Writes documents under analysis/daily/<date>/<subfolder>/documents/
      with a data-download manifest. A failed or timed-out call is queued in data/mcp-retry-queue.json and the
      remaining calls continue (scripts/parliamentary-data/mcp-retry-queue/persistence.ts). Applies full-text
      thresholds and converts PDFs. Read-only towards the Riksdag; holds no credentials beyond the discovered gateway auth.
    responsibilities:
      - MCP transport, session, retry and error envelope
      - Document-type normalisation and dok_id identity
      - Persisting the day's parliamentary data and its manifest
      - The retry queue for failed calls
    depends_on: []
    dependents:
      - component: NewsroomOrchestration
        interaction: each newsroom run downloads the day's parliamentary data before analysis
    external_dependencies:
      - name: riksdag-regering MCP server
        kind: third-party-api
        purpose: source of documents, votes, speeches, members and calendar
      - name: analysis/daily/ and data/ folders (git-tracked files)
        kind: object-store
        purpose: persisted downloads, manifest and retry queue
    entities:
      - name: ParliamentaryDocument
        identifier: dok_id
        attributes: [doktyp, type, subtype, titel, rubrik, organ, datum, summary]
      # Vote, Speech and CalendarEvent: the MCP methods return untyped records
      # (MCPSearchResult<T = Record<string, unknown>> in scripts/types/mcp.ts), so their
      # attribute lists are inferred from the tool names and usage, not checked (finding F1).
      - name: Vote
        identifier: rel_dok_id + vote point (not typed in code)
        attributes: [party, outcome, counts]   # inferred, not checked
        references:
          - entity: ParliamentaryDocument
            owned_by: RiksdagDataAcquisition
            relationship: each vote concerns one document
      - name: Speech
        identifier: none typed in code (searchSpeeches returns untyped records)
        attributes: [speaker, party, date, text]   # inferred, not checked
      - name: CalendarEvent
        identifier: none typed in code (fetchCalendarEvents returns untyped records)
        attributes: [date, organ, title]   # inferred, not checked
      - name: DataDownloadManifest
        identifier: date + subfolder
        attributes: [documentCount, coverage, sources]
      - name: RetryQueueEntry
        identifier: tool + arguments
        attributes: [attempts, lastError, queuedAt]

  - name: EconomicContextProvision
    summary: Collects economic, fiscal, agency, polling and audit context for the agent to cite, and the time horizon for each article type.
    behaviour: >
      Before a newsroom run, fetches IMF data into data/imf-context.json or writes data/imf-unavailable.flag when
      IMF cannot be reached (scripts/imf-fetch.ts, scripts/check-imf-connectivity.ts). Adds World Bank, SCB,
      Riksbank, Statskontoret, polling, Lagrådet and Riksrevisionen follow-up context. Computes the horizon context
      for an article type and date (days to election, session phase, WEO vintage) from the article-type registry
      (scripts/horizon-context.ts).
    responsibilities:
      - Economic and agency context files for each run
      - IMF availability signalling
      - Horizon context per article type and date
    depends_on:
      - component: AnalysisKnowledgeBase
        interaction: reads the article-type registry (horizon, lookback, IMF policy) to build horizon context
        style: sync
    dependents:
      - component: NewsroomOrchestration
        interaction: each run gathers context before analysis
    external_dependencies:
      - name: IMF, World Bank, SCB, Riksbank, Statskontoret, polling sites, Lagrådet, riksdagen.se
        kind: third-party-api
        purpose: economic, fiscal, agency, polling and audit data
    entities:
      - name: EconomicIndicator
        identifier: source + indicator code + period
        attributes: [value, unit, country, vintage]
      - name: ContextSnapshot
        identifier: file path (e.g. data/imf-context.json)
        attributes: [source, fetchedAt, available]
      - name: HorizonContext
        identifier: article type id + article date
        attributes: [daysToElection, cycleAnchor, sessionPhase, weoVintage]
        references:
          - entity: ArticleType
            owned_by: AnalysisKnowledgeBase
            relationship: each horizon context is computed for one article type

  - name: CiaDataSync
    summary: Refreshes the CIA CSV exports and production statistics every night and bakes headline statistics into the homepages.
    behaviour: >
      Every day at 03:30 UTC, update-cia-csv-data.yml downloads the Hack23/cia exports into cia-data/, validates
      them and opens one pull request only when git detects changes (steps "diff" and create-pull-request,
      lines 401–418). Syncs and validates CIA schemas (scripts/sync-cia-schemas.ts,
      scripts/validate-against-cia-schemas.ts). At deploy, bakes headline statistics from production-stats.json into
      the homepage HTML (scripts/bake-stats-html.ts, bakeStatsHtml).
    responsibilities:
      - Nightly CIA CSV refresh and its pull request
      - CIA schema sync and validation
      - Production statistics and baking them into pages
    depends_on: []
    dependents:
      - component: CiaDataLibrary
        interaction: reads the CSV exports at runtime
      - component: DashboardExperience
        interaction: receives baked hero statistics in the page HTML at deploy
    external_dependencies:
      - name: Hack23/cia on GitHub
        kind: third-party-api
        purpose: source of the CSV exports and schemas
      - name: cia-data/ folder (served same-origin)
        kind: object-store
        purpose: the published CSV files
    entities:
      - name: CiaCsvExport
        identifier: path under cia-data/
        attributes: [subsystem, columns, rowCount]
      - name: ProductionStatistics
        identifier: cia-data/production-stats.json
        attributes: [statKey, value, updatedAt]
      - name: CiaSchema
        identifier: schema name under schemas/cia/
        attributes: [version, fields]

  # ── AI newsroom ──────────────────────────────────────────────
  - name: AnalysisKnowledgeBase
    summary: Holds the article-type registry, the analysts' methodologies and templates, the store of analysis artifacts per run, and the priority intelligence requirements carried between runs.
    behaviour: >
      analysis/article-types.json is the registry of 13 article types (horizon, lookback, word floor, IMF policy,
      workflow), validated by schemas/article-types.schema.json. It is loaded through
      scripts/render-lib/article-types.ts (loadArticleTypesRegistry, getById, getBySubfolder) by the aggregator,
      the renderer's head metadata, the news-index slug helper, the RSS feed, the sitemap news scanner and the
      article validator's required-artifacts rule, and directly by horizon-context.ts and
      generate-article-types-doc.ts. The registry's own description field still says that wiring is planned; that
      text is out of date (finding F3). Runs write artifacts under
      analysis/daily/<date>/<subfolder>/. PIRs are rolled forward between runs with status open, answered,
      superseded, deferred or cancelled (scripts/roll-forward-pirs/, schemas/pir-status.schema.json).
    responsibilities:
      - Article-type registry
      - Methodology and template library
      - Store of analysis runs and their artifacts
      - Priority intelligence requirement roll-forward
    depends_on: []
    dependents:
      - component: EconomicContextProvision
        interaction: article-type registry for horizon context
      - component: AnalysisGate
        interaction: reads a run's artifacts to validate them
      - component: ArticlePublishing
        interaction: reads gated artifacts to aggregate the article
      - component: ContentValidation
        interaction: reads methodologies to check that articles reflect them
      - component: NewsroomOrchestration
        interaction: the agent reads methodologies and templates and writes artifacts
    external_dependencies:
      - name: analysis/ folder (git-tracked files)
        kind: object-store
        purpose: registry, methodologies, templates and generated artifacts
    entities:
      - name: ArticleType
        identifier: id
        attributes: [horizon, lookback, wordFloor, imfPolicy, workflow]
      - name: AnalysisRun
        identifier: date + subfolder
        attributes: [cycle, articleType, tier]
        references:
          - entity: ArticleType
            owned_by: AnalysisKnowledgeBase
            relationship: each run produces analysis for one article type (or a Tier-C aggregate)
      - name: AnalysisArtifact
        identifier: run + filename
        attributes: [family, content, pass]
        # No reference to ArtifactDefinition: AnalysisGate matches a run's files to its own
        # inventory by filename. The store holds no link to the gate (see AnalysisGate behaviour).
      - name: PriorityIntelligenceRequirement
        identifier: pir_id
        attributes: [statement, trigger, status, confidence, answer_summary, inherits_from, evidence_refs, horizon]
        references:
          - entity: AnalysisRun
            owned_by: AnalysisKnowledgeBase
            relationship: each PIR status file belongs to one run and inherits from an earlier one
      - name: Methodology
        identifier: filename under analysis/methodologies/
        attributes: [topic, rules]

  - name: AnalysisGate
    summary: Blocks article generation unless a run's analysis artifacts pass every check.
    behaviour: >
      scripts/agentic/analysis-gate.ts runs 22 checks in gate-checks/: artifact existence (9 artifacts for a
      single-type run, 14 for Tier-C), per-document coverage, no stubs (TODO:, AI_MUST_REPLACE, [REQUIRED] fail the
      run), evidence citations (each claim cites a dok_id, a named actor, a vote count or a primary-source URL),
      Mermaid validity, Pass-2 evidence, Family C and D structure, PIR status and Statskontoret evidence. Any failed
      check fails the run and no article is generated. The gate matches a run's artifact files to its
      ArtifactDefinition inventory by filename, inside the gate; the knowledge base holds no reference back.
      The inventory fills families A to D (FAMILY_A_ARTIFACTS to FAMILY_D_ARTIFACTS). Family E exists only as a
      value of the ArtifactFamily type, with no artifacts, so the documentation's A to D matches the data
      (finding F4).
    responsibilities:
      - The inventory of required artifacts
      - Running the gate checks and returning one verdict per run
    depends_on:
      - component: AnalysisKnowledgeBase
        interaction: reads the run's artifacts and PIR status
        style: sync
    dependents:
      - component: NewsroomOrchestration
        interaction: each run calls the gate before generating the article
    external_dependencies: []
    entities:
      - name: ArtifactDefinition
        identifier: filename
        attributes: [family, description, requiresMermaid, requiresPass2]
      - name: GateValidationResult
        identifier: run (date + subfolder)
        attributes: [passed, failureCount, checks]
        references:
          - entity: AnalysisRun
            owned_by: AnalysisKnowledgeBase
            relationship: each gate result judges one run
      - name: GateCheckResult
        identifier: checkId (+ artifact)
        attributes: [passed, message, artifact]

  - name: ArticlePublishing
    summary: Turns a gated run into one article and renders it to sanitised static HTML in 14 languages.
    behaviour: >
      scripts/aggregate-analysis.ts builds one article.md per run from the gated artifacts, ordered by
      scripts/render-lib/aggregator/order.ts with SEO metadata, JSON-LD, FAQ, a reader guide and a sources appendix.
      scripts/render-articles.ts renders it to news/<date>-<slug>-<lang>.html through a custom sanitise schema
      (scripts/render-lib/markdown/), with right-to-left layout for ar and he. Also owns the article metadata backfills.
    responsibilities:
      - Article aggregation from artifacts
      - Rendering and sanitising HTML per language
      - Article metadata and SEO
    depends_on:
      - component: AnalysisKnowledgeBase
        interaction: reads the gated artifacts and the article-type ordering
        style: sync
    dependents:
      - component: ContentValidation
        interaction: validates the rendered articles and their translations
      - component: SiteIndexing
        interaction: reads article metadata to build indexes, feeds and sitemaps
      - component: NewsroomOrchestration
        interaction: each run aggregates and renders its article after the gate passes
    external_dependencies:
      - name: unified, remark, rehype, Mermaid (vendored)
        kind: other
        purpose: Markdown-to-HTML rendering and diagrams
      - name: news/ folder (git-tracked files)
        kind: object-store
        purpose: the published article HTML
    entities:
      - name: Article
        identifier: date + slug
        attributes: [articleType, metadata, qualityAssessment, urgency]
        references:
          - entity: AnalysisRun
            owned_by: AnalysisKnowledgeBase
            relationship: each article is aggregated from one run
          - entity: ArticleType
            owned_by: AnalysisKnowledgeBase
            relationship: each article is of one type
      - name: ArticleLanguageVariant
        identifier: filename (news/<date>-<slug>-<lang>.html)
        attributes: [lang, html, slug]

  - name: ContentValidation
    summary: Checks published content for structure, translation parity, Mermaid validity, headline quality and methodology reflection, and blocks publication on failure.
    behaviour: >
      scripts/validators/ (46 files) and scripts/validate-*.ts. A missing or partial translation of a news article
      or executive brief blocks publication (news-translations, executive-brief-translations). Also checks article
      structure, language, headline quality, file ownership, methodology reflection, MCP reliability and quality
      scores, and repairs Mermaid diagrams.
    responsibilities:
      - Translation parity across the 14 languages
      - Article structure and quality checks
      - Mermaid validation and repair
    depends_on:
      - component: ArticlePublishing
        interaction: validates rendered articles and their language variants
        style: sync
      - component: AnalysisKnowledgeBase
        interaction: checks articles against methodologies
        style: sync
    dependents:
      - component: NewsroomOrchestration
        interaction: runs validators before the run's pull request is opened
    external_dependencies: []
    entities:
      - name: ValidationReport
        identifier: validator + target file
        attributes: [passed, issues, severity]
        references:
          - entity: ArticleLanguageVariant
            owned_by: ArticlePublishing
            relationship: each report judges one rendered file

  - name: SiteIndexing
    summary: Regenerates the news index, RSS feeds, sitemaps, political-intelligence pages and shared page chrome in the prebuild chain.
    behaviour: >
      The prebuild chain runs generate-news-indexes, generate-rss, generate-sitemap, generate-sitemap-html,
      generate-political-intelligence, normalize-static-html-chrome and fix-hreflang. It writes hreflang alternates
      and JSON-LD, and rewrites shared header and footer markup across all static HTML.
    responsibilities:
      - News indexes per language
      - RSS feeds and sitemaps with hreflang alternates
      - Political-intelligence pages
      - Shared chrome across static pages
    depends_on:
      - component: ArticlePublishing
        interaction: reads article metadata and language variants
        style: async
      - component: DashboardExperience
        interaction: rewrites the shared chrome of the static page shells
        style: async
    dependents: []
    external_dependencies: []
    entities:
      - name: NewsIndex
        identifier: language
        attributes: [entries, generatedAt]
        references:
          - entity: Article
            owned_by: ArticlePublishing
            relationship: each index lists many articles
      - name: Feed
        identifier: language (RSS)
        attributes: [items]
      - name: Sitemap
        identifier: file (sitemap.xml or sitemap page per language)
        attributes: [urls, alternates]
      - name: PoliticalIntelligencePage
        identifier: path + language
        attributes: [sections]

  - name: NewsroomOrchestration
    summary: Runs the 14 scheduled agentic workflows that produce analysis and articles and propose them as one pull request per run. Paused on purpose.
    behaviour: >
      .github/workflows/news-*.md (14 sources: 13 article-type workflows matching the 13 registry entries, plus
      news-translate; compiled to news-*.lock.yml by gh-aw) run Claude through
      .github/prompts/00 to 07. Each run downloads data, gathers context, writes artifacts, passes the gate,
      aggregates and renders the article, validates it, and opens one pull request through safe outputs on a news/*
      branch. When the agent cannot open the pull request, news-pat-pr-fallback.yml opens it. All 14 schedules are
      paused on purpose (PD-Q9); the last content was committed on 2026-06-13.
    responsibilities:
      - Scheduling and running newsroom workflows per article type
      - Sequencing a run end to end
      - Proposing each run's output as one pull request
    depends_on:
      - component: RiksdagDataAcquisition
        interaction: downloads the day's parliamentary data
        style: sync
      - component: EconomicContextProvision
        interaction: gathers economic and horizon context
        style: sync
      - component: AnalysisKnowledgeBase
        interaction: the agent reads methodologies and templates and writes artifacts
        style: sync
      - component: AnalysisGate
        interaction: blocks the run unless the artifacts pass
        style: sync
      - component: ArticlePublishing
        interaction: aggregates and renders the article
        style: sync
      - component: ContentValidation
        interaction: validates the output before the pull request
        style: sync
    dependents: []
    external_dependencies:
      - name: GitHub Actions with gh-aw and Claude
        kind: other
        purpose: runtime for the agentic workflows
      - name: GitHub pull requests (safe outputs, PAT fallback)
        kind: third-party-api
        purpose: proposing each run's output for human review
    entities:
      - name: NewsroomWorkflow
        identifier: workflow file (news-<type>.md)
        attributes: [schedule, articleType, prompts, paused]
        references:
          - entity: ArticleType
            owned_by: AnalysisKnowledgeBase
            relationship: each workflow produces one article type
      - name: RunPullRequest
        identifier: branch (news/*)
        attributes: [run, files, openedBy]
        references:
          - entity: AnalysisRun
            owned_by: AnalysisKnowledgeBase
            relationship: each pull request carries one run

  # ── Public site ──────────────────────────────────────────────
  - name: BrowserFoundation
    summary: "Shared browser utilities: resilient data loading with cache, theme, logging, error and empty states, chart factory. The npm package root."
    behaviour: >
      loadData (src/browser/shared/data-loader.ts) reads the localStorage cache first (default time-to-live 7 days),
      then tries the primary URL and each fallback with 3 retries and exponential backoff (2 s base), evicting on
      quota errors, and throws when every source fails. createDataSource adds the GitHub raw fallback. Provides
      showErrorState, showEmptyState and renderErrorFallback for dashboards. Stores only the cache and the theme in
      localStorage; collects no personal data.
    responsibilities:
      - Resilient data loading, retry and cache
      - Theme, logger and DOM state helpers
      - Chart factory and global library registration
    depends_on: []
    dependents:
      - component: CiaDataLibrary
        interaction: loads CSVs through the shared loader
      - component: DashboardExperience
        interaction: loads data, shows loading, empty and error states, applies the theme
    external_dependencies:
      - name: Browser localStorage
        kind: cache
        purpose: data cache and theme preference
      - name: GitHub raw content host (raw.githubusercontent.com, Hack23/cia)
        kind: third-party-api
        purpose: fallback source when the same-origin CSV fails (data-loader.ts createDataSource)
      - name: Chart.js, D3, PapaParse
        kind: other
        purpose: charts and CSV parsing
    entities:
      - name: DataSource
        identifier: primary URL
        attributes: [fallbacks, type]
      - name: CacheEntry
        identifier: cache key
        attributes: [timestamp, data]
      - name: ThemePreference
        identifier: localStorage key
        attributes: [mode]

  - name: CiaDataLibrary
    summary: Knows the CIA CSV sources and their contracts, loads and validates them, and turns them into the political entities the dashboards show.
    behaviour: >
      src/browser/cia/sources.ts maps each CIA data product to a CSV path. csv-contracts.ts declares, per dashboard,
      the required columns and minimum rows; csv-validator.ts throws CsvContractError when a CSV breaks its contract.
      CIADataLoader (src/browser/cia/data-loader.ts) and the panel loaders build parties, MPs, committees,
      ministries, voting patterns, demographics, document activity and risk evolution.
      Election2026Predictions computes party forecasts and coalition scenarios. Dashboard text exists in 14 languages.
    responsibilities:
      - CIA CSV source map and contracts
      - Loading and validating CIA data
      - Political entities and election predictions
    depends_on:
      - component: BrowserFoundation
        interaction: fetches CSVs with retry, fallback and cache
        style: sync
      - component: CiaDataSync
        interaction: consumes the CSV exports it publishes
        style: async
    dependents:
      - component: DashboardExperience
        interaction: supplies the data shown on the CIA dashboard and several homepage dashboards
    external_dependencies:
      - name: GitHub raw content host (raw.githubusercontent.com, Hack23/cia sample data)
        kind: third-party-api
        purpose: CIADataLoader's own fallback URL (src/browser/cia/data-loader.ts line 115)
    entities:
      - name: CsvSource
        identifier: source key (CSVSourceMap)
        attributes: [local, description]
        references:
          - entity: CiaCsvExport
            owned_by: CiaDataSync
            relationship: each source points to one exported file
      - name: CsvContract
        identifier: path + dashboard
        attributes: [requiredColumns, minRows]
      - name: Party
        identifier: id
        attributes: [partyName, shortName, metrics, voting, trends]
      - name: MemberOfParliament
        identifier: id
        attributes: [firstName, lastName, party, role, influenceScore, riskLevel, riskScore]
      - name: Committee
        identifier: id
        attributes: [name, memberCount, influenceScore, documentsProcessed, keyIssues]
      - name: Ministry
        identifier: name + year + quarter
        attributes: [effectiveness, documentsProduced, governmentBills]
      - name: CoalitionScenario
        identifier: scenario name
        attributes: [parties, seats, probability]

  - name: DashboardExperience
    summary: "The public pages and their dashboards: homepage with hero statistics and 11 lazily loaded dashboards, 9 standalone dashboard pages, the CIA Intelligence Dashboard and the politician dashboard, each in 14 languages."
    behaviour: >
      src/browser/main.ts starts the homepage: eager hero statistics, then 11 dashboards loaded when they scroll into
      view (lazy-loader.ts, IntersectionObserver). cia-entry.ts registers the chart globals before the CIA modules
      run (import-order contract) and starts the CIA dashboard. Pages are hand-maintained HTML shells per language;
      dashboards/*.html are generated from index*.html. Every dashboard catches a failed load, but only 3 of the 12
      files in src/browser/dashboards/ (coalition, party and risk) use the shared error-state helpers (finding F2). The classic scripts in js/ handle theme,
      back-to-top and the service worker.
    responsibilities:
      - Page shells in 14 languages
      - Homepage, dashboard pages, CIA and politician dashboards
      - Lazy loading and error display
    depends_on:
      - component: BrowserFoundation
        interaction: data loading, theme and state helpers
        style: sync
      - component: CiaDataLibrary
        interaction: CIA entities and visualisations
        style: sync
      - component: CiaDataSync
        interaction: hero statistics baked into the HTML at deploy
        style: async
    dependents:
      - component: SiteIndexing
        interaction: page shells receive regenerated shared chrome
    external_dependencies:
      - name: S3 and CloudFront (production), GitHub Pages (disaster recovery)
        kind: object-store
        purpose: hosting the built static site
    entities:
      # The Dashboard type (DashboardConfig) is declared in the shared library
      # (src/browser/shared/types.ts) but the entity is owned here, where dashboards are configured and run.
      - name: Dashboard
        identifier: containerId
        attributes: [dataSources, showLoading, lazy]
        references:
          - entity: CsvContract
            owned_by: CiaDataLibrary
            relationship: each CIA-backed dashboard has the contracts for its CSVs
      - name: Page
        identifier: path + language
        attributes: [lang, dir, title, hreflang]
```

## Component Diagram

```mermaid
graph LR
  subgraph Data["Data side"]
    RDA["RiksdagDataAcquisition"]
    ECP["EconomicContextProvision"]
    CDS["CiaDataSync"]
  end
  subgraph Newsroom["AI newsroom (paused)"]
    NO["NewsroomOrchestration"]
    AKB["AnalysisKnowledgeBase"]
    AG["AnalysisGate"]
    AP["ArticlePublishing"]
    CV["ContentValidation"]
    SI["SiteIndexing"]
  end
  subgraph Site["Public site"]
    BF["BrowserFoundation"]
    CDL["CiaDataLibrary"]
    DX["DashboardExperience"]
  end
  NO -->|"download day's data"| RDA
  NO -->|"gather context"| ECP
  NO -->|"read methods, write artifacts"| AKB
  NO -->|"gate the run"| AG
  NO -->|"aggregate and render"| AP
  NO -->|"validate output"| CV
  ECP -->|"article-type registry"| AKB
  AG -->|"read artifacts"| AKB
  AP -->|"read gated artifacts"| AKB
  CV -->|"check articles"| AP
  CV -->|"check methodology"| AKB
  SI -->|"article metadata"| AP
  SI -->|"rewrite chrome"| DX
  CDL -->|"load CSVs"| BF
  CDL -->|"consume exports"| CDS
  DX -->|"load, theme, states"| BF
  DX -->|"CIA entities"| CDL
  DX -->|"baked hero stats"| CDS
```

Text fallback: NewsroomOrchestration drives a run through RiksdagDataAcquisition, EconomicContextProvision, AnalysisKnowledgeBase, AnalysisGate, ArticlePublishing and ContentValidation. EconomicContextProvision, AnalysisGate and ArticlePublishing read AnalysisKnowledgeBase. ContentValidation checks ArticlePublishing's output against AnalysisKnowledgeBase. SiteIndexing reads ArticlePublishing and rewrites DashboardExperience's page chrome. On the site, DashboardExperience uses BrowserFoundation, CiaDataLibrary and the stats CiaDataSync bakes in. CiaDataLibrary uses BrowserFoundation and CiaDataSync's exports. The component graph has no cycles, and every cross-component entity reference points the same way as a declared dependency (AnalysisGate matches artifacts to its inventory by filename, so AnalysisKnowledgeBase holds no reference back to AnalysisGate).

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| RiksdagDataAcquisition | Fetch and store parliamentary data | none | NewsroomOrchestration | ParliamentaryDocument, Vote, Speech, CalendarEvent, DataDownloadManifest, RetryQueueEntry |
| EconomicContextProvision | Economic, agency and horizon context | AnalysisKnowledgeBase | NewsroomOrchestration | EconomicIndicator, ContextSnapshot, HorizonContext |
| CiaDataSync | Nightly CIA CSV refresh, baked statistics | none | CiaDataLibrary, DashboardExperience | CiaCsvExport, ProductionStatistics, CiaSchema |
| AnalysisKnowledgeBase | Registry, methods, artifacts, PIRs | none | EconomicContextProvision, AnalysisGate, ArticlePublishing, ContentValidation, NewsroomOrchestration | ArticleType, AnalysisRun, AnalysisArtifact, PriorityIntelligenceRequirement, Methodology |
| AnalysisGate | Block articles unless artifacts pass | AnalysisKnowledgeBase | NewsroomOrchestration | ArtifactDefinition, GateValidationResult, GateCheckResult |
| ArticlePublishing | Aggregate and render articles in 14 languages | AnalysisKnowledgeBase | ContentValidation, SiteIndexing, NewsroomOrchestration | Article, ArticleLanguageVariant |
| ContentValidation | Translation parity and quality checks | ArticlePublishing, AnalysisKnowledgeBase | NewsroomOrchestration | ValidationReport |
| SiteIndexing | Indexes, feeds, sitemaps, shared chrome | ArticlePublishing, DashboardExperience | none | NewsIndex, Feed, Sitemap, PoliticalIntelligencePage |
| NewsroomOrchestration | Scheduled agentic runs, one PR per run (paused) | RiksdagDataAcquisition, EconomicContextProvision, AnalysisKnowledgeBase, AnalysisGate, ArticlePublishing, ContentValidation | none | NewsroomWorkflow, RunPullRequest |
| BrowserFoundation | Resilient loading, cache, theme, states | none | CiaDataLibrary, DashboardExperience | DataSource, CacheEntry, ThemePreference |
| CiaDataLibrary | CIA sources, contracts, political entities | BrowserFoundation, CiaDataSync | DashboardExperience | CsvSource, CsvContract, Party, MemberOfParliament, Committee, Ministry, CoalitionScenario |
| DashboardExperience | Pages and dashboards in 14 languages | BrowserFoundation, CiaDataLibrary, CiaDataSync | SiteIndexing | Dashboard, Page |

## Entity Ownership

Each row names the code element the entity was checked against (FR8.2).

| Entity | Owning Component | Identifier | Attributes | References | Checked against |
|---|---|---|---|---|---|
| ParliamentaryDocument | RiksdagDataAcquisition | dok_id | doktyp, type, subtype, titel, rubrik, organ, datum, summary | none | `scripts/types/mcp.ts` `RiksdagDocument`; `scripts/mcp-client/document-types.ts` |
| Vote | RiksdagDataAcquisition | rel_dok_id + vote point (**not typed in code**) | party, outcome, counts (**inferred, not checked**) | ParliamentaryDocument | `scripts/mcp-client/methods/votes.ts` `fetchVotingRecords`, `fetchVotingGroup` (untyped records, `scripts/types/mcp.ts` `MCPSearchResult`) |
| Speech | RiksdagDataAcquisition | **not typed in code** | speaker, party, date, text (**inferred, not checked**) | none | `scripts/mcp-client/methods/speeches.ts` `searchSpeeches` (untyped records) |
| CalendarEvent | RiksdagDataAcquisition | **not typed in code** | date, organ, title (**inferred, not checked**) | none | `scripts/mcp-client/methods/calendar.ts` `fetchCalendarEvents` (untyped records) |
| DataDownloadManifest | RiksdagDataAcquisition | date + subfolder | documentCount, coverage, sources | none | `scripts/download-parliamentary-data/pre-article-analysis/index.ts`, `scripts/fetch-calendar/manifest.ts` |
| RetryQueueEntry | RiksdagDataAcquisition | tool + arguments | attempts, lastError, queuedAt | none | `scripts/parliamentary-data/mcp-retry-queue/persistence.ts` |
| EconomicIndicator | EconomicContextProvision | source + indicator + period | value, unit, country, vintage | none | `scripts/imf/types.ts` `ImfDataPoint`; World Bank and SCB clients |
| ContextSnapshot | EconomicContextProvision | file path | source, fetchedAt, available | none | `scripts/imf-fetch.ts` (`data/imf-context.json`, `data/imf-unavailable.flag`) |
| HorizonContext | EconomicContextProvision | article type + date | daysToElection, cycleAnchor, sessionPhase, weoVintage | ArticleType | `scripts/horizon-context.ts` `HorizonContext`, `horizonContext` |
| CiaCsvExport | CiaDataSync | path under `cia-data/` | subsystem, columns, rowCount | none | `.github/workflows/update-cia-csv-data.yml`; `cia-data/download-csv.sh` |
| ProductionStatistics | CiaDataSync | `cia-data/production-stats.json` | statKey, value, updatedAt | none | `scripts/bake-stats-html.ts` `buildStatLookup`, `bakeStatsHtml` |
| CiaSchema | CiaDataSync | schema name | version, fields | none | `scripts/sync-cia-schemas.ts`, `schemas/cia/` |
| ArticleType | AnalysisKnowledgeBase | id | horizon, lookback, wordFloor, imfPolicy, workflow | none | `analysis/article-types.json` (authoritative, 13 entries), read through `scripts/render-lib/article-types.ts`; its TypeScript shape `ArticleTypeEntry` is declared in `scripts/horizon-context.ts` (a declaration site, not the owner). A second, older definition exists: the `ArticleType` union in `scripts/types/article.ts` (10 values, used by `ArticleData.articleType`), which includes `breaking` and `deep-inspection` (not in the registry) and lacks five registry types |
| AnalysisRun | AnalysisKnowledgeBase | date + subfolder | cycle, articleType, tier | ArticleType | `scripts/roll-forward-pirs/types.ts` `PirStatusFile` (date, subfolder, cycle); folder layout `analysis/daily/<date>/<subfolder>/` |
| AnalysisArtifact | AnalysisKnowledgeBase | run + filename | family, content, pass | none (AnalysisGate matches it to an ArtifactDefinition by filename) | `scripts/render-lib/aggregator/interfaces.ts` `ArtifactFile`; `analysis/templates/` |
| PriorityIntelligenceRequirement | AnalysisKnowledgeBase | pir_id | statement, trigger, status, confidence, answer_summary, inherits_from, evidence_refs, horizon | AnalysisRun | `scripts/roll-forward-pirs/types.ts` `PirEntry`; `schemas/pir-status.schema.json` |
| Methodology | AnalysisKnowledgeBase | filename | topic, rules | none | `analysis/methodologies/` (23 files, read by the agent and validators) |
| ArtifactDefinition | AnalysisGate | filename | family, description, requiresMermaid, requiresPass2 | none | `scripts/agentic/artifact-inventory.ts` `ArtifactDefinition` |
| GateValidationResult | AnalysisGate | run | passed, failureCount, checks | AnalysisRun | `scripts/agentic/artifact-inventory.ts` `GateValidationResult` |
| GateCheckResult | AnalysisGate | checkId (+ artifact) | passed, message, artifact | none | `scripts/agentic/artifact-inventory.ts` `GateCheckResult`; `gate-checks/` |
| Article | ArticlePublishing | date + slug | articleType, metadata, qualityAssessment, urgency | AnalysisRun, ArticleType | `scripts/types/article.ts` `ArticleData`, `ArticleMetadata`, `MultiDimensionalQualityAssessment` |
| ArticleLanguageVariant | ArticlePublishing | filename | lang, html, slug | none | `scripts/types/article.ts` `GeneratedArticle` |
| ValidationReport | ContentValidation | validator + file | passed, issues, severity | ArticleLanguageVariant | `scripts/validators/` (no shared report type: **not typed in code** as one entity) |
| NewsIndex | SiteIndexing | language | entries, generatedAt | Article | `scripts/generate-news-indexes/` |
| Feed | SiteIndexing | language | items | none | `scripts/rss/` |
| Sitemap | SiteIndexing | file | urls, alternates | none | `scripts/sitemap-xml/`, `scripts/sitemap-html/` |
| PoliticalIntelligencePage | SiteIndexing | path + language | sections | none | `scripts/political-intelligence/` |
| NewsroomWorkflow | NewsroomOrchestration | workflow file | schedule, articleType, prompts, paused | ArticleType | `.github/workflows/news-*.md` (14) |
| RunPullRequest | NewsroomOrchestration | branch `news/*` | run, files, openedBy | AnalysisRun | gh-aw safe outputs; `.github/workflows/news-pat-pr-fallback.yml` |
| DataSource | BrowserFoundation | primary URL | fallbacks, type | none | `src/browser/shared/types.ts` `DataSource`; `data-loader.ts` `createDataSource` |
| CacheEntry | BrowserFoundation | cache key | timestamp, data | none | `src/browser/shared/data-loader.ts` `getFromCache` |
| ThemePreference | BrowserFoundation | localStorage key | mode | none | `src/browser/shared/theme.ts`; `js/theme-init.js` |
| CsvSource | CiaDataLibrary | source key | local, description | CiaCsvExport | `src/browser/cia/types.ts` `CSVSourceDefinition`, `CSVSourceMap`; `sources.ts` |
| CsvContract | CiaDataLibrary | path + dashboard | requiredColumns, minRows | none | `src/browser/cia/csv-contracts.ts` `CsvContract`; `csv-validator.ts` `CsvContractError` |
| Party | CiaDataLibrary | id | partyName, shortName, metrics, voting, trends | none | `src/browser/cia/types.ts` `PartyEntry` |
| MemberOfParliament | CiaDataLibrary | id | firstName, lastName, party, role, influenceScore, riskLevel, riskScore | none | `src/browser/cia/types.ts` `MPRanking` |
| Committee | CiaDataLibrary | id | name, memberCount, influenceScore, documentsProcessed, keyIssues | none | `src/browser/cia/types.ts` `CommitteeEntry` |
| Ministry | CiaDataLibrary | name + year + quarter | effectiveness, documentsProduced, governmentBills | none | `src/browser/cia/types.ts` `MinistryEntry` |
| CoalitionScenario | CiaDataLibrary | scenario name | parties, seats, probability | none | `src/browser/cia/election-predictions.ts` `CoalitionScenario`, `Election2026Predictions` |
| Dashboard | DashboardExperience | containerId | dataSources, showLoading, lazy | CsvContract | Type declared in the shared library (`src/browser/shared/types.ts` `DashboardConfig`, `DashboardModule`) but owned by DashboardExperience, which configures and runs dashboards (`src/browser/lazy-loader.ts`, `src/browser/dashboards/`) |
| Page | DashboardExperience | path + language | lang, dir, title, hreflang | none | `index*.html`, `dashboards/*.html`, `dashboard/index*.html`, `politician-dashboard*.html` |

**Documentation only (not found in code):** the Tidö coalition seat count (176 of 349) is a documentation claim with no code constant, and the "45 transparency rules" behind MP risk scores are computed in Hack23/cia, not here. Neither is modelled as an entity.

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| RiksdagDataAcquisition | riksdag-regering MCP server | third-party-api | Parliamentary data source |
| RiksdagDataAcquisition | `analysis/daily/`, `data/` | object-store | Downloads, manifest, retry queue |
| EconomicContextProvision | IMF, World Bank, SCB, Riksbank, Statskontoret, polling, Lagrådet, riksdagen.se | third-party-api | Economic and agency context |
| CiaDataSync | Hack23/cia on GitHub | third-party-api | CSV exports and schemas |
| CiaDataSync | `cia-data/` | object-store | Published CSVs |
| AnalysisKnowledgeBase | `analysis/` | object-store | Registry, methods, templates, artifacts |
| ArticlePublishing | unified, remark, rehype, Mermaid | other | Rendering |
| ArticlePublishing | `news/` | object-store | Published article HTML |
| NewsroomOrchestration | GitHub Actions, gh-aw, Claude | other | Agentic runtime |
| NewsroomOrchestration | GitHub pull requests | third-party-api | Proposing output for review |
| BrowserFoundation | localStorage | cache | Data cache, theme |
| BrowserFoundation | GitHub raw content host (`raw.githubusercontent.com`) | third-party-api | Fallback CSV source |
| CiaDataLibrary | GitHub raw content host (`raw.githubusercontent.com`) | third-party-api | CIADataLoader fallback URL |
| BrowserFoundation | Chart.js, D3, PapaParse | other | Charts, CSV parsing |
| DashboardExperience | S3 + CloudFront, GitHub Pages | object-store | Hosting |

## Rationale

| Component | Why it is a separate building block |
|---|---|
| RiksdagDataAcquisition | Distinct external source (MCP) with its own failure handling and data; changes when the Riksdag API changes |
| EconomicContextProvision | Distinct set of sources and the only place horizon is computed; changes with economic data providers |
| CiaDataSync | Distinct lifecycle (nightly schedule, own pull request) and source (Hack23/cia) |
| AnalysisKnowledgeBase | Owns the newsroom's shared data (registry, methods, artifacts, PIRs) that four other components read; analysts change it without touching code |
| AnalysisGate | Distinct concern (a blocking verdict) and the main content-integrity control (NFR4); changes with the evidence standard |
| ArticlePublishing | Distinct output (HTML in 14 languages) and the sanitise boundary (NFR4) |
| ContentValidation | Distinct concern (post-render checks, translation parity) that blocks publication independently of the gate |
| SiteIndexing | Distinct change rate (prebuild chain) and it spans both news and dashboard pages |
| NewsroomOrchestration | The only component that sequences a run end to end; distinct lifecycle (schedules, paused on purpose) |
| BrowserFoundation | Shared by every page, published as the npm package root (FR7.1); no domain knowledge |
| CiaDataLibrary | Owns the CIA data contracts and the political entities; changes when CIA exports change |
| DashboardExperience | What visitors see; changes with the redesign |

**Alternatives rejected (DD-Q1):**
- **One component per code-knowledge-base component (22):** rejected. It would put build tooling next to domain logic and split pairs that always change together, such as the MCP client and the downloader.
- **Three bounded contexts only:** rejected. Too coarse to assign entities to a single owner. The newsroom alone holds six distinct concerns.

See `decisions.md` (ADR-001 to ADR-006).

## Supporting, not modelled (DD-Q2 = A)

| Code-knowledge-base component | What it supports |
|---|---|
| Vite Build Plugins | Builds DashboardExperience pages and copies `news/` output for hosting |
| CI and Release Pipelines | Build, test, scan, release (FR6.2) and deploy (FR6.1) for every component |
| Copilot Agents and Skills Catalog | Personas and skills used by NewsroomOrchestration and by the Copilot coding agent |
| Test Suites | Unit, contract and end-to-end tests across all components (NFR1) |
| Project Documentation Portfolio | Describes the system; judged in the documentation inventory (FR9), outside this model |
| Legacy and Orphan Scripts | Nothing current (**hypothesis**); duplicates of DashboardExperience dashboards and unreferenced scripts |

## Mapping to the code knowledge base

| Domain component | Code-knowledge-base components |
|---|---|
| RiksdagDataAcquisition | MCP Riksdag Client, Parliamentary Data Downloader |
| EconomicContextProvision | Economic and Agency Data Clients |
| CiaDataSync | CIA Data Sync |
| AnalysisKnowledgeBase | Analysis Knowledge Base |
| AnalysisGate | Analysis Gate |
| ArticlePublishing | Article Aggregator and Renderer |
| ContentValidation | Content Validators |
| SiteIndexing | Site Index Generators |
| NewsroomOrchestration | Agentic Newsroom Workflows |
| BrowserFoundation | Browser Shared Library |
| CiaDataLibrary | CIA Data Library |
| DashboardExperience | Homepage Dashboards, CIA Intelligence Dashboard Entry, Static Site Pages, Classic Browser Scripts |

## Coverage of the as-built requirements (FR8.3)

| Requirement | Realised by |
|---|---|
| FR1.1 | RiksdagDataAcquisition (ParliamentaryDocument, RetryQueueEntry, DataDownloadManifest) |
| FR1.2 | EconomicContextProvision (ContextSnapshot) |
| FR1.3 | RiksdagDataAcquisition (ParliamentaryDocument) |
| FR2.1 | CiaDataSync (CiaCsvExport). Confirmed: no pull request when nothing changed |
| FR2.2 | CiaDataSync (ProductionStatistics) |
| FR3.1 | NewsroomOrchestration, AnalysisKnowledgeBase (AnalysisArtifact) |
| FR3.2 | AnalysisGate (GateValidationResult) |
| FR3.3 | AnalysisKnowledgeBase (PriorityIntelligenceRequirement) |
| FR4.1 | ArticlePublishing (Article) |
| FR4.2 | ArticlePublishing (ArticleLanguageVariant), ContentValidation (ValidationReport) |
| FR4.3 | AnalysisKnowledgeBase (ArticleType). Wired into the aggregator, renderer, indexes, feeds, sitemap and validator (finding F3). The registry holds 13 types, not the 14 FR4.3 states; the 14th workflow is `news-translate` |
| FR4.4 | SiteIndexing (NewsIndex, Feed, Sitemap) |
| FR4.5 | NewsroomOrchestration (RunPullRequest) |
| FR5.1 | DashboardExperience (Dashboard) |
| FR5.2 | DashboardExperience (Page) |
| FR5.3 | BrowserFoundation (DataSource, CacheEntry). Partly confirmed, finding F2 |
| FR5.4 | BrowserFoundation (CacheEntry, ThemePreference) |
| FR6.1, FR6.2 | Supporting: CI and Release Pipelines (not modelled, DD-Q2) |
| FR7.1 | BrowserFoundation (npm package root) |

FR6 is the only as-built requirement with no domain component, by choice (DD-Q2). `traceability.json` records it as not applicable to the model, with that reason.

## Outside the model (DD-Q3 = B)

FR8 is this model itself. FR9 to FR12 are this round's deliverables, not system behaviour:

- FR9 (inventory and recommendation) and FR10 (documentation changes) are produced in the Code Generation step added after this stage (DD-Q4).
- FR11 (scope-and-intent statement, summary report) is written in that same step.
- FR12 (redesign draft) may wait for a later round (SD-Q4).

`traceability.json` marks FR8 as realised by this document (not applicable to the model), and FR9 to FR12 as deferred, each with its reason.

## Findings from checking the model against the code

| ID | Finding | Evidence |
|---|---|---|
| F1 | Votes, speeches and calendar events have no declared types; the MCP methods return untyped records, so the model's attribute lists for them are inferred, not checked | `scripts/mcp-client/methods/votes.ts`, `speeches.ts`, `calendar.ts`; `scripts/types/mcp.ts` `MCPSearchResult<T = Record<string, unknown>>` |
| F2 | When every data source fails, `loadData` throws and every dashboard catches it, but only 3 of the 12 files in `src/browser/dashboards/` (coalition, party, risk) use the shared error-state helpers, so the error display is not uniform (FR5.3 partly confirmed). The questions file's earlier "5 of 12" was a miscount | `src/browser/shared/data-loader.ts` line 151; `dom-utils.ts` `showErrorState`; `fallback-ui.ts` `renderErrorFallback`; `src/browser/dashboards/{coalition,party,risk}-dashboard.ts` |
| F3 | The article-type registry is wired in: `scripts/render-lib/article-types.ts` loads it for the aggregator, the renderer's head metadata, the news-index slug helper, RSS, the sitemap news scanner and the article validator; `horizon-context.ts` and `generate-article-types-doc.ts` read it directly. The registry's `description` field, which says this wiring is planned, is out of date. Separately, the older `ArticleType` union in `scripts/types/article.ts` (10 values) disagrees with the registry (13 entries) | `scripts/render-lib/article-types.ts` lines 7 and 42; `article-head-metadata.ts`; `scripts/types/article.ts` line 54; `analysis/article-types.json` `description` |
| F4 | Artifact families A to D hold artifacts; E exists only as a value of the `ArtifactFamily` type, with no artifacts. The documentation's A to D matches the data | `scripts/agentic/artifact-inventory.ts` line 25 `ArtifactFamily`; `FAMILY_A_ARTIFACTS` to `FAMILY_D_ARTIFACTS` |
| F5 | No shared type for validation results; each validator reports in its own shape | `scripts/validators/` |
