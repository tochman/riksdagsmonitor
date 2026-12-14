# Requirements: restart the newsroom with specialist agents

Upstream: `ideation/intent-capture/intent-statement.md` (intent-statement), `ideation/scope-definition/scope-document.md` (scope-document), `ideation/feasibility/constraint-register.md` (constraint-register), the code knowledge base `codekb/riksdagsmonitor/business-overview.md` (business-overview), `architecture.md` (architecture, Newsroom Layer) and `code-structure.md` (code-structure, Newsroom Map), and the team practices in `memory/team.md` (team-practices). Answers are cited as Q1 to Q13 from `requirements-analysis-questions.md`.

## Intent analysis

The maintainer wants the paused newsroom back: analysis articles on what the Riksdag does, written by Claude on the maintainer's own Anthropic account at a cost the maintainer sees and controls (intent-statement). The old single Opus agent ran up to 300 turns with 1.8 MB of required reading and a $30 cap per article, and one agent writing 23 files missed aspects a specialist would cover (intent-statement, business-overview).

The new pipeline splits the work into collect (no AI), five specialists in parallel, an orchestrator that writes the English article, a quality gate, a Swedish translation of the whole article and one pull request per run (scope-document P1 to P5). It runs once per weekday after three measured hand-started runs (P6), and once by hand for the 2026 election (P7). The stories are US-0206, US-0207, US-0208 and US-0508.

What this stage added: a run writes **one article per document type** that has new documents, for government bills, motions, committee reports and interpellations (Q1, Q12), all in **one pull request** (Q11), within **$4 per run shared by its articles** (Q10).

Goals, in the maintainer's terms (intent-statement, Success Metrics):

- A hand-started run on one day's documents produces articles that pass the quality gate.
- Tokens and cost per agent are recorded for every run, at about $1–4 per run.
- The maintainer judges the articles at least as good as recent archived articles of the same type.
- The articles arrive in English and Swedish in one pull request.
- After three measured runs, the weekday schedule is turned on in this work.

Reused as is (architecture, code-structure): the download CLI and the MCP client (`scripts/download-parliamentary-data/`, `scripts/mcp-client/`), the other collectors (`imf-fetch`, `scb-fetch`, `riksbank-fetch`, `fetch-voting-records`, `fetch-calendar`), the aggregator (`scripts/render-lib/aggregator/`), `validate-article`, `check-analysis-language`, `render-articles` and the news index generator.

## Functional requirements

### FR1 Collect (P1, US-0206)

- **FR1.1** The collect step shall write one dated data bundle per run under `analysis/daily/<date>/`, one folder per document type, using the existing download and fetch CLIs, without calling any AI model (scope-document P1; Q4).
  - Given a hand-started or scheduled run, when the collect step finishes, then the bundle holds the manifest and one JSON file per document for each document type with new documents, and the run log shows no AI call made by the collect step.
- **FR1.2** The collect step shall gather four document types: government bills (`propositions`), motions, committee reports and interpellations (Q12).
  - Given new written questions or inquiry reports in the window, when the collect step runs, then they are not collected as their own document type.
- **FR1.3** A run shall cover the documents published since the previous scheduled run: a run on Tuesday to Friday covers the previous day, a run on Monday covers Friday to Sunday (Q8).
  - Given a scheduled run on a Monday, when the collect step runs, then documents dated Friday, Saturday and Sunday are in the bundle.
  - Given a hand-started run, when the maintainer gives a date, then the run covers that date's window as a scheduled run on that date would.
- **FR1.4** The collect step shall also gather the context the specialists need: votes on the committee reports in the window, the Riksdag calendar, and IMF, SCB and Riksbank figures, into the same run's bundle (scope-document P1; architecture, Collect).
  - Given a context source that fails while the documents were collected, when the collect step finishes, then the run continues, and the run log names the failed source (assumption A1).
- **FR1.5** When the Riksdag MCP server on Render does not answer, the collect step shall try to wake it up to 6 times, 20 seconds apart, and then end the run before any AI call, with the reason in the run log (Q9).
  - Given the MCP server still down after the sixth try, when the collect step ends, then no specialist, orchestrator or translation call is made and no pull request is opened.
