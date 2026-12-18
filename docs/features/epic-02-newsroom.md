# Epic 02: Newsroom

An automated newsroom that writes analysis articles about the Riksdag's and the Government's work. Scheduled GitHub agentic workflows download the source documents, write the analysis under `analysis/daily/`, pass an automatic quality check and turn the result into articles in English and Swedish. The newsroom has been paused on purpose since June 2026; the archive stays online.

**Stories:** US-0201 to US-0211

**Status (2026-12-17):** 🚧 In progress (8 of 11 stories done, of which US-0209, US-0210 and US-0211 are deployed, 3 in progress; newsroom paused since June 2026; US-0206, US-0207 and US-0208 in progress)

---

**US-0201: Articles on parliamentary documents** ✅ Done, Released in v0.3.0

- **As a** citizen
- **in order to** understand what parliament is working on
- **I would like to** read articles on new committee reports, government bills, motions and interpellations
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given new documents from the Riksdag's open data, when a newsroom workflow runs, then each article type arrives as its own pull request
  - [x] Given an article, when it is published, then every claim links to its source, such as a `dok_id` or a recorded vote
- **Notes:** Sources come through the `riksdag-regering` MCP server, with economic context from IMF, SCB and the World Bank.
- **Dependencies:** US-0203.

**US-0202: Periodic reviews and outlooks** ✅ Done, Released in v0.0.1

- **As a** reader
- **in order to** follow parliament over time
- **I would like to** read evening analyses, real-time pulses, weekly and monthly reviews, and week, month, quarter and year outlooks
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the schedule, when a periodic workflow runs, then it publishes the review or outlook for that period
- **Notes:** The real-time monitor came first (v0.0.1); the week-ahead and weekly reviews followed in v0.3.0 and the year ahead in v0.8.69.
- **Dependencies:** US-0203.

**US-0203: Analysis pipeline and quality gate** ✅ Done, Released in v0.8.51

- **As a** maintainer
- **in order to** publish only well-sourced analysis
- **I would like to** have every article pass an automatic quality check before it is written
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [x] Given the analysis files for a date, when the analysis gate runs, then an incomplete or unsourced analysis stops the article from being written
  - [x] Given the methodologies and templates in `analysis/`, when the agent writes an analysis, then it follows them
- **Notes:** See `Article-Generation.md` for the full pipeline.
- **Dependencies:** US-0301.

**US-0204: Article rendering** ✅ Done, Released in v0.8.55

- **As a** reader
- **in order to** read the analysis comfortably
- **I would like to** get each article as an accessible web page in English and Swedish
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given an analysis, when `render-articles` runs, then it writes `news/<date>-<slug>-en.html` and `-sv.html` with a table of contents, sources and structured data
  - [x] Given an English article with a Swedish version, when I switch language, then I land on the Swedish version
- **Notes:** Articles in the other 12 languages were removed in December 2026 (US-0502).
- **Dependencies:** US-0203.

**US-0205: News list with filters and search** ✅ Done, Released in v0.0.1

- **As a** reader
- **in order to** find articles on a topic
- **I would like to** filter the news list by type and topic, sort it and search it
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the news list, when I choose a type, a topic or a sort order, then the list updates and the address keeps my choices
  - [x] Given a search term, when I type it, then only matching articles are shown
- **Notes:** The list became one page filtered by the chosen language in US-0504.
- **Dependencies:** US-0204.

**US-0206: Split newsroom pipeline on the maintainer's Anthropic account** 🚧 In progress

