# Build vs. Buy: the analysis step

## Decision

Build: our own TypeScript orchestrator in GitHub Actions on the plain Claude Messages API with `@anthropic-ai/sdk`. The orchestrator starts the specialist calls (Claude Sonnet 5.5) in parallel, collects their handoffs and passes them to the orchestrator model (Claude Opus 5.5), which writes the article. No agent loop and no tools (Q3; US-0207).

## Options considered

| Option | What it is | Why not chosen / chosen |
|---|---|---|
| A. Own orchestrator, plain Messages API | One request per specialist, run in parallel from TypeScript; one Opus request for the article | **Chosen** (Q3): the least code we own for a fixed pipeline, no beta dependency, runs where the repository's scripts and the pull request live |
| B. As A with the SDK's Tool Runner | Specialists can call tools in a loop (for example fetch one more document) | Not chosen (Q3): each specialist reads a fixed part of the day's data bundle, so a tool loop adds cost and turns without need |
| C. Claude Managed Agents | Anthropic hosts the agent loop, a sandbox per run and the schedule | Not chosen (Q3): in beta, billed for session runtime on top of tokens, and it would move the run out of GitHub Actions, away from the scripts and the pull request |
| D. GitHub agentic workflows (gh-aw), `engine: claude` | Today's setup with one agent per specialist | Not chosen (Q3): it is the agent-loop setup whose cost and control problems paused the newsroom (intent statement, Problem Statement) |

## Cost levers the design counts on

- **Prompt caching** of each role's short guide, so repeated runs read it at a tenth of the input price (Q4).
- **Message Batches API** for the daily runs at half price, since a daily article can wait for the batch to finish (Q4).

## Consequences

- The orchestrator code, its retries and its cost logging are ours to maintain (Q3).
- Batch results arrive asynchronously and in any order, so the orchestrator keys each specialist's result by its own id and waits for the batch to end before calling Opus (Q4).
- A hand-started run that should finish in minutes, such as the first measured runs or the election run, may run synchronously instead of through a batch (Q4).

## Assumptions & Open Questions

- Whether the first measured runs use batches or synchronous calls is open; batches halve cost but can take longer to return (Q4).
