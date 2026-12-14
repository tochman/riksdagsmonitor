# Intent Backlog

Upstream: `ideation/intent-capture/intent-statement.md` (intent-statement), `ideation/feasibility/feasibility-assessment.md` (feasibility-assessment), `ideation/feasibility/constraint-register.md` (constraint-register).

Prioritisation: MoSCoW, all Must (Q3), ordered dependency-first (Q2, Q5).

| Order | Proto-unit | MoSCoW | Depends on | Delivered in | Story |
|---|---|---|---|---|---|
| 1 | P1 Collect | Must | — | First pull request | US-0206 |
| 2 | P2 Specialists + orchestrator | Must | P1 | First pull request | US-0207 |
| 3 | P3 Quality gate + assembly | Must | P2 | First pull request | US-0207 |
| 4 | P4 Translate | Must | P3 | First pull request | US-0508 |
| 5 | P5 Publish | Must | P3, P4 | First pull request | US-0206 |
| 6 | P7 Election run | Must | P2–P5 | First pull request | US-0208 |
| 7 | 3 measured hand-started runs, each under $4 | Must | P1–P5 merged | After merge | US-0206 |
| 8 | P6 Schedule (+ old `schedule:` triggers removed) | Must | 7 | Second pull request | US-0206 |

## Value stream

Data sources (Render MCP server, official sources) → P1 data bundle → P2 specialists in parallel → P2 orchestrator writes English → P3 gate → P4 Swedish → P5 pull request → maintainer review and merge → Netlify deploy (US-0906) → readers.

## Assumptions & Open Questions

None.
