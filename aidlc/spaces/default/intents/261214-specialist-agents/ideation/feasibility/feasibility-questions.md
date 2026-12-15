# Feasibility & Constraints: questions

Context from the approved intent and market research: US-0206, US-0207 and US-0208 together; our own TypeScript orchestrator in GitHub Actions on the plain Claude Messages API, Sonnet 5.5 specialists and an Opus 5.5 orchestrator, prompt caching and the Batches API; the old gh-aw newsroom on Copilot fails with "model not supported" and is replaced by this work rather than repaired.

## Q1. How does the workflow reach your Anthropic account?

A. An Anthropic API key as a secret of a new GitHub environment (for example `newsroom`) with no approval, so scheduled runs start on their own; a monthly spend limit set in the Claude Console
B. As A, but the environment needs your approval for every run
C. Workload Identity Federation (GitHub's OIDC token exchanged for a short-lived Anthropic token), no stored key
D. Not decided yet
X. Other (please specify)

[Answer]: A

## Q2. What is the cost limit? (resolves review finding R-01)

A. At most $4 per run and $100 a month, set as the Console spend limit; the schedule is turned on after 3 hand-started runs that each stay under $4
B. At most $4 per run and $50 a month; 3 measured runs first
C. A different limit (give the per-run and monthly figures and the number of measured runs)
D. Not decided yet
X. Other (please specify)

[Answer]: B

## Q3. Where does the collect step get its data?

The fetch scripts and gh-aw workflows use a third-party MCP server on Render (`riksdag-regering-ai.onrender.com`) as well as direct sources (data.riksdagen.se, regeringen.se, SCB, Riksbank, IMF).

A. Call data.riksdagen.se and the other official sources directly from TypeScript; drop the Render MCP server
B. Keep the Render MCP server where the scripts already use it
C. Decide per source during design
X. Other (please specify)

[Answer]: B

## Q4. What happens to the old gh-aw news workflows?

A. They stay as they are until the new pipeline publishes its first article, then this work removes them (the `.md` and `.lock.yml` files and their schedules)
B. This work removes them at the start
C. They stay in the repository after this work, with schedules off
X. Other (please specify)

[Answer]: C

## Q5. Which data protection constraints apply?

Articles name politicians and quote public documents; the Claude API processes the text in the US unless an inference region is set.

A. Only public data from public sources is sent to the API; no reader or member data ever reaches the pipeline; US processing is acceptable
B. As A, and requests should be kept to EU processing where the API allows it
C. Not identified
X. Other (please specify)

[Answer]: B

## Q6. Is there a deadline or a competing priority?

A. No deadline; the Netlify move (US-0906) finishes first, then this work
B. Both run side by side, as now
C. A date (give it)
X. Other (please specify)

[Answer]: A

## Q7. $50 a month against one run per weekday (follow-up to Q2)

A weekday schedule is about 22 runs a month. At the $4 per-run ceiling that is about $88, above the $50 monthly limit; $50 allows about $2.25 per run on average. When the Console limit is reached, further runs fail until the next month.

A. Keep $50 a month; the measured runs must average under $2.25, and the schedule is turned on only if they do
B. Raise the monthly limit to $100, keeping $4 per run
C. Keep $50, and schedule fewer runs (for example three weekdays) if runs cost more than $2.25
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- Q1: an Anthropic API key is a secret of a new GitHub environment (for example `newsroom`) with no approval, so scheduled runs start on their own; a monthly spend limit is set in the Claude Console.
- Q2 + Q7: at most $4 per run and $100 a month (the Console spend limit); the weekday schedule is turned on after 3 hand-started runs that each stay under $4.
- Q3: the collect step keeps the third-party Render MCP server (`riksdag-regering-ai.onrender.com`) where the existing scripts use it.
- Q4: the old gh-aw news workflows stay in the repository after this work, with their schedules switched off.
- Q5: only public data from public sources goes to the API; no reader or member data ever reaches the pipeline; requests use EU processing where the Claude API allows it.
- Q6: no deadline; the Netlify move (US-0906) finishes first, then this work is built. The planning stages can go on meanwhile.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
