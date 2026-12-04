# Code Generation Plan: Documentation Inventory, Recommendation and Changes

## Summary

- Builds: no code. Builds the documentation inventory and recommendation (FR9), makes the recommended documentation changes (FR10), and writes the README scope-and-intent statement and the summary report (FR11).
- Touches: 19 existing documents edited, 5 deleted and 2 archived (all at the repository root, in `docs/`, `cia-data/` and `analysis/`), plus `FR4.3` in this work's `requirements.md`. No code, page, workflow, agent or generated file is touched, and no Markdown file is created.
- Tests: no new test files, because a test file is code (C1). 7 command-line document checks run before the edits (they should fail) and after (they should pass), and the existing test suite is left unchanged.

## What this step delivers, and what it does not

This step's deliverables are documents, not code (ADR-006). Approving this plan approves three things:

1. The inventory and recommendation in Part A (FR9).
2. The changes in Part B, each traced to an inventory row (FR10.4).
3. The draft scope-and-intent statement in Part C, which goes into `README.md` word for word (FR11.1).

Nothing outside Part B changes. Constraints that hold throughout:

- C1 and FR10.3: documentation only.
- C3: no hand edits to generated trees. This includes the generated block between `<!-- ARTICLE-TYPES:BEGIN -->` and `<!-- ARTICLE-TYPES:END -->` in `Article-Generation.md`.
- FR9.5 and the `project.md` hard rules:
  - The four protected documents are kept.
  - No new Markdown file is created.
  - Nothing under `.github/agents/*`, `.github/copilot-mcp*.json` or `copilot-setup-steps.yml` changes.

**Change classification (Hack23 `Change_Management.md`): Standard change.** Documentation updates are pre-approved there, provided three checks hold: a content review, no sensitive information, and link validation. This plan covers the last two with checks 1 to 4 and 7. The content review is the maintainer's review of the pull request. As an AI-assisted change, it also needs human review and DCO sign-off before it merges (`project.md` Mandated). This step does not commit, push or open a pull request unless asked.

## Part A: Inventory and recommendation (FR9)

### How the verdicts were reached

- **Relevance test (FR9.2).** A document is relevant if it describes what the code does today, or is needed to run, change or release the system.
- **Evidence for each verdict:**
  - The dangling-path check in `codekb/riksdagsmonitor/code-quality-assessment.md` (F2), re-run for this plan.
  - The fact drift recorded in `technology-stack.md` (F1).
  - Header review dates (F3).
  - `git grep` for inbound links from pages, scripts, configuration and other documents.
- **Compliance documents (FR9.3).** These were checked against the public Hack23 ISMS repository (`Hack23/ISMS-PUBLIC`, branch `main`), read read-only on 2026-12-04:
  - **Policies that require documents.** `Secure_Development_Policy.md` ("Architecture Documentation Matrix" and "Business Continuity & Lifecycle Documentation") requires every Hack23 repository to keep these documents. Riksdagsmonitor is named as a reference implementation of all of them.
    - `ARCHITECTURE.md`, `DATA_MODEL.md`, `FLOWCHART.md`, `STATEDIAGRAM.md`, `MINDMAP.md`, `SWOT.md`
    - their six `FUTURE_*` counterparts, plus `FUTURE_WORKFLOWS.md`
    - `SECURITY_ARCHITECTURE.md` and `FUTURE_SECURITY_ARCHITECTURE.md`
    - `BCPPlan.md`, `End-of-Life-Strategy.md`, `FinancialSecurityPlan.md`
    - `CRA-ASSESSMENT.md`, `WORKFLOWS.md`, `THREAT_MODEL.md`

    None of these may be deleted or archived under the ISMS, whatever their drift.
  - **Review cycle.** `Information_Security_Policy.md` (v2.1) requires policy reviews at least once a year. 17 project documents declare a "Next Review" date that has already passed (F3). A review needs the document owner (the CEO), so this step does not move any review date. Moving one without a review would make the record false. The overdue reviews are listed as a next step in the summary report.
  - **Broken links.** 31 distinct ISMS files are cited across the compliance documents. 25 exist. The other 6 no longer exist in `ISMS-PUBLIC`:
    - cited in `THREAT_MODEL.md` lines 3298 to 3302 and 3337: `ISO_27001_Annex_A.md`, `NIST_CSF_Mapping.md`, `CIS_Controls_v8.1.md`, `GDPR_Compliance.md`, `EU_AI_Act_Compliance.md`
    - cited in `SECURITY_ARCHITECTURE.md` line 139: `Incident_Response_Policy.md`
  - No compliance document needed the "unverified against ISMS" mark. Every policy it refers to could be fetched or was confirmed missing.
