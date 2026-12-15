# Architecture Decisions: restart the newsroom with specialist agents

Upstream: `inception/requirements-analysis/requirements.md` (requirements), `codekb/riksdagsmonitor/architecture.md` (architecture), `codekb/riksdagsmonitor/component-inventory.md` (component-inventory), and `memory/team.md` (team-practices). Answers Q1 to Q7 are from `domain-design-questions.md`. All decisions dated 2026-12-14.

## ADR-001: Eleven single-purpose building blocks around one coordinator

### Status
Accepted

### Context
The old newsroom was one prompt-driven agent that did everything: download, analysis, gate, aggregation, render and pull request (architecture, Run shape today). The new pipeline must keep a hard $4 ceiling across every call (FR4.1, FR4.2), record every call (FR4.5), let a specialist fail without stopping the article (FR2.4), and keep repository writes in one step (FR7.3). The team works test-first with an 80% line floor (team-practices), so each rule needs a seam it can be tested at.

### Decision
We will build eleven blocks: BundleCollector, RunCoordinator, SpecialistRunner, ArticleWriter, ArticleGate, ArticleTranslator, ArticleTranslationValidator, ClaudeGateway, BudgetGuard, RunLog and ArticlePublisher, with RunCoordinator holding the run's decisions and the others doing one job each (components.md).

### Consequences
- Positive: each rule (cost, repair, drop, schedule window) lives in one block and is unit-tested with fakes; the Claude API is faked at one seam.
- Positive: deployment grouping stays open for Units Generation.
- Negative: more files and interfaces than one script; the coordinator's tests need fakes for five collaborators.
- Security: only ClaudeGateway sees the API key, and only ArticlePublisher needs repository write access.

### Alternatives Rejected
- **One orchestrator module** doing coordination, budget and Claude calls together: fewer files, but the cost rule could be bypassed by any new call site, and the module would be hard to test.
- **A module per pipeline step only** (collect, analyse, translate, publish) with the budget inside "analyse": the translation would then sit outside the budget, which FR4.1 forbids.

## ADR-002: Each article runs end to end before the next one starts

### Status
Accepted

### Context
The $4 is shared by every article of a run, including repairs and translations (FR4.1), and the types with the most documents go first (FR4.3). Review finding R-02 showed that writing every English article before any translation can spend money on an English article that is later dropped because nothing is left for its translation (FR6.5). Q2.

### Decision
RunCoordinator takes one article at a time through specialists, Opus, gate, repair and translation. Before starting an article it asks BudgetGuard whether the article's worst case (all its calls at full `max_tokens`, including one repair and one translation repair) fits in what is left; if not, that type and every later type are skipped for cost.

### Consequences
- Positive: no article is paid for and then dropped for budget; the pull request always holds whole articles in both languages.
- Positive: the most important type (most documents) is always finished first.
- Negative: articles run one after another, so a run with four types takes about four times as long as one; well within the 60-minute job limit at minutes per article (NFR2).
- Negative: the worst-case check is conservative, so a type may be skipped that would in fact have fitted.

### Alternatives Rejected
- **All English articles first, translation cost reserved per article** (Q2 B): saves no money and needs a second reservation ledger.
- **Equal split of the $4 per type** (Q2 C): a quiet type wastes its share while a busy type runs out.

## ADR-003: Every Claude call goes through ClaudeGateway and BudgetGuard

### Status
Accepted

### Context
FR4.2 requires a check before each call, FR4.5 a record after each call, NFR3 retries that count against the budget, and FR4.6 a stop when the monthly Console limit is hit. Three blocks call Claude (specialists, writer, translator). Q3.

### Decision
ClaudeGateway is the only code that calls `@anthropic-ai/sdk`. Before every send, including each retry, it asks BudgetGuard to admit the call's worst case; after each reply it reports the usage. BudgetGuard holds the price table, the spent amount, the call records and the monthly-limit flag, and refuses any call that could take the run past $4.00.

### Consequences
- Positive: the cost rule cannot be skipped by a new call site; one place to test it.
- Positive: retries and repairs are priced like any call.
- Negative: the price table must be kept up to date by hand when Anthropic changes prices (requirements OQ4).
- Security: the API key is read in one place, from the environment, and never logged (FR10.2).

### Alternatives Rejected
- **The coordinator keeps the budget** (Q3 B): it would check per step, not per call, so a retry or a long answer inside a step could cross $4.
- **Only the Console monthly limit**: rejected at Requirements Analysis (Q5 there).

## ADR-004: The blocks hand over through files in the run folder

### Status
Accepted