- **As a** maintainer
- **in order to** run the newsroom at a cost I can see and control
- **I would like to** have data collection, analysis, translation and publishing run as separate steps, with the AI billed to my own Anthropic account
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [ ] Given the daily schedule, when the collect step runs, then the existing fetch scripts write one dated data bundle without calling any AI model
  - [ ] Given a data bundle, when the analysis step runs, then a TypeScript orchestrator in GitHub Actions runs the specialist agents and writes the English analysis through the Claude API (US-0207), billed to the maintainer's Anthropic account
  - [ ] Given an English analysis, when the translate step runs, then the whole article is translated into Swedish (US-0508)
  - [ ] Given a finished run, when the publish step runs, then one pull request with the English and Swedish content is opened for the maintainer to review
  - [ ] Given a monthly spend limit set in the Claude Console, when it is reached, then no further AI steps run that month
  - [ ] Given the first runs are started by hand, when they finish, then the tokens and cost of each step are recorded before any schedule is turned on
  - [ ] Given a per-run budget in the orchestrator's configuration, when the next AI call's estimated cost would take the run over it, then the call is refused, the run stops with a plain reason in the run log, and nothing is published
  - [ ] Given a finished AI call, when its cost is recorded, then the estimate made before the call is stored next to the actual cost from the API's usage figures, and a cost that cannot be determined is logged as not reported, never as zero
  - [ ] Given a run that is started again for the same date and article type, when the publish step runs, then it updates the existing pull request instead of opening a second one
  - [ ] Given the repository's workflows, when the tests run, then a test fails if any workflow other than the publish step has write permission to contents or pull requests
  - [ ] Given the prompts and guides, when the tests run, then a test fails if any of them still asks for a language other than English and Swedish
- **Notes:** Decided on 2026-12-14: a TypeScript orchestrator calling the Claude API, with Sonnet 5.5 specialists and an Opus 5.5 orchestrator (US-0207), and Sonnet 5.5 for translation, English and Swedish only, starting with one run per weekday. Today each article is one gh-aw run on the Copilot engine with up to 300 turns and a cap of 3,000 AI credits ($30); 13 workflows are scheduled. The steps hand over as workflow artifacts and only the publish step writes to the repository. The prompts still demand HTML in 14 languages (`06-article-generation.md`) and must be fixed first. Worth considering: fetch from the data.riksdagen.se API directly instead of the third-party MCP server on Render. Estimated cost after US-0207: about $1–4 per analysis run (not yet measured). Workflow changes follow the ISMS change rules. The per-run budget, the cost estimates, the idempotent publish step and the permission and language tests were added on 2026-12-14 after a review of how FounderOS 2.0 gates spend; the Console limit stays as the monthly backstop.
- **Dependencies:** US-0203, US-0207, US-0508.

**US-0207: Specialist analysis agents with an orchestrator** 🚧 In progress

- **As a** maintainer
- **in order to** get a comprehensive analysis at a cost I can control
- **I would like to** have specialist agents each analyse one aspect of the day's documents and hand their findings to an orchestrator that writes the article
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** L
- **Acceptance Criteria:**
  - [ ] Given a data bundle, when the analysis step runs in GitHub Actions with the documents, votes and coalitions, economy, outlook and risks, and stakeholders specialists, then a TypeScript orchestrator starts the specialist agents in parallel through the Claude API, and each specialist agent (Claude Sonnet 5.5) reads only its part of the bundle and a short guide for its role
  - [ ] Given a specialist has finished, when it reports back, then its handoff follows one shared schema: findings, evidence with document references and links, confidence, and open questions
  - [ ] Given all handoffs, when the orchestrator runs, then Claude Opus 5.5 writes in English the executive brief, why it matters, key findings, notes on the top 3–5 documents, what to watch and the risks, and cites the specialists' evidence
  - [ ] Given a specialist fails or returns nothing, when the orchestrator runs, then the article is still written, and the gap is named in the run log, not in the article
  - [ ] Given the quality gate, when it runs, then it checks only for stubs, the executive brief's structure, `validate-article`, English-only text and that every citation exists in the run's sources
  - [ ] Given a run folder holding files outside the aggregation order, when the article is assembled, then those files are not published
  - [ ] Given a run, when it finishes, then the tokens and cost of each specialist and of the orchestrator are recorded
  - [ ] Given the Claude API client and the `riksdag-regering` MCP client, when tests run, then both sit behind interfaces with fakes that can be set to succeed, be slow, fail or return nothing, and the whole orchestrator runs in CI without any AI spend
  - [ ] Given a fake set to fail for one specialist, when the test runs, then the article is still written and the gap appears only in the run log
  - [ ] Given output produced with any fake switched on, when the publish step runs, then it refuses to publish it
  - [ ] Given the specialist registry, when the tests run, then a test fails for any specialist that does not declare its part of the bundle, its handoff schema, its model and a cost estimate
  - [ ] Given a finished article, when the gate runs, then every `dok_id` and vote it cites exists in that day's data bundle or in a specialist's evidence, and a citation that does not stops the article
  - [ ] Given the aggregator, when the tests run, then a test fails if it would publish a file that is not in its aggregation order