- **Earlier audit.** `analysis/audits/documentation-portfolio-audit-2026-05-03.md` was an earlier drift inventory of the same portfolio. This inventory supersedes its counts but keeps it as ISMS continuous-improvement evidence.

### Recommendation key

- **Keep:** stays where it is. "Keep, fix" means a targeted correction in Part B. "Keep, no change" means it stays as it is in this step.
- **Merge:** content moves into the named target and the document is removed.
- **Archive:** removed from the working tree because it has historical value only. The summary report records the commit (`7013442c`) it can be restored from, and nothing is created in its place.
- **Delete:** removed, with no value worth keeping or regenerable.

No document is recommended for **merge** in this round. Every overlap found (F4) is between documents the ISMS requires, or between a root catalogue and a `.github/` directory README, which would need CEO approval to change.

### Main overview (FR9.6)

**`ARCHITECTURE.md`** becomes the project's main overview.

- **Why it qualifies:** it is protected, required by the ISMS, already holds the "Documentation Portfolio Matrix (ISMS continuous-improvement)", and links every other architecture document.
- **What goes where:** the summary report (FR11.2) goes into that section. `README.md` stays the public entry point and carries the scope-and-intent statement (FR11.1, RA-Q5 = A).
- **To decide instead:** if you want `README.md` as the main overview, say so at approval, and Step 8 writes the report there.

### Inventory: repository root (36 documents)

