# Team Assessment

Upstream: `ideation/scope-definition/scope-document.md` (scope-document), `ideation/scope-definition/intent-backlog.md` (intent-backlog), `ideation/feasibility/feasibility-assessment.md` (feasibility-assessment).

## Availability

| Member | Role | Availability | Source |
|---|---|---|---|
| Maintainer | Reviews and merges every pull request; sets the Anthropic API key and Console spend limit; starts the 3 measured runs; judges article quality; turns on the schedule | Part-time, the project's only human | Q1, Q3; team.md Way of Working |
| Claude (AI-assisted sessions) | Writes the code, tests and workflows for P1–P7 | On demand | Q1 |

No competing team draws on the same people; the Netlify move (US-0906) finishes first (feasibility-assessment, Timing).

## Capacity allocation

The build waits for US-0906; then Claude builds P1–P5 and P7 into one pull request, and the maintainer's review of that pull request is the main human effort (scope-document, Delivery boundary).

## RACI

| Activity | Responsible | Accountable | Consulted | Informed |
|---|---|---|---|---|
| Code, tests, workflows (P1–P7) | Claude | Maintainer | — | — |
| Review and merge | Maintainer | Maintainer | — | — |
| API key, `newsroom` environment, Console spend limit | Maintainer | Maintainer | Claude (setup steps) | — |
| Measured runs and cost check | Maintainer | Maintainer | Claude (run log) | — |
| Article quality judgement | Maintainer | Maintainer | — | Readers |
| Turning on the schedule | Maintainer | Maintainer | — | — |

## Onboarding checklist

- [ ] Anthropic Console account with a $100 monthly spend limit (feasibility-assessment)
- [ ] API key stored as a secret of the GitHub environment `newsroom` (feasibility-assessment)
- [ ] US-0906 finished, so merged articles deploy (feasibility-assessment)

## Assumptions & Open Questions

None.