- **Notes:** Asked for by the maintainer on 2026-12-14, replacing the single agent that writes 23 files in two passes. The 1.8 MB of templates and methodology becomes one short guide per role. A mapping on 2026-12-14 found that the aggregator publishes every `.md` file in the run folder, so process files such as `mcp-reliability-audit.md` reach readers; only `executive-brief.md` is required by the renderer; no script reads the templates or the methodology files. Decided on 2026-12-14: a TypeScript orchestrator, Sonnet 5.5 specialists, Opus 5.5 for the orchestrator. GitHub Actions rather than a Supabase Edge Function, because a run takes several minutes, well past an Edge Function's time limit, and it needs the repository's scripts and a pull request. Specialists in every run, decided on 2026-12-14: documents, votes and coalitions, economy, outlook and risks, and stakeholders. The election 2026 specialist runs once only (US-0208). The fakes, the specialist contract test, the citation existence check and the aggregation test were added on 2026-12-14 after a review of FounderOS 2.0; today's evidence check only verifies that a `dok_id` is present, not that it exists. Since 2026-12-17 the votes specialist gets every recorded vote of the window, with what the vote was on, its counts by party and what the same report decided without a recorded vote; before that, the votes came from the chamber's calendar, which cuts a long list of reports short. On a day with many votes the closest ones are listed, with the number left out. A specialist may be sent 36,000 tokens since the same day, when 30,000 left out two specialists of an election run; the worst case of an election article was then $2.945. With the correction after the reviews (US-0209) it became $3.405, and it is $3.565 since the writer's answer may be 20,000 tokens long instead of 16,000, which cut off two of five election runs. The limit per run was raised from $4.00 to $5.00 with it, on 2026-12-17, so that a second article still fits after a first of up to $1.745; with the longer answer that is $1.585. Which parties have a majority together is worked out by a program from the official result since the same day, after an article said that no group of fewer than four had one. The election article is 2,400 to 3,000 words, since a longer one twice came near the length of an answer and once passed it.
- **Dependencies:** US-0203.

**US-0208: One analysis of the 2026 election** 🚧 In progress

- **As a** reader
- **in order to** understand the result of the September 2026 election and what it means for the Riksdag
- **I would like to** read one article that looks back at the election, written once with an election specialist
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [ ] Given the maintainer starts the analysis by hand with the election option, when it runs, then an election 2026 specialist (Claude Sonnet 5.5) joins the other specialists and hands over the result, seat changes, government formation and what they mean for the coming term, with sources such as val.se and data.riksdagen.se
  - [ ] Given the handoffs, when the orchestrator (Claude Opus 5.5) runs, then it writes one article in English, translated into Swedish (US-0508), and opens one pull request
  - [ ] Given the scheduled daily runs, when they run, then the election specialist is not part of them
- **Notes:** Decided on 2026-12-14: the election is over, so one run is enough. The archive stops on 2026-06-13, before the election, so this article bridges the gap. The `news-election-cycle` workflow is already started by hand only and is replaced by this run.
- **Dependencies:** US-0206, US-0207, US-0508.

**US-0209: Independent review of each article** 🚀 Deployed