| ID | Document | Lines | Relevant? Evidence | Recommendation |
|---|---|---|---|---|
| D-01 | `README.md` | 551 | Yes, but drifting. These statements no longer match the code: the AI model ("Claude Opus 4.8"), "91 skills", "1-hour cache" (code: 7-day `DEFAULT_CACHE_TTL`), "2,669+ files" under `news/` (actual 6,142), and the SRI hashes claim (the plugin was removed). The overview describes a daily 14-language newsroom, which is paused (F1; `team.md` Q9). | Keep, fix: B6, B7 |
| D-02 | `ARCHITECTURE.md` | 2,347 | Yes. Required by the ISMS and protected. 3 of 41 cited paths are missing, for example `scripts/render-lib/markdown.ts` and `scripts/data-transformers/policy-analysis.ts`. It names "Claude Opus 4.8". Review overdue (2026-08-06). | Keep, fix: B4, B7; main overview: B8 |
| D-03 | `DATA_MODEL.md` | 3,006 | Yes. Required by the ISMS. 0 missing paths. | Keep, no change |
| D-04 | `FLOWCHART.md` | 1,159 | Yes. Required by the ISMS. 2 of 7 paths missing (`scripts/article-quality-enhancer.ts`, `tests/economic-context-multi-provider.test.ts`). It gives two different Next Review dates. | Keep, fix: B4 |
| D-05 | `STATEDIAGRAM.md` | 1,410 | Yes. Required by the ISMS. 3 of 5 paths missing (`scripts/validate-news-translations.js` and others). It gives two different Next Review dates. | Keep, fix: B4 |
| D-06 | `MINDMAP.md` | 779 | Yes. Required by the ISMS. 2 of 9 paths missing. | Keep, fix: B4 |
| D-07 | `SWOT.md` | 1,090 | Yes. Required by the ISMS. 2 of 13 paths missing (`scripts/load-cia-stats.js`, `scripts/update-stats-from-cia.js`). Review overdue. | Keep, fix: B4 |
| D-08 | `FUTURE_ARCHITECTURE.md` | 2,480 | Strategy, with no counterpart in the code (F5). Required by the ISMS. Its "AGI-powered" roadmap conflicts with the confirmed redesign direction (neutral tone, fewer and deeper articles). | Keep, no change. Rewrite with the redesign draft (FR12). |
| D-09 | `FUTURE_DATA_MODEL.md` | 1,583 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-10 | `FUTURE_FLOWCHART.md` | 1,104 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-11 | `FUTURE_MINDMAP.md` | 1,310 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-12 | `FUTURE_SECURITY_ARCHITECTURE.md` | 1,116 | As D-08. Required by the ISMS and protected. | Keep, no change (FR12) |
| D-13 | `FUTURE_STATEDIAGRAM.md` | 1,254 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-14 | `FUTURE_SWOT.md` | 1,076 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-15 | `FUTURE_THREAT_MODEL.md` | 1,359 | As D-08. Not on the ISMS list, but it is the forward half of `THREAT_MODEL.md`. | Keep, no change (FR12) |
| D-16 | `FUTURE_WORKFLOWS.md` | 1,088 | As D-08. Required by the ISMS. | Keep, no change (FR12) |
| D-17 | `SECURITY_ARCHITECTURE.md` | 3,507 | Yes. Required by the ISMS and protected. One broken ISMS link (`Incident_Response_Policy.md`, line 139). | Keep, fix: B5 |
| D-18 | `THREAT_MODEL.md` | 3,515 | Yes. Required by the ISMS and protected. 6 broken ISMS links (lines 3298 to 3302 and 3337). Review overdue (2026-09-02). Linked from every page footer (`tests/render-lib.test.ts:1323`). | Keep, fix: B5 |
| D-19 | `CRA-ASSESSMENT.md` | 853 | Yes. Required by the ISMS (EU Cyber Resilience Act self-assessment). Its links resolve. Review overdue (2026-08-06). | Keep, no change. The reassessment is the owner's. |
| D-20 | `BCPPlan.md` | 1,034 | Yes. Required by the ISMS. 3 of 4 paths missing (`cia-data/export.json`, `cia-data/raw-export.json`, `tests/imf-client.test.ts`). Review overdue (2026-08-28). | Keep, fix: B4 |
| D-21 | `End-of-Life-Strategy.md` | 511 | Yes. Required by the ISMS. | Keep, no change |
| D-22 | `FinancialSecurityPlan.md` | 314 | Yes. Required by the ISMS where applicable. | Keep, no change |
| D-23 | `SECURITY.md` | 264 | Yes. This is the vulnerability-disclosure policy GitHub shows. Review overdue (2026-05-20). | Keep, no change |
| D-24 | `CODE_OF_CONDUCT.md` | 114 | Yes. Contributor norms. | Keep, no change |
| D-25 | `CONTRIBUTING.md` | 228 | Yes. 0 missing paths and linked from every page footer, but it still says "make your change, add tests", whereas the team affirmed test-first (`team.md` Q4). | Keep, fix: B7 |
| D-26 | `LABELS.md` | 523 | Yes. Describes the GitHub labels the workflows use. | Keep, no change |
| D-27 | `WORKFLOWS.md` | 1,890 | Yes. Required by the ISMS. 0 missing paths, but it names "Claude Opus 4.8" (code: `claude-opus-5.5`). | Keep, fix: B7 |
| D-28 | `TESTING.md` | 852 | Yes. 7 of 23 paths missing, for example `src/browser/cia/visualizations.js` and `tests/imf-client.test.ts`. | Keep, fix: B4 |
| D-29 | `RELEASE_PROCESS.md` | 520 | Yes, but wrong on one point. It says a release deploys to S3 and CloudFront (lines 97 to 98 and 279 to 395). In fact `release.yml` does not deploy to S3; production is a separate manual run of `deploy-s3.yml` (`team.md` Deployment). | Keep, fix: B7 |
| D-30 | `TRANSLATION_GUIDE.md` | 907 | Yes, while the site has 14 languages. 1 of 7 paths missing (`scripts/validate-news-translations.js`, now `.ts`). Linked from every page footer. | Keep, fix: B4 |
| D-31 | `Article-Generation.md` | 1,749 | Yes. This is the newsroom contract (class A), and `npm run check:docs` regenerates part of it. 6 of 71 paths missing, for example `scripts/render-lib/aggregator.ts` and `js/article-charts.mjs`. | Keep, fix: B4, outside the generated block only |
| D-32 | `AGENTS.md` | 1,043 | Yes. A catalogue of the 24 Copilot agents (the count matches). Its skill count reads 91, but there are 92 `SKILL.md` files. | Keep, fix: B7 |
| D-33 | `SKILLS.md` | 1,756 | Yes. Skill catalogue, same count drift (91 vs 92). | Keep, fix: B7 |
| D-34 | `SwedishElection2026PoliticalAttacks.md` | 979 | No. It is newsroom output, not project documentation (F6). The election it covers took place on 2026-09-13. No page, script or document links to it. | Archive: B3 |
| D-35 | `media-framing-analysis.md` | 726 | No. Newsroom output that declares itself expired one week after the 2026 election (2026-09-20). No inbound links. | Archive: B3 |
| D-36 | `PROJECT_DELIVERY_SUMMARY.txt` | 455 | No. A one-off AI task report dated 2025-01-20. All 6 paths it cites are missing. No inbound links. | Delete: B2 |

