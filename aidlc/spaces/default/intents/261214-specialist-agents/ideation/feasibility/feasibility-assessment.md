# Feasibility Assessment

Upstream: `ideation/intent-capture/intent-statement.md` (intent-statement), `ideation/market-research/competitive-analysis.md` (competitive-analysis), `ideation/market-research/market-trends.md` (market-trends), `ideation/market-research/build-vs-buy.md` (build-vs-buy).

## Verdict

Feasible, with the cost ceiling as the main risk to watch. The work delivers US-0206, US-0207 and US-0208 (intent-statement) on a stack the repository already runs: TypeScript scripts, GitHub Actions and pull requests. The new part is a small orchestrator on the plain Claude Messages API (build-vs-buy).

## Technical viability

| Area | Assessment | Source |
|---|---|---|
| Orchestrator | Parallel Sonnet 5.5 specialist requests and one Opus 5.5 request per run, from TypeScript with `@anthropic-ai/sdk`; no agent loop | build-vs-buy |
| Runtime | GitHub Actions; a run takes minutes, the reason an Edge Function was ruled out (US-0207 notes) | build-vs-buy |
| Credentials | An Anthropic API key as a secret of a new GitHub environment `newsroom` with no approval, so schedules start on their own | Q1 |
| Data | The collect step keeps the third-party Render MCP server where existing code uses it, plus the official sources the fetch scripts already call | Q3 |
| Publishing | One pull request per run with English and Swedish content, reviewed by the maintainer, deployed to Netlify after merge | intent-statement; US-0906 |
| Cost | $4 per run at most and $100 a month (Console spend limit); prompt caching and the Batches API at half price | Q2, Q7, build-vs-buy |
| Data protection | Only public data goes to the API; EU processing where the API allows it | Q5 |

## Cost check

A weekday schedule is about 22 runs a month. At the $4 ceiling that is about $88, inside the $100 monthly limit (Q7). At list prices, $4 buys for example about 0.5 M Sonnet input tokens across all specialists plus 0.1 M Opus input and 20 k Opus output per run, before the Batches discount (market-trends).

## Risk analysis

See `raid-log.md` for the full list. The three that decide success:

1. A run costs more than $4, or the month reaches $100 and later runs fail until the next month (Q2, Q7).
2. The Render MCP server is a third-party dependency outside our control; if it is down, the collect step has no Riksdag data (Q3).
3. The analysis does not reach the archive's quality, which is the maintainer's judgement (intent-statement, Success Metrics).

## Timing

No deadline. The Netlify move (US-0906) finishes first, then this work is built; the planning stages continue meanwhile (Q6).

## Assumptions & Open Questions

- Whether the Claude API offers EU-only processing for these models is to be checked in design; until then requests use the API's default region (Q5).
- Only one script (`scripts/scb-client.ts`) calls an onrender.com host directly; the Riksdag MCP server was used by the gh-aw agents through their MCP configuration, so the collect step needs a client for it (Q3).
