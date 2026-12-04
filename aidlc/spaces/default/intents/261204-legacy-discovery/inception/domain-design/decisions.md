# Architecture Decisions: Domain Design

These decisions shape the as-built domain model in `components.md`. They are modelling decisions about how to describe the existing system. None of them changes code.

Status of all ADRs: **Proposed**, pending approval at this stage's gate. Date: 2026-12-04.

## ADR-001: Model the system as 12 domain components in three areas

- **Context:** The code knowledge base lists 22 components. Several are build or governance tooling, and some pairs always change together (the MCP client and the downloader). The model must cover the data side, the AI newsroom and the public site with equal weight (FR8.1). It must also give every entity exactly one owner. DD-Q1 = A.
- **Decision:** 12 domain components: three on the data side, six in the newsroom, three on the public site. Each maps to one or more code-knowledge-base components (`components.md`, "Mapping to the code knowledge base").
- **Consequences:**
  - Positive: every entity has a single owner, and the three areas are equally detailed. Each component maps back to code the team can open.
  - Negative: a reader of the code knowledge base has to use the mapping table to switch between the two views. DashboardExperience merges four code components (homepage dashboards, CIA dashboard entry, page shells, classic scripts) and is the largest component.
  - Security and compliance: none directly. The two content-integrity controls (AnalysisGate, the sanitise boundary in ArticlePublishing) are kept as visible owners.
- **Alternatives Rejected:**
  - One component per code-knowledge-base component (22): mixes tooling with domain logic and splits concepts that change together.
  - Three bounded contexts only: too coarse to give entities a single owner.

## ADR-002: Keep tooling out of the catalogue

- **Context:** CI and release pipelines, the Copilot catalog, test suites, Vite plugins and legacy scripts hold no domain entities, but they matter for running the system (FR6). DD-Q2 = A.
- **Decision:** They are listed under "Supporting, not modelled" with what each supports, not as components. FR6 is recorded as not applicable in `traceability.json`, with that reason.
- **Consequences:**
  - Positive: the catalogue stays about the domain, and later work (the redesign) reads the domain without build noise.
  - Negative: FR6 (build, release, deploy) has no component owner in this model. Anyone planning deploy changes, such as the affirmed staging target, has to use the code knowledge base and `team-practices.md` instead.
  - Security and compliance: the OIDC-only deploy (NFR3) and SHA-pinned actions (NFR2) live in the unmodelled pipelines. They remain hard rules in `project.md` and are unaffected by this choice.
- **Alternatives Rejected:**
  - Model each tool as a component: these components would own no entities, which breaks the catalogue's meaning, and it would double the component count.

## ADR-003: The model is strictly as-built; this round's deliverables stay outside it

- **Context:** FR9 to FR12 describe this analysis's own outputs (inventory, recommendation, documentation changes, README statement, redesign draft), not system behaviour. DD-Q3 = B.
- **Decision:** No component models documents or verdicts. FR9 to FR12 are recorded as deferred in `traceability.json`, each naming where it is produced: the Code Generation step (ADR-006), or a later round for FR12.
- **Consequences:**
  - Positive: the model describes only the running system, so it stays valid after the documentation clean-up.
  - Negative: the traceability record shows many deferred rows. A reader must read the reasons to see that nothing is missing.
  - Security and compliance: none.
- **Alternatives Rejected:**
  - A documentation-portfolio component owning Document, verdict and recommendation: it would trace FR9 to FR11 neatly, but it would put a one-off analysis artifact into the system's domain model.

## ADR-004: AnalysisKnowledgeBase owns the newsroom's shared data; AnalysisGate owns the required-artifact inventory

- **Context:** Article types, runs, artifacts and PIRs are read by four components. The gate's list of required artifacts (`scripts/agentic/artifact-inventory.ts`) could belong to either the store or the gate.
- **Decision:** AnalysisKnowledgeBase owns ArticleType, AnalysisRun, AnalysisArtifact, PriorityIntelligenceRequirement and Methodology. AnalysisGate owns ArtifactDefinition, GateValidationResult and GateCheckResult. AnalysisArtifact holds no reference to ArtifactDefinition: the gate matches a run's files to its inventory by filename, inside the gate, so every entity reference points the same way as the declared dependency (AnalysisGate depends on AnalysisKnowledgeBase) and the model stays acyclic.
- **Consequences:**
  - Positive: the gate's rules (which artifacts are required, at which family, with Mermaid or Pass-2) change in one place, next to the checks that enforce them, which matches the code.
  - Negative: adding an artifact means changing both a template (in the knowledge base) and the gate inventory, as it does today.
  - Security and compliance: the gate is the main content-integrity control (NFR4); keeping its definitions with it avoids a weaker rule set living elsewhere.
- **Alternatives Rejected:**
  - Inventory owned by AnalysisKnowledgeBase: puts the gate's rules in the data store and does not match where the code keeps them.
  - A separate ArticleTypeRegistry component: the registry is one JSON file read through one small helper (`scripts/render-lib/article-types.ts`) with no logic of its own, and it is read alongside the methodologies.
  - AnalysisArtifact referencing ArtifactDefinition: it would add an entity edge from the store to the gate, opposite to the declared dependency, and the code has no such link (`ArtifactFile` in `scripts/render-lib/aggregator/interfaces.ts` does not point to the inventory).

## ADR-005: CIA data crosses from CiaDataSync to the site as published files

- **Context:** The nightly sync writes CSVs into `cia-data/`. The browser reads them at runtime with a GitHub raw fallback (`raw.githubusercontent.com`, listed as an external dependency of BrowserFoundation and CiaDataLibrary). The deploy bakes hero statistics into the HTML.
- **Decision:** CiaDataSync owns CiaCsvExport, ProductionStatistics and CiaSchema. CiaDataLibrary owns CsvSource and CsvContract, which reference the exports. Both CIA interactions with the site are modelled as `async` (file-mediated), not calls.
- **Consequences:**
  - Positive: this matches the code, where the two sides share files and no API. CsvContract makes the handover explicit and testable (`csv-validator.ts`, contract tests).
  - Negative: a column change in Hack23/cia reaches the site through a pull request, and only the contracts catch it, at test or run time.
  - Security and compliance: the GitHub raw fallback means the site can load data that was not deployed with it. That is acceptable today because the data is public. It is recorded for the redesign.
- **Alternatives Rejected:**
  - CiaDataLibrary owns the exports: the browser library would own data it neither fetches nor schedules.

## ADR-006: Carry the documentation changes in a Code Generation step after Domain Design

- **Context:** The person chose a final step for the documentation changes (RA-Q2 = A, OQ1). Changes other than clear cases must wait for approval of the recommendation (FR10.1).
- **Decision:** Code Generation is added to the plan after this stage (DD-Q4 = A). Its plan is the documentation inventory and recommendation. The person approves it at Plan Approval before anything changes. It edits documentation only, never code, pages or generated content (FR10.3, C1, C3). It writes the README scope-and-intent statement and the summary report into existing documents (FR11).
- **Consequences:**
  - Positive: the recommendation gets an explicit approval stop, and each change traces to a plan line (FR10.4).
  - Negative: Code Generation is designed for code. Its plan has to state plainly that the deliverables are documents.
  - Security and compliance: the hard rules still apply. The four core architecture and security documents are never deleted, no new Markdown file is created unless asked, every change is classified as Normal, Standard or Emergency, and human review and DCO sign-off happen at merge.
- **Alternatives Rejected:**
  - A separate piece of work: loses the link between the analysis and the changes it justifies, and the person asked for a final step in this work.