- **FR1.6** When the window holds no new documents of any of the four types, the run shall stop after collecting: no AI call, no pull request, and the run log says there were no new documents (Q2).
  - Given a weekday in recess with no new documents, when the run finishes, then the run log reads that no new documents were found and the cost recorded is $0.
- **FR1.7** Only public data from public sources shall reach the Claude API; no reader or member data enters the bundle (constraint-register C-08).
  - Given the bundle, when it is handed to the analysis step, then it contains only data from the Riksdag, the government, val.se and the public economic sources.

### FR2 Specialists (P2, US-0207)

- **FR2.1** For each article, the orchestrator shall start five specialists in parallel with Claude Sonnet 5.5: documents; votes and coalitions; economy; outlook and risks; stakeholders (scope-document P2; US-0207).
  - Given a bundle with new committee reports, when the analysis step runs for that type, then five specialist requests start without waiting for each other.
- **FR2.2** Each specialist shall read only its own part of the bundle and one short guide for its role; the 1.8 MB of templates and methodology are not sent (US-0207).
  - Given the economy specialist's request, when it is sent, then it holds the economic context and the document list but not the per-document full texts that the documents specialist reads.
- **FR2.3** Each specialist shall hand over in one shared schema: findings, evidence with document references and links, confidence, and open questions; the orchestrator checks each handoff against the schema (US-0207).
  - Given a handoff that does not match the schema, when the orchestrator receives it, then it is treated as a failed specialist (FR2.4).
- **FR2.4** When a specialist fails, returns nothing or returns an invalid handoff, the article shall still be written from the other handoffs, and the gap is named in the run log, not in the article (US-0207).
  - Given the stakeholders specialist times out, when the orchestrator writes the article, then the article has no note about it, and the run log and the pull request summary name the stakeholders specialist as not answered.
- **FR2.5** When every specialist of an article fails, that article shall not be written, and the run log says why (assumption A2).
  - Given five failed specialists for motions, when the run continues, then no orchestrator call is made for motions and the other document types go on.

### FR3 Orchestrator (P2, US-0207)

- **FR3.1** For each document type with new documents, Claude Opus 5.5 shall write one article in English from that type's handoffs (Q1; US-0207).
  - Given new government bills and new motions, when the analysis step finishes, then there are two English articles, one per type.
- **FR3.2** Each article shall contain the executive brief, why it matters, key findings, notes on the top 3–5 documents, what to watch, and the risks, and shall cite the specialists' evidence (US-0207).
  - Given an article, when it is read, then each of the six parts is present and each key finding cites a `dok_id`, a recorded vote or a primary-source link (business-overview, evidence standard).
- **FR3.3** The orchestrator shall write only the files the aggregator's order list names, into that type's run folder (Q4; scope-document P3).
  - Given the run folder after the orchestrator, when it is listed, then every Markdown file in it is in the aggregation order.

### FR4 Cost control (US-0206; C-04)

- **FR4.1** A run's AI calls shall together cost at most $4, shared by all its articles, the Swedish translations and any repair attempts (Q10).
  - Given three articles in one run, when the run finishes, then the recorded cost of all calls together is at most $4.00.
- **FR4.2** The orchestrator shall enforce the ceiling as a hard cap: every call carries a `max_tokens` limit, the running cost is checked before each call, and no call starts whose worst-case cost could take the run past $4 (Q5).
  - Given a running cost of $3.70 and a next call whose worst case is $0.40, when the orchestrator checks, then that call does not start.
- **FR4.3** The document types shall be written in order of most new documents first, with a fixed tiebreaker on equal counts; the articles finished within the ceiling publish, and the types not reached are skipped and named in the run log and the pull request summary (Q13).
  - Given 30 motions, 12 committee reports and 4 bills, and a budget that runs out after two articles, when the run publishes, then the motions and committee reports articles are in the pull request and the bills are named as skipped for cost.
  - Given two types with the same number of documents, when the order is set, then the same order results on every run (assumption A3: alphabetical by type).