### Inventory: `docs/` (4 hand-written documents; everything else in it is generated, class G)

| ID | Document | Lines | Relevant? Evidence | Recommendation |
|---|---|---|---|---|
| D-37 | `docs/API_README.md` | 292 | Yes. It is the TypeDoc landing page (`typedoc.json` `"readme"`). | Keep, no change |
| D-38 | `docs/JSDOC_README.md` | 96 | No. It describes JavaScript modules that no longer exist (`stats-loader.js`, `cia-data-loader.js`). The code is TypeScript and documented by TypeDoc. Nothing references it. | Delete: B2 |
| D-39 | `docs/adr/0001-adopt-imf-data-alongside-world-bank.md` | 136 | Yes. One of only two ADRs, and its decision is live. | Keep, no change |
| D-40 | `docs/adr/0002-modular-prompts-and-single-pr-runs.md` | 122 | Yes. Its decision (modular `.github/prompts/`) is live. | Keep, no change |
| G | `docs/api/`, `docs/coverage/`, `docs/test-results/`, `docs/cypress/`, `docs/dependencies/`, `docs/index.html` | about 5.5k files | Generated on each release (C3). | Not hand-edited |

### Inventory: data-folder documents (8)

| ID | Document | Relevant? Evidence | Recommendation |
|---|---|---|---|
| D-41 | `cia-data/README.md` | Yes. Describes the CIA data. 2 of 3 paths missing (`js/risk-dashboard.js` and `js/election-cycle-dashboard.js`, both deleted on 2026-04-25). | Keep, fix: B4 |
| D-42 | `cia-data/ANALYSIS_SUMMARY.md` | No. A one-off "completed tasks" report from 2026-02-09. `cia-data/README.md` covers its content. No inbound links (its only match is itself). | Delete: B2 |
| D-43 | `cia-data/IMPLEMENTATION_SUMMARY.md` | No. The same kind of one-off report. The folder layout it describes is documented in `cia-data/README.md`. No inbound links. | Delete: B2 |
| D-44 | `cia-data/ministry/README.md` | Yes. Describes its data folder. | Keep, no change |
| D-45 | `cia-data/seasonal/README.md` | Yes. Describes its data folder. | Keep, no change |
| D-46 | `data/cia/ministry/README.md` | It belongs to the legacy `data/cia*` tree (TD-03), and its fate follows that tree. | Keep, no change |
| D-47 | `schemas/cia/README.md` | Yes. Describes the CIA schemas used by `validate-data`. | Keep, no change |
| D-48 | `news/metadata/README.md` | Yes. Describes the news metadata files. | Keep, no change |

### Inventory: agent-facing and analysis documents (groups)

