# Scope Document: restart the newsroom with specialist agents

Upstream: `ideation/intent-capture/intent-statement.md` (intent-statement), `ideation/feasibility/feasibility-assessment.md` (feasibility-assessment), `ideation/feasibility/constraint-register.md` (constraint-register).

## In scope

All seven parts are must-have (Q3; intent-statement: nothing is left out).

| Part | What it delivers | Story |
|---|---|---|
| P1 Collect | The collect step writes one dated data bundle from the existing fetch scripts and the Render MCP server, without calling any AI model | US-0206 |
| P2 Specialists + orchestrator | Five Sonnet 5.5 specialists (documents; votes and coalitions; economy; outlook and risks; stakeholders) run in parallel and hand over in one schema; Opus 5.5 writes the English article; tokens and cost per agent recorded | US-0207 |
| P3 Quality gate + assembly | The gate checks stubs, the executive brief's structure, `validate-article` and English-only text; only files in the aggregation order publish | US-0207 |
| P4 Translate | The whole article is translated into Swedish with Sonnet 5.5 | US-0508 |
| P5 Publish | One pull request per run with English and Swedish content and a short summary of tokens, cost and which specialists answered | US-0206 |
| P6 Schedule | One run per weekday, turned on after 3 hand-started runs that each cost under $4; the old gh-aw news workflows' `schedule:` triggers removed from their files | US-0206 |
| P7 Election run | One hand-started run with an election 2026 specialist added, producing one article on the election and the new term | US-0208 |

## Delivery boundary

- The first deliverable is P1–P5 and P7 in one pull request; the schedule (P6) follows after the measured runs (Q1, Q5).
- Build order: P1, P2, P3, P4, P5, P7, then the 3 measured runs, then P6 (Q2, Q5).
- The 13 scheduled old gh-aw news workflows were switched off on GitHub on 2026-12-14 with their files unchanged; P6 removes their `schedule:` triggers. The old workflows stay in the repository (Q4, Q5; constraint-register C-12).

## Out of scope

- No change to Copilot settings or the old workflows' model to repair the old newsroom (market-research diary).
- Languages other than English and Swedish (constraint-register C-15).
- Reader or member data in the pipeline (constraint-register C-08).

## Constraints carried

At most $4 a run and $100 a month; API key in the `newsroom` environment; built after US-0906 finishes; test-first with the coverage floor kept (constraint-register C-04, C-06, C-13, C-14; feasibility-assessment).

## Assumptions & Open Questions

- One pull request for P1–P5 and P7 will be large; reviewing it is the maintainer's task (Q1, Q5).