- **FR4.4** The pipeline shall use direct Messages API requests with prompt caching for the shared parts of the prompts; the Batches API is not used in this version (Q6).
  - Given two specialists of the same article, when both run, then the shared bundle part of their prompt is marked for caching and the run log shows cache reads.
- **FR4.5** Every call's input, output, cache-write and cache-read tokens and its cost shall be recorded per agent (each specialist, the orchestrator, the translation) in the run log, with the cost labelled as an estimate from list prices (US-0206; intent-statement Q7).
  - Given a finished run, when the maintainer opens the run log, then each agent of each article has a row with its tokens and cost, and the run total is their sum.
- **FR4.6** When the API refuses a call because the Console's monthly spend limit is reached, the run shall make no further AI call, publish the articles already finished, and say in the run log that the monthly limit was reached (US-0206).
  - Given the monthly limit reached during the second article, when the run continues, then no further call is sent and the first article is in the pull request.

### FR5 Quality gate and assembly (P3, US-0207)

- **FR5.1** The quality gate shall check only four things for each article: no stubs, the executive brief's structure, `validate-article`, and English-only text (US-0207).
  - Given an article containing `TODO:`, when the gate runs, then it fails on the stub check.
- **FR5.2** An article that fails the gate, or whose Opus call fails, shall get one repair attempt in which the gate's failures go back to Opus; if it still fails, that article is dropped and the run log says why (Q7).
  - Given an article whose executive brief lacks its required heading, when the gate fails, then Opus is called once more with that failure, and if the second gate run fails too the article is not published and the run log names the failed check.
- **FR5.3** The aggregator shall publish only the files in its order list; files outside the order list in a run folder are not published (US-0207).
  - Given a run folder holding `mcp-reliability-audit.md`, when the article is assembled, then that file's content is not in `article.md`.

### FR6 Swedish translation (P4, US-0508)

- **FR6.1** For each article that passed the gate, a script shall send the whole English article to Claude Sonnet 5.5 in one direct call with no agent loop, and write `article.sv.md` with the whole article in Swedish (US-0508).
  - Given an English article, when the translate step runs, then `article.sv.md` exists and has the same sections as the English article.
- **FR6.2** The rendered Swedish page shall be Swedish throughout, without the note that the rest is in English (US-0508).
  - Given `article.sv.md`, when the articles are rendered, then the Swedish page's body is the Swedish text.
- **FR6.3** A validator shall check that the translation's headings, links, document references and figures match the English source (US-0508).
  - Given a translation that drops one `dok_id`, when the validator runs, then it fails and names the missing reference.
- **FR6.4** The translate step shall write English and Swedish only (US-0508; C-15).
  - Given a run, when it finishes, then no file for another language was written.
- **FR6.5** A translation that fails the validator or whose call fails shall get one repair attempt; if it still fails, that article is dropped from the pull request and the run log says why (assumption A4).
  - Given a translation that fails twice, when the run publishes, then neither language of that article is in the pull request.

### FR7 Publish (P5, US-0206)

- **FR7.1** A run shall open one pull request holding every published article of that run, in English and Swedish, rendered with the existing renderer and with the news index updated (Q11; scope-document P5).
  - Given two published articles, when the publish step runs, then one pull request holds both articles' Markdown and HTML in English and Swedish.
- **FR7.2** The pull request shall carry a short summary: tokens and cost per agent and in total, which specialists answered for each article, and any types skipped for cost or articles dropped, with the reason (intent-statement Q7; Q13).
  - Given a run where the stakeholders specialist failed for bills, when the pull request opens, then its summary says so.
- **FR7.3** Only the publish step shall write to the repository; the earlier steps hand over as workflow artifacts (US-0206).
  - Given the collect, analysis and translate jobs, when they run, then none of them has `contents: write` permission.
- **FR7.4** When no article survives the gate, the ceiling and the translation, the run shall open no pull request, and the run log says why (assumption A5).
  - Given every article dropped, when the publish step runs, then no branch is pushed.