| ID | Documents | Relevant? Evidence | Recommendation |
|---|---|---|---|
| D-49 | `.github/prompts/**` (about 2.8k lines) | Yes (class A). Every news workflow imports them. | Keep, no change |
| D-50 | `.github/workflows/README.md` and the 14 `news-*.md` sources | Yes (class A). These are the workflow sources. | Keep, no change. Edits to workflow sources are not documentation (C1). |
| D-51 | `.github/aw/ECONOMIC_DATA_CONTRACT.md`, `SANDBOX_COMMIT_HANDOFF.md` | Yes (class A). Contracts the workflows read. | Keep, no change |
| D-52 | `.github/agents/**` (24 agents plus README) | Yes. Copilot agent profiles. A change to them is a Normal change that needs CEO approval. | Keep, no change |
| D-53 | `.github/skills/**` (92 skills plus READMEs), `.github/copilot-instructions.md`, `.github/copilot-mcp.README.md` | Yes. Agent instructions. | Keep, no change |
| D-54 | `analysis/README.md` | Yes. Artifact taxonomy. 2 of 10 paths missing (`scripts/analysis-framework/*.ts`). | Keep, fix: B4 |
| D-55 | `analysis/methodologies/**`, `analysis/templates/**` | Yes (class A). Executable policy for the newsroom. | Keep, no change |
| D-56 | `scripts/prompts/v2/**` | Unconfirmed. The idea that it is superseded (code-quality F8) does not hold up: `analysis/README.md`, `analysis/methodologies/README.md`, `political-swot-framework.md` and `analysis/templates/README.md` still link it. | Keep, no change. Decide in the redesign. |
| D-57 | `analysis/audits/headers-footers-inventory.md` (15,898 lines) | No. It is output generated by `scripts/audits/inventory-headers-footers.ts` and can be regenerated. | Delete: B2 |
| D-58 | `analysis/audits/documentation-portfolio-audit-2026-05-03.md`, `article-quality-delta-2026-04-29.md` | Yes, as dated ISMS continuous-improvement evidence. | Keep, no change |
| D-59 | `analysis/weekly/*/weekly-synthesis.md`, `analysis/monthly/**`, `analysis/daily/**`, `news/**` | Newsroom product, not documentation. `analysis/daily/**` and `news/**` are class G. | Not hand-edited |

**Totals:** 59 rows covering 48 individual documents and 11 groups. All 40 documents at the repository root and in `docs/` outside class G have a verdict (NFR10). By recommendation:

- Keep with fixes: 19
- Keep with no change: 32 (rows and groups)
- Not hand-edited (generated or product output): 1 row, plus the class G trees in `docs/`
- Archive: 2
- Delete: 5
- Merge: 0

## Part B: Changes (FR10), each traced to Part A

Every Part B step changes only the documents its rows name.

- **Missing path (B4).** When a cited path is missing, it is repointed to its current successor when one exists. A successor is found with `git log --diff-filter=R --follow` or by a module of the same name under `scripts/<name>/`. With no successor, the reference is removed together with the clause that depends on it, and the sentence is rewritten so it still reads correctly.
- **Removal (B2 and B3).** Removals use `git rm`.

## Part C: Draft scope-and-intent statement (FR11.1)

This text replaces three parts of `README.md`: the tagline on line 3, the two description paragraphs on lines 22 and 23, and the "🎯 Mission" section (lines 66 to 78). The badges, links and every later section stay. It is written for a newcomer (NFR11), with terms explained on first use.

