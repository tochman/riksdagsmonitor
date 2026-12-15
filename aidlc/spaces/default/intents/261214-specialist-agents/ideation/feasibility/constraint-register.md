# Constraint Register

| ID | Type | Constraint | Source |
|---|---|---|---|
| C-01 | Technical | Analysis runs in GitHub Actions as our own TypeScript orchestrator on the plain Claude Messages API (`@anthropic-ai/sdk`); no Tool Runner, Managed Agents or gh-aw | build-vs-buy (Q3) |
| C-02 | Technical | Specialists use Claude Sonnet 5.5; the orchestrator that writes the article uses Claude Opus 5.5; Swedish translation uses Sonnet 5.5 | US-0206, US-0207 |
| C-03 | Technical | The collect step keeps the Render MCP server (`riksdag-regering-ai.onrender.com`) where existing code uses it | Q3 |
| C-04 | Cost | At most $4 per run and $100 a month, the monthly figure set as the Claude Console spend limit | Q2, Q7 |
| C-05 | Cost | The weekday schedule is turned on only after 3 hand-started runs that each stay under $4 | Q2; intent statement Q10 |
| C-06 | Security | The Anthropic API key lives only as a secret of a GitHub environment `newsroom` (no approval); never in the repository or a workflow file | Q1; construction phase rules |
| C-07 | Security | Every workflow job pins actions to a full SHA and starts with `step-security/harden-runner` | project.md Mandated |
| C-08 | Data protection | Only public data from public sources is sent to the API; no reader or member data reaches the pipeline; EU processing where the API allows it | Q5 |
| C-09 | Regulatory | AI-written articles publish only after the maintainer's pull-request review (EU AI Act human editorial control); Swedish press ethics as a voluntary standard | market-trends (Q5) |
| C-10 | Organisational | The maintainer alone decides scope, priority and cost, and reviews every article pull request; Normal changes to `.github/agents/*` and the Copilot MCP config need only the maintainer's approval | intent statement Q6, Q9; project.md |
| C-11 | Organisational | AI-assisted code needs human review and DCO sign-off; every change is classified Normal, Standard or Emergency | project.md Mandated |
| C-12 | Organisational | The old gh-aw news workflows stay in the repository with their schedules switched off | Q4 |
| C-13 | Timeline | No deadline; built after the Netlify move (US-0906) finishes | Q6 |
| C-14 | Quality | Test-first with Vitest; coverage floor lines 80 / statements 80 / functions 70 / branches 70 is never lowered | team.md Testing Posture; project.md Mandated |
| C-15 | Content | Articles in English and Swedish only | intent statement Q4; i18n direction |

## Assumptions & Open Questions

- C-08: whether EU-only processing exists for these models on the Claude API is unconfirmed.
