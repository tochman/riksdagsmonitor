# Units of Work: restart the newsroom with specialist agents

Upstream: `inception/domain-design/components.md` (components), `inception/domain-design/decisions.md` (decisions, ADR-001 to ADR-008), and `inception/requirements-analysis/requirements.md` (requirements). Answers Q1 to Q4 are from `units-generation-questions.md`.

The eleven building blocks are grouped by pipeline step into five units (Q1). All five are TypeScript in this repository, under one new program, `scripts/newsroom/`, with its tests under `tests/newsroom/` (team practice: tests mirror `scripts/`). The program has three entry points, `collect`, `analyse` and `publish`, run as three jobs of one GitHub Actions workflow that hand over through workflow artifacts; only the `publish` job has write permission (Q2, ADR-004). The team does not use a walking skeleton, so no unit is shaped as a first end-to-end slice.

## Units

| Unit ID | Directory | Kind | Complexity | Building blocks (components.md) | Deployment |
|---|---|---|---|---|---|
| U1 | `u1-claude-budget` | library | M | ClaudeGateway, BudgetGuard, RunLog | Embedded in the three entry points |
| U2 | `u2-bundle-collector` | service | M | BundleCollector | The `collect` entry point and job |
| U3 | `u3-swedish-translation` | library | M | ArticleTranslator, ArticleTranslationValidator | Embedded in `analyse`; validator also a CLI |
| U4 | `u4-article-analysis` | service | L | SpecialistRunner, ArticleWriter, ArticleGate, RunCoordinator | The `analyse` entry point and job |
| U5 | `u5-publish-workflow` | service | M | ArticlePublisher | The `publish` entry point and job, plus the workflow file |

## U1 `u1-claude-budget`: Claude and budget foundation

- **Description**: the single way the pipeline calls Claude, the $4 budget that every call passes through, and the run log every run leaves.
- **Responsibilities**:
  - ClaudeGateway: the `@anthropic-ai/sdk` wrapper with model, `max_tokens`, timeout, prompt-caching markers, at most two retries with capped backoff and jitter, and the spend-limit refusal mapped to "monthly limit reached" (FR4.4, FR4.6, NFR3).
  - BudgetGuard: the price table, admission of a call's worst case before it is sent, the per-call record after it, the article-fits check, and the monthly-limit stop (FR4.1, FR4.2, FR4.5).
  - RunLog: `run-log.json` written on every exit path, never containing a secret (FR10.1, FR10.2).
- **Boundaries**: knows nothing about documents, articles or Swedish; other units pass it a label (agent, article) per call.
- **Carried into Functional Design** (Q3): the reservation rule from Domain Design review finding R-01 (admission reserves the worst case in one step, reporting usage releases it and books the actual cost, retries alike; a reserved amount on the run budget), and finding R-02 (working `max_tokens` per specialist role, Opus and translation, a worked list-price worst case of one article that fits well under $4, and "first article does not fit" as a stop reason). Also the rename of the entity RunLog to avoid the clash with the component (finding R-05).
- **Constraints**: the API key is read only from the environment (GitHub environment `newsroom`) and never logged (FR10.2); no `any` (project rule).

## U2 `u2-bundle-collector`: collecting

- **Description**: the `collect` entry point that gathers one run's public data into the run folder with no AI call.
- **Responsibilities**: the run window (FR1.3) and the hand-start date and election options (FR8.1); waking the Render MCP server and stopping before any AI call when it stays down (FR1.5); one document set per type for the four types through the existing downloader (FR1.1, FR1.2); the context data, where a failed source is noted and does not stop the run (FR1.4); the no-new-documents stop (FR1.6); in election mode, the val.se result, the government formation and the Riksdag documents since election day as context (FR9.2); public data only (FR1.7).
- **Boundaries**: writes only into the run folder; records its window, counts and stops through U1's RunLog.
- **Reuses**: Parliamentary Data Downloader, Economic and Agency Data Clients, MCP Riksdag Client (component-inventory).
- **Constraints**: the bundle format it writes is the contract U4 reads (ADR-004); it must be versioned and checked.

## U3 `u3-swedish-translation`: Swedish translation

- **Description**: whole-article Swedish translation with Claude Sonnet 5.5 and the check that it matches the English source.
- **Responsibilities**: ArticleTranslator writes `article.sv.md` from the whole English article in one direct call, with one repair attempt (FR6.1, FR6.5); ArticleTranslationValidator checks headings, links, document references and figures and lists every mismatch, usable as a library and a CLI (FR6.3); English and Swedish only (FR6.4); `scripts/validate-file-ownership.ts` allows `article.sv.md` (ADR-007).
- **Boundaries**: calls Claude only through U1; does not decide whether an article is dropped (U4 does).

## U4 `u4-article-analysis`: article analysis

- **Description**: the `analyse` entry point that takes each article end to end within the budget.
- **Responsibilities**:
  - SpecialistRunner with the six role definitions and their short guides (five every run, election once) and the shared handoff schema (FR2.1 to FR2.3, FR9.1, FR9.4).
  - ArticleWriter: the English article with Claude Opus 5.5, only files the order list names, and the one repair from gate failures (FR3.1 to FR3.3, FR5.2).
  - ArticleGate: the four existing checks called as library functions (FR5.1, ADR-006).
  - RunCoordinator: the article order, the skip-for-cost decision, each article end to end including translation, the specialist-failure and drop rules, the election plan of one article, and the monthly-limit stop (FR2.4, FR2.5, FR4.3, FR4.6, FR6.5, FR9.3; ADR-002, ADR-008).
- **Boundaries**: reads U2's bundle from the run folder; writes article files, handoffs and outcomes to the run folder; never writes to the repository.
- **Carried into Functional Design**: Domain Design review finding R-04 (whether a minimum number of specialists must answer) and R-06 (confirm the existing checks' exported functions, and list any wrapper the gate needs).

## U5 `u5-publish-workflow`: publishing and the workflow

- **Description**: the `publish` entry point, the changes to the existing publishing chain, and the GitHub Actions workflow.
- **Responsibilities**:
  - ArticlePublisher: reads the outcomes and run log, assembles the published articles with the existing aggregator, renders English and Swedish pages, updates the news index, writes the pull request summary, and opens one pull request per run, or none (FR7.1, FR7.2, FR7.4, FR7.5).
  - Existing code: the aggregator publishes only its order list (FR5.3); the renderer uses `article.sv.md` as the Swedish body and drops the English-rest note (FR6.2).
  - The new workflow: three jobs, hand start with date and election options, the 06:00 UTC weekday schedule added later in a second pull request after 3 measured runs, no overlapping runs, SHA-pinned actions, `harden-runner` first, least-privilege permissions, and the API key from the `newsroom` environment (FR7.3, FR8.1 to FR8.3, FR8.5, FR10.2, FR10.3).
  - The old workflows: the `schedule:` triggers removed from the 13 `news-*.md` sources and their `.lock.yml` files, which stay in the repository (FR8.4).
- **Boundaries**: the only unit with write access to the repository.
- **Carried into Functional Design**: Domain Design review finding R-03 (name the outcomes block of `run-log.json` as the publish list and settle who owns the article outcome).
- **Constraints**: the workflow is a Normal change under `Change_Management.md`, approved by the maintainer; contract tests under `tests/workflows/` follow the team's workflow testing practice.