> ## 🎯 What Riksdagsmonitor is
>
> Riksdagsmonitor ([riksdagsmonitor.com](https://riksdagsmonitor.com)) is an open-source website (Apache-2.0) that explains what happens in Sweden's parliament, the **Riksdag**. It shows how parties and members vote, what they propose and how that changes over time. Every claim links back to the official record, such as a Riksdag document ID (`dok_id`) or a recorded vote.
>
> It is built from two sources of public data:
>
> - **The Citizen Intelligence Agency (CIA)**, a separate Hack23 open-source platform that collects Swedish political data from 1971 onward. A nightly job copies its published exports (CSV files) into this repository, and the site's dashboards are drawn from them.
> - **The Riksdag's and Government's open data**, which an automated newsroom reads to write analysis articles. The newsroom runs AI agents in GitHub workflows. No article is published unless an automatic quality check (the analysis gate) passes.
>
> **Current status (December 2026).** The site and its dashboards are live and maintained: dependency updates, releases and the nightly data refresh continue. The newsroom has been **paused on purpose** since June 2026, so no new articles are being published. The site is currently offered in 14 languages.
>
> **Where it is going.** The next version is planned to become a calmer, more explanatory site:
>
> - Swedish and English only.
> - A neutral, explanatory tone in place of the current "political intelligence" framing.
> - Fewer, deeper articles.
> - Written for three audiences: citizens and voters; journalists and researchers; and teachers and students.
>
> It stays open source, so anyone can run it themselves, with paid analysis offered on top. This redesign has not been built yet. The documents named `FUTURE_*.md` describe an older roadmap and will be rewritten with it.
>
> The project is non-partisan, collects no personal data from visitors, runs no ads, and is operated under the [Hack23 ISMS](https://github.com/Hack23/ISMS-PUBLIC) (Hack23's public information-security management system).

## Code generation steps

Each step names the inventory rows (D-xx) and requirements it implements. Story traceability: this scope has no user stories, so each step traces to its requirement IDs.

- [x] **Step 1: Project structure and configuration (no change).** Confirm that only the documents named in Part A will change. No configuration file is touched. (C1)
- [x] **Step 2: Verify the check commands.** Run the 7 checks in `unit-test-instructions.md` once to confirm they run in this workspace. Record their exact text. Note: `node_modules` is absent, so no npm script is used. (Testing Contract runner step)
- [x] **Step 3: Red.** Run checks 1 to 7 on the unchanged tree and record each failing output in `code-summary.md`. Checks 1 to 4 must fail at this point, and checks 5 to 7 must already pass. (FR10.4, NFR9)
- [x] **Step 4: B2, delete.** `git rm` these files. (D-36, D-38, D-42, D-43, D-57; FR9.4, FR10.1)
  - `PROJECT_DELIVERY_SUMMARY.txt`
  - `docs/JSDOC_README.md`
  - `cia-data/ANALYSIS_SUMMARY.md`
  - `cia-data/IMPLEMENTATION_SUMMARY.md`
  - `analysis/audits/headers-footers-inventory.md`
- [x] **Step 5: B3, archive.** `git rm` these two files. Their restore commit (`7013442c`) is listed in the summary report (Step 10). (D-34, D-35; FR9.4)
  - `SwedishElection2026PoliticalAttacks.md`
  - `media-framing-analysis.md`
- [x] **Step 6: B4, fix missing code paths.** Edit these documents with the successor rule in Part B, until check 1 reports nothing for them. (D-02, D-04 to D-07, D-20, D-28, D-30, D-31, D-41, D-54; FR10)
  - `ARCHITECTURE.md`, `FLOWCHART.md`, `STATEDIAGRAM.md`, `MINDMAP.md`, `SWOT.md`
  - `BCPPlan.md`, `TESTING.md`, `TRANSLATION_GUIDE.md`
  - `Article-Generation.md`, outside lines 178 to 197
  - `cia-data/README.md`, `analysis/README.md`
- [x] **Step 7: B5, fix broken ISMS links.** (D-17, D-18; FR9.3)
  - **`SECURITY_ARCHITECTURE.md` line 139:** point the link at `Incident_Response_Plan.md`.
  - **`THREAT_MODEL.md` lines 3298 to 3302 and 3337:** the 5 missing framework mapping files are replaced by the one ISMS document that now tracks all of those frameworks: `Compliance_Checklist.md`, the "Multi-framework regulatory compliance tracking" listed in `Information_Security_Policy.md`. Each framework's name stays in the text, so no claim is lost.
- [x] **Step 8: B6, README scope-and-intent statement.** Replace the README overview with the Part C text, word for word. (D-01; FR11.1, FR11.3, NFR11)
- [x] **Step 9: B7, correct stated facts.** (D-01, D-02, D-25, D-27, D-29, D-32, D-33; FR10, NFR9)
  - **`README.md`:**
    - model: "Claude Opus 4.8" becomes the model configured in the workflows, `claude-opus-5.5`, checked in `.github/workflows/news-*.md` at build time
    - "91 skills" becomes 92
    - "1-hour cache" becomes the actual cache times: 7 days by default (`DEFAULT_CACHE_TTL`), 24 hours on the committees dashboard
    - "2,669+ files" becomes the current count from `git ls-files news | wc -l`
    - the SRI claim about first-party assets is removed (`vite.config.js` documents that SRI was dropped)
    - every other number in the stack table is checked against `technology-stack.md` (F1)
  - **`ARCHITECTURE.md` and `WORKFLOWS.md`:** correct the model name, and the workflow count where one is stated (53 = 25 + 14 + 14).
  - **`RELEASE_PROCESS.md`:** state that a release does not deploy to S3 and that production deploys are a separate manual run of `deploy-s3.yml` by the maintainer. Move the S3 and CloudFront sections under that heading. (`team.md` Deployment)
  - **`AGENTS.md` and `SKILLS.md`:** correct the skill count to 92.
  - **`CONTRIBUTING.md`:** change "make your change, add tests" to the affirmed order: write a failing test first, make it pass, then tidy up (`team.md` Testing Posture).
- [x] **Step 10: B8, summary report in the main overview.** In `ARCHITECTURE.md`, add a "Documentation review, December 2026" subsection under "📋 Documentation Portfolio Matrix (ISMS continuous-improvement)". It covers three things in about 30 lines, readable by a newcomer (FR11.2, FR11.3, NFR11):
  - **What was found:**
    - drift between documents and code (F1, F2)
    - 17 overdue reviews (F3)
    - 6 broken ISMS links
    - newsroom output stored among the engineering documents
  - **What was changed:** Steps 4 to 9, with the archive restore commit `7013442c`.
  - **What is recommended next:**
    - the owner's overdue reviews (listed by document and date)
    - rewriting the `FUTURE_*` set with the redesign (FR12)
    - the code findings left out of scope: unescaped `innerHTML`, unpinned `@playwright/mcp@latest`
    - deciding the fate of `scripts/prompts/v2/` and `data/cia*`
- [x] **Step 11: Correct this work's own record.** In `inception/requirements-analysis/requirements.md`, FR4.3, change "14 article types" to 13, and note that the 14th newsroom workflow is the translation job. (Domain Design finding; NFR9)
- [x] **Step 12: Green.** Run checks 1 to 7 again. All must pass. Record the passing output in `code-summary.md`. (FR10.4)
- [x] **Step 13: Refactor.** Read every edited passage once more for flow, broken Markdown tables and Mermaid blocks touched by an edit, then re-run checks 1 to 7. (NFR11)
- [x] **Step 14: Documentation and traceability.** Write `code-summary.md` (files changed, the Red and Green outputs, any deviation) and `traceability.json` (FR9 to FR11 and NFR9 to NFR11 mapped to the edited documents; FR12 deferred). (FR10.4)

**Tests:** these are the 7 checks in `unit-test-instructions.md`, one per requirement group:

- FR9.5 and the protected documents
- FR10.3 and C3
- FR10.1 removals
- B4
- B5
- FR11.3
- the stale facts

The existing Vitest and Cypress suites are not affected, because no code, page or test changes. `tests/render-lib.test.ts:1323` expects page footers to link `THREAT_MODEL.md`, `TRANSLATION_GUIDE.md` and `CONTRIBUTING.md`, and all three are kept. CI runs the full suite on the pull request.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:6e8bdde744d35f41c8620b2a2ac3efc9ad8742b33d32f0b1c6289641cb97220a",
  "contract_sha256": "sha256:e022460c3230a01a3406cbf08af751241cdefba3fd87890b9a969ec68642e490"
}
```

**How the contract applies here.** None of the five testable code layers is touched, because this step changes documents only (C1). Adding a Vitest test would mean adding code, which C1 rules out. The contract's TDD order still holds:

- **Red:** the document checks run first and must fail on the unchanged tree (Step 3).
- **Green:** the edits make them pass (Step 12).
- **Refactor:** a readability pass, run with the checks still passing (Step 13).
