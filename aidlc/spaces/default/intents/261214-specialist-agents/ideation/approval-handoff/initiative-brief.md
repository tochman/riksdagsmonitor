# Initiative Brief: restart the newsroom with specialist agents

Upstream: `ideation/intent-capture/intent-statement.md` (intent-statement), `ideation/intent-capture/stakeholder-map.md` (stakeholder-map), `ideation/scope-definition/scope-document.md` (scope-document), `ideation/scope-definition/intent-backlog.md` (intent-backlog), `ideation/market-research/competitive-analysis.md` (competitive-analysis), `ideation/feasibility/feasibility-assessment.md` (feasibility-assessment), `ideation/feasibility/constraint-register.md` (constraint-register), `ideation/team-formation/team-assessment.md` (team-assessment).

## Intent

Restart riksdagsmonitor's newsroom, paused since June 2026, with specialist agents and an orchestrator on the maintainer's own Anthropic account: better analysis at a cost the maintainer controls (US-0206, US-0207, US-0208, US-0508; intent-statement).

## Market validation

No competitor matters for this work; it restarts our own newsroom (competitive-analysis). Build our own orchestrator on the plain Messages API, with prompt caching and the Batches API (build-vs-buy). Articles publish only after the maintainer's review, which meets the EU AI Act's human editorial control; Swedish press ethics as a voluntary standard (market-trends).

## Feasibility and risks

Feasible on the existing stack (feasibility-assessment). Main risks: a run over $4, the month reaching $100, the Render MCP server down, articles below the archive's quality, a leaked API key; all acknowledged with mitigations (raid-log; Q3).

## Scope

Seven must-have parts. First pull request: P1 collect, P2 specialists and orchestrator, P3 quality gate, P4 Swedish translation, P5 publish, P7 election run. Then 3 measured runs under $4 each, then P6 the weekday schedule (scope-document, intent-backlog). The 13 scheduled old news workflows were switched off on GitHub on 2026-12-14.

## Concept visuals

None: the work changes no pages, so Rough Mockups was skipped.

## Team plan

Claude writes the code, in parallel where parts are independent; the maintainer reviews, merges, owns the API key and spend limit, runs the measured runs, judges the articles and turns on the schedule (team-assessment).

## Budget

Up to $100 a month on the Anthropic account from the first measured run, with the Console spend limit set before it (Q2).

## Recommendation

**Go** for Inception now; the build starts after US-0906 is finished (Q1).

## Assumptions & Open Questions

- EU-only processing on the Claude API is unconfirmed (constraint-register C-08).
