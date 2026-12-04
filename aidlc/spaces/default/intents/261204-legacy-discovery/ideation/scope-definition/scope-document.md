# Scope Document: Riksdagsmonitor Legacy Discovery

Builds on the approved intent statement (`ideation/intent-capture/intent-statement.md`). Answers referenced as `SD-Q<n>` are from this stage's questions file (`scope-definition-questions.md`); `IC-Q<n>` refers to the intent questions.

## Purpose of This Round

Give the incoming maintainers a reliable understanding of what Riksdagsmonitor does, how it is built and what its documentation is worth, so that changes, starting with a redesign of the public site, can be planned on a sound basis. (Intent statement: Problem Statement, Initiative Trigger.)

## In Scope

| Area | What is covered | Depth | Source |
|------|-----------------|-------|--------|
| Data side | Fetching and processing Riksdag and CIA data | Understood as it is today | IC-Q8, IC-Q22 |
| AI newsroom | How articles are generated and published | Understood as it is today; articles covered by a sample (for example the most recent per article type) | IC-Q8, IC-Q20 |
| Public site and dashboards | Pages, dashboards and their data | Swedish and English copies in depth; the other 12 language copies only listed as to be removed | IC-Q8, IC-Q19 |
| Documentation | Every document in the repository root and in `docs/` | Judged by relevance (describes what the code does today, or is needed to run, change or release); compliance documents judged by whether they match the Hack23 ISMS policies they refer to | IC-Q9, IC-Q23 |
| Documentation changes | Reorganize, merge, archive or delete documents, compliance documents included | Clear cases (an obvious duplicate, for example) at once; larger changes only after the person approves the recommendation; carried out as a final step of this piece of work | IC-Q26, SD-Q1, SD-Q2, SD-Q3 |
| Redesign draft | First draft of the redesigned site's purpose, audiences and the level of analysis per audience | Builds on the understanding gained; how far it goes on levels and pricing is not yet defined | IC-Q16, SD-Q4, SD-Q7 |

## Out of Scope

| Item | Why | Source |
|------|-----|--------|
| Any change to code (including removing the 12 language copies, which are pages, not documents) | The analysis may change documentation only | IC-Q26, IC-Q19 |
| Analyzing each of the other 12 language copies | Only listed as to be removed | IC-Q19 |
| Analyzing every generated article | A sample is enough | IC-Q20 |
| Deciding the pricing of the paid offering | An input for later; not decided in this round | IC-Q25, SD-Q7 |
| Building the redesigned site | No code-building stages in this plan | Intent statement: Initial Scope Signal |

## Minimum Viable Scope

The must-haves of this round are everything except the redesign draft, which may wait for a later round if time runs short (SD-Q4):

- Domain model of the core concepts, checked against the code
- Documentation recommendation (keep, merge, archive, delete) and the documentation changes themselves
- Scope-and-intent statement for newcomers, approved by the person leading the analysis
- Short summary report at the end

## Sequencing

Understanding first (SD-Q5): map the code and the documentation, then write the scope-and-intent statement, then the domain model; the redesign draft comes last and builds on all of it. Documentation changes run as the final step, after the recommendation is approved, except clear cases, which are handled as they are found (SD-Q1, SD-Q3).

There is no fixed deadline (SD-Q6).

## Value Stream

```mermaid
flowchart LR
    A["Code and docs in the repository"] --> B["Reverse engineering: code map"]
    A --> C["Documentation inventory and relevance"]
    B --> D["Practices discovery"]
    B --> E["Scope-and-intent statement"]
    C --> E
    E --> F["Requirements: what the system does today"]
    F --> G["Domain model checked against code"]
    C --> H["Documentation recommendation"]
    H --> I["Documentation changes, after approval"]
    G --> J["Redesign draft: purpose, audiences, levels"]
    G --> K["Summary report"]
    I --> K
    J --> K
```

<!-- Text fallback: The repository's code and docs feed two analyses: a code map (reverse engineering) and a documentation inventory with relevance judgments. The code map feeds practices discovery and, together with the doc inventory, the scope-and-intent statement. That statement feeds requirements (what the system does today), which feed the domain model checked against the code. The doc inventory also feeds the documentation recommendation, which leads to documentation changes after approval. The domain model feeds the redesign draft. The domain model, the doc changes and the redesign draft all feed the final summary report. -->

## Open Points

- **Where the documentation changes run.** The person chose to carry them out as the final step of this piece of work (SD-Q3). The current plan ends with Domain Design and has no step that edits repository files, so a final step for the documentation changes has to be added to the plan, or the changes are made directly after Domain Design is approved.
- **Levels of analysis and pricing in the redesign draft.** Not yet defined (SD-Q7); settled when the redesign draft is written.
- **Priority versus the intent's success list.** The intent lists the redesign draft among its five outcomes; this stage makes it the one outcome that may wait for a later round (SD-Q4).