- **FR7.5** Articles shall publish only after the maintainer reviews and merges the pull request; nothing merges on its own (C-09).
  - Given an open newsroom pull request, when no one approves it, then it stays open.

### FR8 Schedule (P6, US-0206)

- **FR8.1** The pipeline shall be startable by hand with an optional date and an election option (FR9).
  - Given the maintainer starts the workflow by hand with a date, when it runs, then it covers that date's window.
- **FR8.2** The weekday schedule shall be turned on only after 3 hand-started runs that each cost under $4, in a second pull request (scope-document; C-05).
  - Given fewer than 3 measured runs under $4, when the first pull request merges, then the workflow has no `schedule:` trigger.
- **FR8.3** The schedule shall start the run at 06:00 UTC Monday to Friday (Q8).
  - Given the schedule turned on, when the workflow file is read, then its cron is `0 6 * * 1-5`.
- **FR8.4** The `schedule:` triggers of the 13 old gh-aw news workflows shall be removed from their source and compiled files, and the files stay in the repository (scope-document P6; C-12).
  - Given the old news workflow files, when they are read, then none declares a schedule, and all of them are still present.
- **FR8.5** A run shall never overlap another run of the pipeline (assumption A6).
  - Given a run in progress, when a second run starts, then it waits until the first has finished.

### FR9 Election run (P7, US-0208)

- **FR9.1** When the maintainer starts the pipeline by hand with the election option, an election 2026 specialist (Claude Sonnet 5.5) shall join the five specialists and hand over the result, seat changes, government formation and what they mean for the coming term, with sources such as val.se and data.riksdagen.se (US-0208).
  - Given the election option, when the analysis step runs, then six specialists answer and the election handoff cites val.se.
- **FR9.2** The election run shall gather the result and seat changes from val.se, the government formation, and the Riksdag documents from election day up to the day of the run (Q3).
  - Given the election run, when the collect step finishes, then the bundle holds the val.se result and the Riksdag documents dated from election day onward.
- **FR9.3** The election run shall write one article in English, translated into Swedish, and open one pull request (US-0208).
  - Given the election run, when it finishes, then one pull request holds one election article in both languages.
- **FR9.4** Scheduled runs shall not include the election specialist (US-0208).
  - Given a scheduled run, when the specialists start, then the election specialist is not among them.

### FR10 Run log and workflow safety (US-0206; C-06, C-07)

- **FR10.1** Every run shall write a run log, kept as a workflow artifact, recording: the window, the number of new documents per type, each agent's tokens and cost, which specialists answered, the gate results, skipped types and dropped articles with reasons, and any stop reason (FR1.5, FR1.6, FR4.6).
  - Given any run, including one that stopped early, when it ends, then its run log is downloadable from the workflow run.
- **FR10.2** The Anthropic API key shall be read only from a secret of the GitHub environment `newsroom`, and never be written to the repository, a workflow file or the run log (C-06).
  - Given the workflow files, when they are checked, then the key appears only as `secrets.ANTHROPIC_API_KEY` in jobs that use the `newsroom` environment.
- **FR10.3** Every job of the new workflows shall pin actions to a full commit SHA, start with `step-security/harden-runner`, and declare least-privilege `permissions` (C-07).
  - Given the new workflow files, when the workflow contract tests run, then they pass on pinning, harden-runner first, permissions and secrets.

## Non-functional requirements