- **As a** maintainer
- **in order to** publish articles that are accurate, neutral and clear to a reader who knows nothing about the run
- **I would like to** have agents that did not write an article review it, each within its own mandate, and report to me in the pull request
- **Epic:** 02 Newsroom
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a finished English article, when the review step runs, then two reviewers read it separately and never see each other's reports, and neither is the orchestrator that wrote it
  - [ ] Given the cold reader, when it reviews, then it receives only the article, nothing from the bundle or the handoffs, and reports what it understood the article to say, where it hesitated and what it could not work out
  - [ ] Given the source reviewer, when it reviews, then it reads the article against the data bundle and the specialists' evidence and reports every claim that the cited document or vote does not support
  - [ ] Given either reviewer, when it reads a sentence, then it reports any sentence that tells the reader what to think of a party, a member or the government, praise included, and any sentence whose claim cannot be false
  - [ ] Given two specialists whose handoffs disagree, when the source reviewer reads the article, then it reports a disagreement the article has smoothed over or left out
  - [x] Given the reviewers' briefs, when the review step starts, then they receive pointers to the article, the bundle and the handoffs, never a summary written by the orchestrator
  - [x] Given a review, when it finishes, then the reviewers change nothing in the article, and their findings are listed in the pull request description sorted as A (blocks publishing), B or C
  - [x] Given A or B findings, when both reviews are done, then the writer answers each once, by correcting the passage or by giving the reason it holds, the article check runs again, the Swedish article is made from the corrected text, and the pull request shows every answer
  - [x] Given a sentence without room for an exception, such as one with "every", "no" or "only", when the source reviewer reads the article, then it answers for each such sentence if it holds, and every one it does not confirm is a finding
  - [ ] Given a finding at level A, when the publish step runs, then the pull request is opened as a draft and the article is not published until the maintainer has decided
  - [ ] Given a week of published articles, when the weekly review runs, then one reader reads them in order and reports repeated phrasing, a drift in tone, and an imbalance in how often and how favourably the parties are described, changing nothing
  - [x] Given a run, when it finishes, then the tokens and cost of each reviewer are recorded with the rest of the run (US-0206)
- **Notes:** Asked for by the maintainer on 2026-12-14, after the review roles in his novel method (romanarbete): the writer never reviews its own work, a cold reader gets only the text, a project reader reads it against the sources, and a reader of the whole block finds what no single review can see. The judgement test and the claim test come from the same method. Reviewers report and never rewrite, because the sources own the facts and a language pass must not change what a party did, voted or proposed. Reviewers should run on a different model or a sharply different brief from the orchestrator, since a reviewer sharing the writer's model shares its blind spots. Review judges one article; it does not replace an evaluation set that tests changes to prompts and models against known days, which is still to be written as a story. The translation (US-0508) is not reviewed by these reviewers; its fidelity is US-0508's concern. Changed on 2026-12-16, after runs whose A findings mostly took the article to be right in their own explanation: a reviewer now explains and checks a finding before it grades it, a finding without a fault is left out, one it is unsure of is never graded A, and the cold reader grades A only for a judgement of politics or for two passages that contradict each other. Added on 2026-12-17, after three unsupported sentences that the reviewers had found reached the pull request of an election article: the writer corrects its own text after the reviews. The reviewers still never rewrite, no reviewer reads the corrected text again, and an A finding still makes the pull request a draft. Added the same day, after the first run with that step left three wrong absolute claims unseen and one correction half made: a program lists the sentences without exceptions, and the source reviewer gives a verdict on each; the writer names every other place of a claim it corrects, and the finding stays open when one of them still stands.
- **Dependencies:** US-0206, US-0207.

**US-0210: Article feed and notifications for other publications** 🚀 Deployed

