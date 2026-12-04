# Initiative Brief: Riksdagsmonitor Legacy Discovery

One-page summary of Ideation, for the go/no-go into Inception. Sources: `ideation/intent-capture/intent-statement.md`, `ideation/intent-capture/stakeholder-map.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`, and this stage's answers (`AH-Q<n>` in `approval-handoff-questions.md`).

## Intent and Problem

The team is taking over maintenance of Riksdagsmonitor, an open-source (Apache 2.0) project. Nobody on the team has a reliable picture of what the system does, there are too many documents to tell which are current, and a trustworthy basis (domain model, scope) is needed before any change is planned. The public site will be redefined (purpose, data shown, UI) around a "run it yourself, or pay us for the analysis" offering, for citizens and voters, journalists and researchers, and teachers and students, in a neutral explanatory tone and in Swedish and English only. (Intent statement.)

## Market Validation

Not part of this plan (no market research stage). The offering's levels of analysis and pricing are still open (scope SD-Q7; intent Q25).

## Feasibility and Risk Highlights

No feasibility stage ran. Risks raised at this stage (AH-Q2):

| Risk | Mitigation | Status |
|------|------------|--------|
| Large repository: some areas mapped less deeply | Depth raised from Standard to Comprehensive at your request (AH-Q2); the code map states its coverage per area | Addressed by the depth change |
| Deleting or merging docs loses content if judged wrong | Git keeps history; only clear cases are acted on before your approval | Not separately confirmed |
| Changing compliance docs may break Hack23 ISMS obligations | Each compliance change is listed with the policy it refers to before it is made | Not separately confirmed |
| Redesign draft may slip to a later round | Accepted at scope (SD-Q4) | Accepted |

## Scope Boundary

In: the data side, the AI newsroom, and the public site and dashboards, all understood as they are today (Swedish and English pages in depth, the other 12 languages listed only, articles sampled); every document in the root and `docs/`, judged for relevance (compliance docs against the Hack23 ISMS policies they cite); documentation changes, compliance docs included. Out: any code change, pricing of the paid offering, building the redesigned site. (Scope document.)

## Concept Visuals

None in this plan (no mockup stage).

## Team Plan

You alone, working with the AI agents (AH-Q3); you decide alone on both the analysis and the redesign (stakeholder map).

## Plan for the Rest of the Work

Remaining stages: Reverse Engineering, Practices Discovery, Requirements Analysis, Domain Design, at Comprehensive depth.

Outcomes with no step in the plan: the documentation changes (must-have), the redesign draft (should-have) and the summary report (must-have). You chose to extend the plan (AH-Q1). The proposed extension could not add Code Generation, the only stage that edits repository files, part-way through this piece of work. You then chose to leave the plan as it is (AH-Q1 follow-up). How those three outcomes are delivered is decided later (see Open Points).

## Go / No-Go Recommendation

**Go** into Reverse Engineering. The understanding outcomes (code map, documentation inventory and recommendation, scope-and-intent statement, domain model) are fully covered by the remaining stages. The documentation changes, the redesign draft and the summary report need a delivery route before Domain Design finishes.

## Open Points

- **Delivery route for the documentation changes, the redesign draft and the summary report.** Options already identified: run Code Generation on its own (`/aidlc --stage code-generation --single`) for the documentation changes; make the changes as a direct task, each listed for you first; a separate piece of work; and the read-only `/aidlc-outcomes-pack` for the summary report at the end.
- **Risk mitigations 2 and 3** (document deletions, compliance documents) were not confirmed separately; they apply unless you change them.
