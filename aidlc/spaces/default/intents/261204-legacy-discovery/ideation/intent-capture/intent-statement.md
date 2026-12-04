# Intent Statement: Understanding Riksdagsmonitor and Redefining Its Public Site

## Problem Statement

The codebase is legacy code, and the team wants an initial scan of its relevant parts (reverse engineering and practices discovery) to get a better understanding for domain design. [desc]

The team also wants to understand the scope and intent of the project so far, and to analyze the structure and relevance of the repository's large body of documentation. [desc]

Three problems weigh roughly equally: nobody on the team has a reliable picture of what the system does and how it is put together; there are too many documents to tell which are current, which describe plans and which are outdated or duplicated; and a trustworthy basis (domain model, scope) is needed before any change is planned. [Q2]

The public site will need to change dramatically: its purpose, the data and information presented to visitors, and its UI design all have to be redefined. [Q8]

## Offering and Business Model

The project is open source under the Apache 2.0 license. [Q15]

The redesigned site will say to visitors: run it yourself, or pay us for the analysis. [Q14]

Different levels of analysis can be offered to different audiences, based on their needs. [Q14]

This offering is an input for the scope stage: the direction is set, and the levels of analysis and the pricing are worked out later, not decided here. [Q25]

## Target Customer

The results of this analysis serve two groups: the person's own team or community, including new contributors they onboard, and the project's original maintainers. [Q3]

The redesigned public site is meant to serve three audiences: citizens and voters who want to follow what their representatives do, journalists and researchers who need reliable data and sources, and teachers and students (civic education). [Q11]

## Success Metrics

The analysis succeeds when it delivers all of the following outcomes. [Q4] [Q6] [Q16]

| Outcome | How it is checked | Source |
|---------|-------------------|--------|
| A domain model of the core concepts | Each concept in the model has been checked against the actual code | [Q4] |
| A recommended structure for the documentation | The recommendation says what to keep, merge, archive or delete | [Q4] |
| A written statement of the project's scope and intent so far | Written for a newcomer to the project; the person leading the analysis reads it and approves it | [Q4] [Q24] |
| A first draft of the redesigned site's purpose | The draft names the new purpose, the audiences, and the level of analysis offered to each, and is handed to the next stages | [Q16] [Q14] |
| A short summary report | Delivered at the end of the analysis, to share with others | [Q6] |

A document counts as relevant when it describes what the code actually does today or is needed to run, change or release the system; compliance documents are judged separately. [Q9]

A compliance document is judged by whether it matches the Hack23 ISMS policies it refers to. [Q23]

## Initiative Trigger

The team is taking over or joining the maintenance of this project. [Q1]

The person wants the coming redesign of the public site raised at this early stage. [Q8]

## Initial Scope Signal

Workflow-selected scope: `bugfix` (workflow-selected; the run is a custom analysis plan built on it, with no code-building stages). [scope]

### User-confirmed product boundary

- Every part of the repository is in scope of this first round of analysis, at the depths set in the bullets that follow. [Q7] [Q19] [Q20]
- The analysis may change documentation only: it may reorganize, merge, archive or delete documents as it recommends; it changes no code. [Q18] [Q26]
- When those changes happen (before or after the person approves the documentation recommendation), and whether compliance documents are included, is left open for the scope stage to settle. [Q26]
- The data side, the AI newsroom and the public site and dashboards matter equally, and all three are understood as they are today, even though the public site will be redefined. [Q8] [Q22]
- The Swedish and English copies of the site are analyzed in depth; the other 12 language copies are only listed as to be removed. [Q19]
- The generated news articles are covered by a sample (for example the most recent per article type), enough to understand how they are made and what they contain. [Q20]
- The analysis begins defining the new purpose and audience of the public site, rather than only describing the site as it is. [Q10]
- The redesigned site keeps publishing analysis and news, with a different focus and design. [Q12]
- That different focus means a more neutral, explanatory tone in place of the current "intelligence" framing, suited to citizens and classrooms, and fewer languages with fewer, deeper articles. [Q13]
- The languages will be narrowed to Swedish and English only. [Q17]

## Assumptions & Open Questions

None.