- **As a** publication that builds on Riksdagsmonitor, such as Torgny
- **in order to** receive each new or corrected analysis with its evidence, without scraping web pages
- **I would like to** read a machine-readable feed of published articles and be notified when it changes
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a published article, when the deploy finishes, then one JSON file per article sits at a stable URL with its id, version, article type, publication date, covered period, title, summary and body in English and Swedish, every cited `dok_id` and vote with its link, and the specialists' findings, evidence, confidence and open questions
  - [x] Given the feed index, when it is read, then it lists every article with its id, version, last change and URL, so a reader can find what changed since its last visit without reading every file
  - [x] Given a published article whose content changes, when it is deployed again, then its version changes and the file states the reason, and a withdrawn article keeps its file with the status withdrawn
  - [ ] Given a deploy that published, changed or withdrew articles, when it finishes, then each configured subscriber receives a webhook holding only the event, the article id and the version, never the content
  - [x] Given a webhook, when it is sent, then it carries a timestamp and an HMAC SHA-256 signature over the timestamp and the body, made with that subscriber's own secret from the repository's secrets
  - [x] Given a subscriber that does not answer, when the webhook fails, then it is tried again a limited number of times, the failure is logged, and the deploy still succeeds, since the feed remains the source of truth
  - [x] Given no subscriber or no secret configured, when the deploy runs, then no webhook is sent and nothing else changes
  - [x] Given articles published before this story, when the feed is built, then they are listed with the metadata that exists, and evidence that does not exist is marked as not available, never filled in
  - [x] Given the webhook sender, when the tests run, then a fake receiver checks the signature, the timestamp and that no content is sent
- **Notes:** Asked for by the maintainer on 2026-12-14 so that Torgny can receive Riksdagsmonitor's analyses. Riksdagsmonitor publishes only its neutral analysis; any perspective, such as Torgny's social-liberal one, is written by the receiving publication and never here, so the site's non-partisan promise is not affected. The webhook only says that something changed and the subscriber fetches the content from the known URL, so a forged or replayed call can at most cause a fetch of real data. `data/news-articles.json` already holds the article metadata and can be the starting point for the index. The webhook step belongs to the deploy workflow (US-0906). Deployed on 2026-12-15 at https://riksdagsmonitor.netlify.app/feed/v1/index.json. A vote is found through its committee report in the article's list of documents. One criterion is open: the notification is ticked when it has been seen live, after the first subscriber is added.
- **Dependencies:** US-0206, US-0207, US-0906.

**US-0211: Our own servers for open data** 🚀 Deployed

- **As a** maintainer
- **in order to** keep the newsroom's sources up without paying for servers or depending on a stranger's
- **I would like to** run the MCP servers for Statistics Sweden and the European Parliament as functions in the Supabase project
- **Epic:** 02 Newsroom
- **Priority:** Medium
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a caller without the key, when it calls a server, then it is refused before anything is read
  - [x] Given the key, when the newsroom collects its context, then it gets the latest unemployment, inflation, GDP, public finances, government debt and housing figures from SCB
  - [x] Given no key or a server that is down, when the newsroom runs, then SCB is listed as a failed source and the run goes on
  - [x] Given the SCB server is deployed to Supabase, when an article is written, then it can use SCB's figures
  - [x] Given the European Parliament server, when a caller with the key asks for members, votes, adopted texts, sittings or written questions, then it gets the European Parliament's own data, with the Swedish members named in each roll-call vote
  - [x] Given something the European Parliament has not published, when it is asked for, then the answer is empty with a note, never 0 and never an estimate
  - [x] Given the European Parliament server is deployed to Supabase, when a caller with the key uses it, then it answers within the limits of a Supabase function
  - [x] Given the key, when the newsroom collects its context, then it gets the texts the European Parliament adopted in the last three weeks and up to four roll-call votes on whole texts, with how the Swedish members voted
  - [x] Given no key or a server that is down, when the newsroom runs, then the European Parliament is listed as a failed source and the run goes on
  - [x] Given the European Parliament's key is saved for the newsroom, when an article is written, then it can use the European Parliament's votes and texts
- **Notes:** Asked for by the maintainer on 2026-12-16, when the public SCB server the newsroom used had been suspended. The SCB server is copied from `isakskogstad/SCB-MCP` (MIT) and reads only SCB's open data. The European Parliament server is our own and reads the European Parliament's open data directly. `Hack23/European-Parliament-MCP-Server` was tested on 2026-12-16 and not used: it fits the limits, but gave former members of other countries as Swedish ones and 0 votes for and against in adopted votes. The European Parliament server was deployed on 2026-12-16. The newsroom's specialist on votes gets its digest, which is left out of an article when it has no link to the day's documents.
- **Dependencies:** US-0207.
