# Market Research: questions

Context from the approved intent: the work delivers US-0206, US-0207 and US-0208 together, for readers (citizens and journalists) and the maintainer who runs and pays for it, at about $1–4 per run.

Model prices used below (Claude API, per million tokens, from the current Claude API reference): Opus 5.5 $4 in / $20 out (cache reads $0.20); Sonnet 5.5 $2 in / $10 out (cache reads $0.10); the Message Batches API runs asynchronously at 50% of those prices.

## Q1. Which services does riksdagsmonitor compete with for readers' attention?

A. Swedish news media's own Riksdag coverage, and the Riksdag's and the Government's own publications; riksdagsmonitor differs by analysing every day's documents, votes and coalitions with data from CIA
B. As A, plus other parliamentary monitoring sites and newsletters (name them if you have some in mind)
C. No competitor matters for this work: it restarts our own newsroom
D. Not identified
X. Other (please specify)

[Answer]: C

## Q2. What do readers expect as table stakes, and what sets the articles apart?

A. Table stakes: correct facts with links to the source documents, published the same day, in English and Swedish. Different: analysis across documents, votes, coalitions, economy, outlook and risks, and stakeholders in one article
B. As A, and readers expect the article to say clearly that it is AI-written
C. Not defined yet
X. Other (please specify)

[Answer]: C

## Q3. How should the analysis step be built? (build vs. buy)

A. Own TypeScript orchestrator in GitHub Actions on the plain Messages API (`@anthropic-ai/sdk`): the orchestrator starts the specialist calls in parallel and passes their handoffs to Opus; no agent loop, no tools, as decided in US-0207
B. As A, but using the SDK's Tool Runner, so specialists can call tools (for example fetch one more document) in a loop
C. Claude Managed Agents: Anthropic hosts the agent loop, a sandbox per run and the schedule, with a lead agent and specialist agents; billed for session runtime on top of tokens, in beta; replaces the GitHub Actions orchestrator
D. Keep GitHub agentic workflows (gh-aw) with `engine: claude` and one agent per specialist
X. Other (please specify)

[Answer]: A

## Q4. Which cost levers should the design count on?

A. Prompt caching of each role's guide (cache reads cost a tenth of input), and the daily runs through the Message Batches API at half price, since a daily article can wait
B. Prompt caching only; runs stay synchronous so a run finishes in minutes
C. None for now; measure first
X. Other (please specify)

[Answer]: A

## Q5. Which trends or rules matter for an AI-written newsroom?

A. The EU AI Act's transparency duty for AI-generated text published to inform the public on matters of public interest (unless a human reviews it and takes editorial responsibility); the maintainer's pull-request review is that human review
B. As A, plus the Swedish press ethics rules (accuracy, right of reply) as a voluntary standard
C. None that change this work
D. Not identified
X. Other (please specify)

[Answer]: B

## Q6. What audience size do we aim at?

A. No target: restart the archive for the existing readers first, and measure later
B. A target number of readers or visits a month (give the number)
C. Not defined yet
X. Other (please specify)

[Answer]: C

## Consolidated Summary Confirmation

- Q1: no competitor matters for this work; it restarts our own newsroom.
- Q2: reader table stakes and differentiators are not defined yet.
- Q3: build our own TypeScript orchestrator in GitHub Actions on the plain Messages API (`@anthropic-ai/sdk`): specialist calls in parallel, handoffs to Opus 5.5, no agent loop or tools. Not Tool Runner, not Managed Agents, not gh-aw.
- Q4: cost levers are prompt caching of each role's guide and the Message Batches API at half price for the daily runs, since a daily article can wait.
- Q5: the EU AI Act transparency duty for AI-written public-interest text applies unless a human reviews it and takes editorial responsibility (the maintainer's pull-request review), plus Swedish press ethics (accuracy, right of reply) as a voluntary standard.
- Q6: no audience target defined yet.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