- **NFR1 Cost.** A run costs at most $4.00 in AI calls, enforced before each call (FR4.2); a month costs at most $100, enforced by the Claude Console spend limit set before the first measured run (C-04). Measured: the run log total per run; the Console's monthly spend.
- **NFR2 Duration.** A run finishes within 60 minutes, the job timeout of each newsroom job (assumption A7). Measured: the workflow run's duration.
- **NFR3 Reliability of calls.** Every API call has a timeout and retries transient errors (rate limit, overloaded, server error) at most twice with capped backoff; retries count against the $4 (corner checklist, network). Measured: the run log lists each retry.
- **NFR4 Security.** The API key only in the `newsroom` environment; actions pinned to full SHAs; `harden-runner` first; least-privilege permissions; only the publish job can write (C-06, C-07; FR7.3, FR10.2, FR10.3).
- **NFR5 Data protection.** Only public data reaches the API (C-08). EU-only processing is used if the API offers it for these models; until confirmed, the API's default region (open question OQ1).
- **NFR6 Human oversight.** Every article reaches readers only through a pull request the maintainer reviews and merges (C-09; FR7.5), which is the EU AI Act's human editorial control.
- **NFR7 Testability.** Test-first with Vitest for every new script; the coverage floor (lines 80, statements 80, functions 70, branches 70) is kept; the new workflows get contract tests in `tests/workflows/` like the existing ones (team-practices, Testing Posture; C-14). The API is faked in unit tests; no test calls the real API.
- **NFR8 Observability.** Every run, including a stopped one, leaves a run log (FR10.1), and every run that publishes leaves a pull request summary (FR7.2). Every stop or drop has a one-line reason.
- **NFR9 Languages.** Articles in English and Swedish only (C-15).

## Constraints

- Our own TypeScript orchestrator in GitHub Actions on the plain Messages API with `@anthropic-ai/sdk`; no Tool Runner, Managed Agents or gh-aw (C-01).
- Sonnet 5.5 for the specialists and the translation, Opus 5.5 for the orchestrator (C-02).
- The collect step keeps the Render MCP server where existing code uses it (C-03).
- At most $4 a run and $100 a month (C-04); the schedule only after 3 runs under $4 (C-05).
- AI-assisted code needs the maintainer's review and DCO sign-off; the change is Normal (C-10, C-11).
- The old gh-aw news workflows stay in the repository (C-12).
- Built after US-0906 (the Netlify move) is finished; no deadline (C-13).
- The first pull request holds P1–P5 and P7; the schedule (P6) follows in a second pull request (scope-document).

## Assumptions

- **A1** A failed context source (votes, calendar, IMF, SCB, Riksbank) does not stop the run, because the documents are the subject and the specialists can note a missing figure (corner checklist: some sources failed).
- **A2** With every specialist of an article failed, nothing is left to write from, so that article is skipped rather than written from the bundle alone.
- **A3** The tiebreaker for document types with equal counts is alphabetical by type, so the order is the same on every run.
- **A4** A translation that fails twice drops the whole article, because US-0508 requires the Swedish page to be Swedish throughout and an English-only article in the pull request would break that.
- **A5** With no article left, an empty pull request would carry nothing to review, so none is opened.
- **A6** Runs do not overlap (a concurrency group), so a hand-started run and a scheduled run cannot write the same date twice or double the cost.
- **A7** 60 minutes per job is enough, as for the old newsroom jobs; direct requests (no Batches) keep a run to minutes.

## Out of scope

- Repairing the old gh-aw newsroom or changing its Copilot settings or model (scope-document).
- Article languages other than English and Swedish (C-15).
- Reader or member data in the pipeline (C-08).
- The periodic article types (week, month, quarter and year ahead; weekly and monthly review; evening analysis; realtime monitor) and written questions as their own type (Q12).
- The Batches API (Q6).
- A fallback from the Render MCP server to the data.riksdagen.se API (Q9).

## Open questions

- **OQ1** Whether the Claude API offers EU-only processing for Sonnet 5.5 and Opus 5.5 (constraint-register C-08), to be checked in design.
- **OQ2** Whether the four document types keep their existing subfolders (`propositions`, `motions`, `committee-reports`, `interpellations`) so the news index and existing URLs line up, and whether the election article uses the existing `election-cycle` subfolder (Q4), for Domain Design.
- **OQ3** How the $4 is split across the articles of a run before the first call (an equal share per article, or first come, first served under the cap), for Functional Design; FR4.2 and FR4.3 hold either way.
- **OQ4** The exact list prices per model used for the cost estimate, to be read from the Anthropic pricing page at design time.
