# Intent Capture: questions

## Sources

- [desc] Initial description: "in the meantime, can we work on the other story about agents?"
- [scope] Workflow-selected scope: `feature`.
- [memory:M1] `aidlc/spaces/default/memory/project.md#Forbidden`: "NEVER make a Normal change to `.github/agents/*`, `.github/copilot-mcp*.json`, or `copilot-setup-steps.yml` without the CEO's approval. [Q11, Q2; `.github/copilot-instructions.md`] (affirmed 2026-12-04)"

## Q1. Which story or stories does this piece of work deliver?

The newsroom epic (`docs/features/epic-02-newsroom.md`) has three planned stories on agents. US-0207 (specialist agents with an orchestrator) analyses a data bundle that US-0206 (the split pipeline: collect, analyse, translate, publish) produces, and US-0208 (one 2026 election analysis) needs both.

A. US-0207 only: the specialists and the orchestrator, run by hand on a data bundle; the scheduled split pipeline stays for US-0206
B. US-0207 plus the collect step of US-0206, so the analysis has a real data bundle to read
C. US-0206 and US-0207 together: the whole split pipeline with the specialist analysis
D. US-0206, US-0207 and US-0208: the pipeline, the specialists and the one election analysis
X. Other (please specify)

[Answer]: D

## Q2. What problem does this solve?

A. The old single agent costs too much and is hard to control (up to 300 turns, 1.8 MB of required reading, a cap of $30 per article), and the newsroom has been paused since June 2026 because of it
B. The analysis quality is uneven: one agent writing 23 files in two passes misses aspects that specialists would cover
C. Both A and B
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q3. Who is it for?

A. Readers of riksdagsmonitor (citizens and journalists) who get analysis articles again; the maintainer who runs and pays for it
B. Mainly the maintainer: a newsroom that can be run at a known cost; readers benefit later when it is scheduled
C. Subscribers specifically: the analysis is part of the paid offer
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. What does success look like for this first version?

A. A hand-started run on one day's documents produces an English article that passes the quality gate, with the tokens and cost of each specialist and the orchestrator recorded, at about $1–4 per run
B. As A, and the maintainer judges the article at least as good as a recent archived one on the same kind of day
C. As B, and the article is translated into Swedish and opened as a pull request
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q5. Why now?

A. The site is moving to the maintainer's own Netlify and Supabase (US-0906), and the AI moves to the maintainer's own Anthropic account, so the newsroom can restart on a cost the maintainer controls
B. The 2026 election has happened and the archive stops on 2026-06-13, so the newsroom needs to restart to cover the new term
C. Both A and B
D. Not identified
X. Other (please specify)

[Answer]: C

## Q6. Who are the stakeholders, and who decides scope and priority?

A. The maintainer alone decides scope, priority and cost, and reviews every article pull request; readers are affected but not consulted
B. As A, and the Hack23 ISMS change rules apply to the workflow changes (the CEO approves Normal changes to `.github/agents/*` and `.github/copilot-mcp*.json`)
C. As B, plus outside reviewers or journalists who should see the first articles before publishing
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. Are there reporting needs while this runs?

A. Each run writes its tokens and cost per agent into the run log; no other reporting
B. As A, plus a short summary in each article pull request (tokens, cost, which specialists answered)
C. None
D. Not yet defined
X. Other (please specify)

[Answer]: B

## Q8. What does this first version leave out?

Q1 chose all three stories and Q4 a Swedish pull request, so translation (US-0508) and the election run are in.

A. No schedule: every run, the election run included, is started by hand until the cost is measured
B. As A, and no change to the article renderer or the site's news pages
C. As B, and no new data sources beyond what the existing fetch scripts collect, plus val.se for the election run
D. Nothing is left out
X. Other (please specify)

[Answer]: D

## Q9. Do the ISMS change rules apply to this work? (follow-up to Q6)

Q6 said you alone decide. The project rules [memory:M1] say Normal changes to `.github/agents/*`, `.github/copilot-mcp*.json` or `copilot-setup-steps.yml` need the CEO's approval, and the newsroom's agentic workflows live there.

A. You decide everything; this work avoids touching those three paths (the new pipeline uses plain workflows and TypeScript), so the CEO rule never comes up
B. You decide; if a change to those paths is needed, it goes to the CEO as the rule says
C. The CEO rule no longer applies to this repository; it should be changed through the learnings step
X. Other (please specify)

[Answer]: C

## Q10. When is the schedule turned on? (follow-up to Q8)

Q8 said nothing is left out, so the daily schedule is in. US-0206 says the first runs are started by hand and their cost recorded before any schedule is turned on.

A. In this work, after the hand-started runs show the cost per run; you turn the schedule on (one run per weekday)
B. In this work, from the start
C. In this work, and only when the measured cost stays under a monthly figure you name
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- **Q1 Stories**: D — US-0206, US-0207 and US-0208: the split pipeline, the specialists with the orchestrator, and the one 2026 election analysis.
- **Q2 Problem**: C — cost and control (the old single agent, paused since June 2026) and analysis quality.
- **Q3 For whom**: A — readers (citizens and journalists) get analysis articles again; the maintainer runs and pays for it.
- **Q4 Success**: C — a hand-started run gives an English article that passes the quality gate, tokens and cost per agent recorded (about $1–4 per run), judged at least as good as a recent archived article, translated into Swedish and opened as a pull request.
- **Q5 Why now**: C — the move to the maintainer's own Netlify, Supabase and Anthropic accounts, and the 2026 election and new term.
- **Q6 Decides**: A — the maintainer alone decides scope, priority and cost, and reviews every article pull request.
- **Q7 Reporting**: B — tokens and cost per agent in the run log, plus a short summary in each article pull request.
- **Q8 Left out**: D — nothing; schedules are in.
- **Q9 ISMS**: C — the CEO-approval rule for `.github/agents/*`, `.github/copilot-mcp*.json` and `copilot-setup-steps.yml` no longer applies to this repository; to be changed through the learnings step.
- **Q10 Schedule**: A — in this work, after the hand-started runs show the cost per run; the maintainer turns on one run per weekday.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
