# Intent Statement: restart the newsroom with specialist agents

## Problem Statement

The maintainer asked to work on the story about agents. [desc]

The work delivers three stories of the newsroom epic together: US-0206 (the split newsroom pipeline), US-0207 (specialist analysis agents with an orchestrator) and US-0208 (one analysis of the 2026 election). [Q1]

It solves two problems at once. The old single agent costs too much and is hard to control (up to 300 turns, 1.8 MB of required reading, a cap of $30 per article), and the newsroom has been paused since June 2026 because of it. And the analysis quality is uneven: one agent writing 23 files in two passes misses aspects that specialists would cover. [Q2]

## Target Customer

Readers of riksdagsmonitor, citizens and journalists, get analysis articles again. [Q3]

The maintainer runs the newsroom and pays for it. [Q3]

## Success Metrics

- A run started by hand on one day's documents produces an English article that passes the quality gate. [Q4]
- The tokens and cost of each specialist and of the orchestrator are recorded for every run, at about $1–4 per run. [Q4]
- The maintainer judges the article at least as good as a recent archived article on the same kind of day. [Q4]
- The article is translated into Swedish and opened as a pull request. [Q4]
- Every run writes its tokens and cost per agent into the run log, and each article pull request carries a short summary of tokens, cost and which specialists answered. [Q7]
- Once the hand-started runs show the cost per run, the maintainer turns on one scheduled run per weekday within this work. [Q10]

## Initiative Trigger

The site is moving to the maintainer's own Netlify and Supabase, and the AI to the maintainer's own Anthropic account, so the newsroom can restart at a cost the maintainer controls. [Q5]

The 2026 election has happened and the archive stops on 2026-06-13, so the newsroom has to restart to cover the new term. [Q5]

## Initial Scope Signal

- Workflow-selected scope: `feature` (workflow-selected). [scope]
- User-confirmed product boundary: nothing is left out of this first version; schedules are in. [Q8]
- The schedule is turned on in this work, after the hand-started runs show the cost per run. [Q10]
- The maintainer alone decides scope, priority and cost. [Q6]
- The CEO-approval rule for Normal changes to `.github/agents/*`, `.github/copilot-mcp*.json` and `copilot-setup-steps.yml` no longer applies to this repository, and is to be changed through the learnings step. [Q9] [memory:M1]

## Assumptions & Open Questions

None.
