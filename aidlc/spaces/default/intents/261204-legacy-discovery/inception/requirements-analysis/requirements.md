# Requirements: Riksdagsmonitor Legacy Discovery

These requirements have two parts (Q1 = A):

- **Part A: the system as it is today.** These are as-built requirements reconstructed from the code at commit `7013442c`. They say what Riksdagsmonitor does now, so that Domain Design can check its model against something testable. They describe the system; they are not a request to build anything.
- **Part B: this round's deliverables.** These are what the analysis itself must produce.

Questions are referenced as `RA-Q<n>` (this stage's `requirements-analysis-questions.md`), `IC-Q<n>` (intent capture) and `SD-Q<n>` (scope definition). Practices are cited as `PD-Q<n>` (practices discovery).

## Sources

| Source | Path | What it gave |
|---|---|---|
| Initial description | `aidlc/spaces/default/intents/261204-legacy-discovery/project-description.json` | The original request: scan the code, understand scope and intent, analyze the documentation |
| Intent statement | `ideation/intent-capture/intent-statement.md` | Problem, success outcomes, audiences, offering direction, product boundary |
| Scope document | `ideation/scope-definition/scope-document.md` | In/out of scope, depths, minimum viable scope, sequencing, open points |
| Business overview | `aidlc/spaces/default/codekb/riksdagsmonitor/business-overview.md` | Verified capabilities, business rules, ubiquitous language, candidate entities |
| Architecture | `aidlc/spaces/default/codekb/riksdagsmonitor/architecture.md` | Components, data flow, interaction diagrams, design decisions, security notes |
| Code structure | `aidlc/spaces/default/codekb/riksdagsmonitor/code-structure.md` | Source tree, documentation map (4 layers) |
| Team practices | `inception/practices-discovery/team-practices.md` | Testing posture, deployment, code style, hard rules (via `project.md`) |
| Code quality assessment | `aidlc/spaces/default/codekb/riksdagsmonitor/code-quality-assessment.md` | Documentation relevance classes A to G, drift findings |

## Intent Analysis

The team is taking over maintenance of Riksdagsmonitor (IC-Q1). Nobody has a reliable picture of the system, and its documentation is too large to trust (IC-Q2). Before planning any change, starting with a full redesign of the public site (IC-Q8), they need four things:

1. An accurate description of what the system does today.
2. A domain model checked against the code.
3. A verdict on every document.
4. A plain statement of the project's scope and intent so far.

A first draft of the redesigned site's purpose comes last and may slip to a later round (SD-Q4).

**Assessment.**
- **Clarity:** well-defined outcomes (intent success table).
- **Type:** discovery and documentation clean-up. No code changes.
- **Scope:** system-wide: data side, AI newsroom, public site, documentation.
- **Complexity:** complex. There are 27,591 tracked files, over 95% of them generated, plus 14 languages and an agentic content pipeline.
- **Depth:** Comprehensive.

## Part A: Functional Requirements (the system as it is today)

The newsroom is paused on purpose (PD-Q9). Part A describes the behaviour the code implements, which last produced content on 2026-06-13.

### FR1: Parliamentary and economic data acquisition

- **FR1.1:** The system shall fetch parliamentary documents, votes and speeches from the `riksdag-regering` MCP server over JSON-RPC 2.0, with retry, timeout and an error envelope. It stores results under `analysis/daily/<date>/<subfolder>/documents/` with a `data-download-manifest.md`.
  - Given the MCP server rejects or times out a call, when the downloader runs, then the call is queued in `data/mcp-retry-queue.json` and the other calls continue.
- **FR1.2:** Before each newsroom run, the system shall write IMF context to `data/imf-context.json`, or write `data/imf-unavailable.flag` when IMF cannot be reached. It also writes context from World Bank, SCB, Riksbank, Statskontoret and polling sources for the agent to cite.
- **FR1.3:** The system shall normalise parliamentary document types (`doktyp`: proposition, motion, betänkande, interpellation, fråga, SOU/Ds) and identify each document by `dok_id`.

### FR2: CIA data synchronisation

- **FR2.1:** Every day at 03:30 UTC, the system shall refresh `cia-data/**` from the `Hack23/cia` CSV exports and open a pull request with the changes.
  - Given the export is unchanged, when the job runs, then no data change is proposed. *(as-built behaviour to be confirmed in Domain Design)*
- **FR2.2:** At deploy, the system shall bake CIA headline statistics into the homepage HTML (`bake-stats-html.ts`).

### FR3: AI analysis production and quality gate

- **FR3.1:** For each article type, a scheduled agentic workflow shall run Claude through `.github/prompts/00` to `07`, `analysis/methodologies/` and `analysis/templates/`. It writes the required analysis artifacts per run: 9 for a single-type run, 14 for a Tier-C run.
- **FR3.2:** The analysis gate (`scripts/agentic/analysis-gate.ts`) shall block article generation unless every check group passes:
  - artifact existence
  - per-document coverage
  - no stubs
  - evidence citations
  - Mermaid validity
  - Pass-2 evidence
  - Family C/D structure
  - PIR status
  - Statskontoret evidence
  - Given an artifact containing `TODO:`, `AI_MUST_REPLACE` or `[REQUIRED]`, when the gate runs, then the run fails and no article is generated.
  - Given an analytical claim with no `dok_id`, named actor, vote count or primary-source URL, when the gate runs, then the evidence-citations check fails.
- **FR3.3:** The system shall roll Priority Intelligence Requirements (PIRs) forward across runs (`scripts/roll-forward-pirs/`, `schemas/pir-status.schema.json`).

### FR4: Article publication

- **FR4.1:** From gated artifacts, the system shall aggregate one `article.md` per run and render it to sanitised static HTML at `news/<date>-<slug>-<lang>.html`, using a custom sanitise schema.
- **FR4.2:** The system shall publish the executive brief in 14 languages (en, sv, da, no, fi, de, fr, es, nl, ar, he, ja, ko, zh), with right-to-left layout for ar and he.
  - Given a missing or partial translation, when the translation validators run, then publication is blocked.
- **FR4.3:** The system shall support the 13 article types listed in `analysis/article-types.json`. Each entry has a horizon, lookback, word floor, IMF policy and workflow. (Corrected from 14 at Code Generation, 2026-12-04: the registry holds 13 entries; the 14th newsroom workflow is the translation job, `news-translate`, which is not an article type.)
- **FR4.4:** The system shall regenerate the news index, RSS feeds, sitemap and JSON-LD with `hreflang` alternates in `prebuild`.
- **FR4.5:** The system shall open one pull request per article type through safe outputs. When the agent cannot, the PAT fallback workflow opens it instead.

### FR5: Public site and dashboards

- **FR5.1:** The homepage shall show hero statistics and 11 lazily loaded dashboards. Each dashboard loads when it scrolls into view (IntersectionObserver).
- **FR5.2:** The site shall offer 9 standalone dashboard pages, the CIA Intelligence Dashboard, the politician dashboard (349 current MPs, risk profiles) and the political-intelligence index. Each exists in 14 language copies.
- **FR5.3:** Dashboards shall fetch CIA CSVs from the same origin and fall back to GitHub raw URLs. Loads retry 3 times with exponential backoff and use a `localStorage` cache (default time-to-live 7 days) with quota eviction.
  - Given the same-origin CSV is unreachable, when a dashboard loads, then it fetches the GitHub raw copy.
  - Given both sources fail, when a dashboard loads, then it shows an error state rather than an empty chart. *(to be confirmed against the code in Domain Design)*
- **FR5.4:** The site shall collect no personal data. There are no accounts, forms, ads or tracking; `localStorage` holds only the cache and the theme.

### FR6: Build, release and deploy

- **FR6.1:** A manual `deploy-s3.yml` dispatch, made only by the maintainer, shall run the prebuild chain, the Vite build and minification. It then syncs to S3 behind CloudFront (us-east-1) through the GitHub OIDC role, invalidates the CloudFront cache and probes the production domain.
  - Given the post-deploy probe fails, when the deploy runs, then the deploy is marked failed.
- **FR6.2:** A manual `release.yml` dispatch with a `vX.Y.Z` version shall:
  - bump `package.json`, tag the release and push to `main`
  - run the unit tests and the sharded end-to-end tests
  - produce an SBOM and SLSA attestations
  - create the GitHub Release
  - deploy GitHub Pages as the disaster-recovery mirror
  - publish the `riksdagsmonitor` npm package with provenance

  It shall not deploy to S3.

### FR7: Reusable package

- **FR7.1:** The system shall publish its browser utilities (theme, chart factory, resilient data loader, CIA loaders, dashboards) as the npm package `riksdagsmonitor`.

## Part B: Functional Requirements (this round's deliverables)

### FR8: Domain model checked against the code

- **FR8.1:** The domain model shall cover the core concepts of all three areas, the data side, the AI newsroom and the public site, with equal weight (IC-Q8, IC-Q22).
- **FR8.2:** Each concept shall cite the code element it was checked against (file and type or function), or be marked "not found in code" (intent success table, IC-Q4).
  - Given a concept that appears only in documentation, when the model is reviewed, then it is marked "documentation only", not presented as implemented.
- **FR8.3:** Every as-built requirement in Part A shall map to at least one domain concept. A requirement that maps to none is listed as a gap.

### FR9: Documentation inventory and recommendation

- **FR9.1:** The inventory shall list every document in the repository root and in `docs/` (scope document), plus the agent-facing documents under `.github/` and `analysis/` already mapped in `code-structure.md`. Each entry carries a relevance verdict.
- **FR9.2:** A document is relevant when it describes what the code does today, or is needed to run, change or release the system (IC-Q9). Each verdict names the evidence: a code path, a broken reference, or a stale version.
- **FR9.3:** Compliance documents shall be judged against the public Hack23 ISMS policies they refer to, read read-only from GitHub (IC-Q23, RA-Q4).
  - Given a referenced ISMS policy cannot be fetched, when the document is judged, then it is marked "unverified against ISMS" with the reason.
- **FR9.4:** For every document, the recommendation shall say keep, merge (naming the target), archive or delete, with a one-line reason (intent success table).
- **FR9.5:** The recommendation shall respect the confirmed hard rules:
  - It never proposes deleting `SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md`, `FUTURE_SECURITY_ARCHITECTURE.md` or `ARCHITECTURE.md`.
  - It never proposes a new Markdown file unless the person explicitly asks for one (`project.md` Forbidden).
- **FR9.6:** The recommendation shall name the document that becomes the project's main overview (needed by FR11.2; RA-Q5).

### FR10: Documentation changes

- **FR10.1:** Clear cases, such as an obvious duplicate, may be changed as they are found. All other changes wait for the person's approval of the recommendation (SD-Q1, SD-Q2).
- **FR10.2:** The approved changes shall run as a final step of this piece of work, after Domain Design (SD-Q3, RA-Q2 = A).
- **FR10.3:** Documentation changes shall touch documentation only. No code, page or generated content changes (IC-Q18, IC-Q26).
  - Given a document is generated (class G), when the changes are made, then it is not hand-edited.
- **FR10.4:** Each change shall be traceable to its line in the approved recommendation.

### FR11: Scope-and-intent statement and summary report

- **FR11.1:** The scope-and-intent statement shall be written for a newcomer to the project and approved by the person leading the analysis (IC-Q4, IC-Q24). It replaces the outdated overview in `README.md` (RA-Q3 = C, RA-Q5 = A).
- **FR11.2:** The short summary report (IC-Q6) shall go into the document the recommendation names as the main overview (FR9.6). It covers what was found, what was changed, and what is recommended next.
- **FR11.3:** Neither deliverable creates a new Markdown file (`project.md` Forbidden; RA-Q3).

### FR12: Redesign draft (may wait for a later round)

- **FR12.1:** The draft shall name the redesigned site's new purpose, its three audiences (citizens and voters, journalists and researchers, teachers and students) and the level of analysis offered to each (IC-Q11, IC-Q14, IC-Q16).
- **FR12.2:** The draft shall reflect the confirmed direction (IC-Q12, IC-Q13, IC-Q17):
  - Swedish and English only.
  - A neutral, explanatory tone in place of the "intelligence" framing.
  - Fewer, deeper articles.
  - Open source, so visitors can run it themselves or pay for analysis.
- **FR12.3:** Levels of analysis and pricing are left open unless the person settles them when the draft is written (SD-Q7).

## Non-Functional Requirements

### Part A: as-built quality attributes (to be preserved by any later change)

- **NFR1 (Testing):** Unit-test coverage stays at or above lines 80%, statements 80%, functions 70%, branches 70%, enforced in CI by `npm run test:coverage` (`vitest.config.js`; `project.md` Mandated).
- **NFR2 (Supply chain):** Every GitHub Actions step is pinned to a full commit SHA and every job starts with `step-security/harden-runner` (`project.md` Mandated).
- **NFR3 (Cloud access):** AWS deploys use the GitHub OIDC role only; no static access keys exist in the repository or workflows (`project.md` Mandated).
- **NFR4 (Content integrity):** No article is published unless the analysis gate passes (FR3.2), and rendered HTML passes the sanitise schema (FR4.1).
- **NFR5 (Accessibility):** Pages meet WCAG 2.1 AA: 4.5:1 text contrast, and every function works by keyboard (`team-practices.md` Code Style).
- **NFR6 (Type safety):** TypeScript `strict` is on in every tsconfig and the `any` type is never used, enforced by ESLint as a blocking CI step.
- **NFR7 (Privacy):** No end-user personal data is collected or stored (FR5.4).
- **NFR8 (Availability):** GitHub Pages serves as the disaster-recovery mirror of production (FR6.2). No uptime target is defined today; see Open Questions.

### Part B: deliverable quality

- **NFR9 (Verifiability):** Every claim in the domain model, the inventory and the scope-and-intent statement names its source (a code path, commit or document). Claims taken only from documentation are labelled as such.
- **NFR10 (Completeness of inventory):** 100% of Markdown and text documents in the repository root and `docs/` (excluding class G generated trees) appear in the inventory with a verdict.
- **NFR11 (Readability):** The scope-and-intent statement and summary report are readable by a newcomer without prior knowledge of the project. Terms of art (CIA, PIR, dok_id, Riksdag terms) are explained on first use.
- **NFR12 (Language coverage):** The Swedish and English site copies are analyzed in depth. The other 12 languages are only listed as to be removed (IC-Q19).

## Constraints

- **C1:** The analysis changes documentation only, never code (IC-Q18, IC-Q26).
- **C2:** The confirmed hard rules in `aidlc/spaces/default/memory/project.md` apply, notably:
  - no deleting the four core architecture and security documents
  - no new Markdown file unless the person asks
  - every change classified as Normal, Standard or Emergency
  - human review and DCO sign-off on AI-assisted changes
  - CEO approval for Normal changes to `.github/agents/*`, MCP config and `copilot-setup-steps.yml`
- **C3:** Generated content (class G: `docs/api|coverage|test-results|cypress|dependencies`, `analysis/daily/**`, `news/**`) is never hand-edited.
- **C4:** Hack23 ISMS policies are read read-only from their public GitHub repository (RA-Q4).
- **C5:** There is no fixed deadline (SD-Q6).

## Assumptions

- **A1:** Part A reflects the code at commit `7013442c`. Behaviour marked *(to be confirmed)* is re-checked during Domain Design. *Reason:* parts of `scripts/` (541 files) were read at header and key-function level, not line by line.
- **A2:** The newsroom's behaviour is described as implemented even though it is paused on purpose (PD-Q9). *Reason:* the code is intact and the redesign keeps publishing analysis and news (IC-Q12).
- **A3:** AWS resources (bucket, CloudFront, WAF, eu-west-1 replica) exist as documented but cannot be verified from code. *Reason:* the repository contains no infrastructure-as-code.
- **A4:** The documentation relevance classes A to G in `code-quality-assessment.md` are the starting point for FR9. Each verdict is still re-checked. *Reason:* classes marked "hypothesis" (some of class F) need confirmation.
- **A5:** "Final step" for documentation changes (FR10.2) means a step added to this piece of work's plan after Domain Design. *Reason:* RA-Q2 = A. How that step is added is settled when Domain Design closes.

## Out of Scope

- Any change to code, pages or generated content, including removing the 12 language copies (IC-Q19, IC-Q26).
- Analyzing each of the other 12 language copies in depth (IC-Q19).
- Analyzing every generated article; a sample per article type is enough (IC-Q20).
- Deciding pricing for the paid offering (IC-Q25, SD-Q7).
- Building the redesigned site (scope document).
- Fixing the security findings (unescaped `innerHTML` in dashboards, the unpinned `@playwright/mcp@latest`). They are recorded for a later piece of work.
- Closing the practice gaps: TDD adoption, counting dashboards in coverage, staging with deploy-on-merge, ESLint stylistic rules (`team-practices.md`).

## Open Questions (for later stages)

- **OQ1:** How the final documentation-change step is added to the plan (A5). Settle when Domain Design is approved.
- **OQ2:** Whether an availability target (NFR8) should be set for the redesigned site. This belongs to the redesign, not this round.
- **OQ3:** Behaviour marked *(to be confirmed)* in FR2.1 and FR5.3. Domain Design verifies it against the code.
- **OQ4:** Levels of analysis per audience and their pricing (FR12.3).