### Context
FR7.3 says the steps hand over as workflow artifacts and only the publish step writes to the repository. The old pipeline already keeps everything for a run under `analysis/daily/<date>/<type>/` (architecture). Q4.

### Decision
Each block reads and writes plain files in the run folder: the bundle and document sets, one handoff JSON per specialist, the article files, `article.sv.md` and `run-log.json`. ArticlePublisher reads them and is the only block that commits.

### Consequences
- Positive: collect, analyse and publish can run as separate jobs with separate permissions; any step can be re-run from the files; the files are evidence for the maintainer.
- Positive: unit tests use temporary folders instead of a running pipeline.
- Negative: file formats become contracts that must be versioned and checked (the handoff schema, the run log).
- Security: the analysis job needs no repository write permission.

### Alternatives Rejected
- **In memory inside one program** (Q4 B): simpler, but the whole run would need write access, and a failed publish could not be retried without paying for the analysis again.

## ADR-005: One generic specialist runner with role definitions as data

### Status
Accepted

### Context
Five specialists run every time and the election specialist joins once (FR2.1, FR9.1). Each reads only its own slice of the bundle and one short guide (FR2.2) and returns the same handoff schema (FR2.3). Q5.

### Decision
SpecialistRunner is one generic block. Each role is a RoleDefinition: a short guide in a Markdown file in the repository, the bundle parts it reads, its model and its `max_tokens`. The election role is one more definition, marked election-only.

### Consequences
- Positive: adding or tuning a role changes a definition and a guide, not code; the six roles behave alike.
- Positive: the guides replace the 1.8 MB of templates and methodology with one short file per role.
- Negative: a role needing special handling would need a hook in the generic runner.

### Alternatives Rejected
- **One code module per specialist** (Q5 B): six near-identical modules to keep in step.

## ADR-006: The new gate calls four existing checks; the old gate stays

### Status
Accepted

### Context
The gate checks only stubs, the executive brief's structure, `validate-article` and English-only text (FR5.1). These exist today in `scripts/agentic/gate-checks/`, `scripts/validators/article/` and `scripts/check-analysis-language.ts` (component-inventory). The old 23-file gate is used by the old workflows, which stay (C-12). Q6.

### Decision
ArticleGate calls those four checks as library functions and returns their failure lines. The old Analysis Gate and its artifact-existence rule are not changed.

### Consequences
- Positive: no check is written twice; a fix in a check helps both pipelines.
- Negative: the existing check modules become shared code; a change for the new pipeline must keep the old one working (tests on both).

### Alternatives Rejected
- **Run the scripts as separate commands** (Q6 B): slower, and failure lines must be parsed from text.
- **Write the checks anew** (Q6 C): two versions of the same rule drift apart.

## ADR-007: `article.sv.md` becomes an allowed file with its own validator

### Status
Accepted

### Context
US-0508 needs the Swedish page to be Swedish throughout (FR6.2), with a validator on headings, links, references and figures (FR6.3). Today `article.<lang>.md` is forbidden by `scripts/validate-file-ownership.ts`, the renderer takes only the Swedish lead from `executive-brief_sv.md`, and the translation validator checks only briefs (architecture, Translation today). Q7.

### Decision
`article.sv.md` is allowed in a run folder. A new ArticleTranslationValidator sits beside the executive-brief translation validator. The renderer uses `article.sv.md` as the Swedish body when it exists, and drops the "rest is in English" note on that page. Older articles without the file render as today.

### Consequences
- Positive: one Swedish file per article, checked like the English one; older articles are untouched.
- Negative: the file-ownership rule and the renderer change, so their existing tests must be extended.

### Alternatives Rejected
- **Keep the rule and use a new file name** (Q7 B): a second naming convention for the same thing, and the renderer would still need to learn it.

## ADR-008: The election run writes only the election article

### Status
Accepted

### Context
Review finding R-01: the election run gathers Riksdag documents since election day (FR9.2) and writes one article (FR9.3), while a normal run writes one article per type (FR3.1). Q1.

### Decision
In election mode, RunCoordinator plans one election article. The Riksdag documents since election day, the val.se result and the government formation are context for the six specialists. No per-type articles are written in that run, and the article uses the same $4 ceiling.

### Consequences
- Positive: one clear article for the gap since the archive stopped (2026-06-13); one cost figure.
- Negative: the documents since election day get no per-type articles of their own.

### Alternatives Rejected
- **Election article plus the per-type articles** (Q1 B): several articles sharing $4 with a long, document-heavy election article, so the per-type articles would likely be skipped for cost anyway.
