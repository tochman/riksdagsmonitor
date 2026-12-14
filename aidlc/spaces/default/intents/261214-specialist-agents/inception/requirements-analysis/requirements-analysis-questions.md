# Requirements Analysis Questions: restart the newsroom with specialist agents

Most of the work is already settled in the stories (US-0206, US-0207, US-0208, US-0508) and in Ideation. These questions cover what the requirements still need: what one run writes, how cost and failures are handled, and when the run starts.

## Q1. [Product owner] What does one weekday run write?

The old newsroom had 14 article types with one workflow each (government bills, motions, committee reports, evening analysis and so on). The new pipeline runs once per weekday, and the cost ceiling ($4) is set per run.

A. One daily article covering all new documents of the period, every document type together (one run, one article, one cost figure)
B. One article per document type that has new documents (several articles and several orchestrator calls per run)
C. One daily article, but only for the two or three document types with the most new documents
X. Other (please specify)

[Answer]: B

## Q2. [Product owner] What happens on a weekday with no new documents (recess, holidays)?

A. The run stops after collecting: no AI calls, no pull request, and the run log says there were no new documents
B. Write a shorter look-ahead article from the Riksdag calendar instead
C. Look back up to 3 days to find documents
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] What does the one election run (US-0208) gather?

The archive stops on 2026-06-13, before the September 2026 election, so this article bridges the gap.

A. The result and seat changes (val.se), the government formation, and the Riksdag documents from election day up to the day of the run
B. Only the result, seat changes and government formation, with no Riksdag documents
C. The result, the formation, and every Riksdag document since the archive stopped (2026-06-13)
X. Other (please specify)

[Answer]: A

## Q4. [Developer] Where does a run write, and how much of today's publishing chain is reused?

Today a run folder `analysis/daily/<date>/<type>/` feeds `aggregate-analysis.ts`, then `validate-article.ts`, `render-articles.ts` and the news index. The aggregator currently publishes every Markdown file in the folder.

A. The same layout under one new subfolder (for example `analysis/daily/<date>/daily-brief/`), reusing the aggregator, validator, renderer and news index, with the aggregator limited to the files in its order list
B. A new folder layout with a new render path for the new article
X. Other (please specify)

[Answer]: A

## Q5. [Developer] How is the $4 ceiling per run enforced?

A. A hard cap in the orchestrator: every call gets a `max_tokens` limit, the running cost is checked before each call, and the run stops with no pull request if the next call could take it past $4
B. Record and report only, and rely on the Console's $100 monthly limit
C. A hard cap at $4 for the analysis, but the translation may finish even if it crosses $4
X. Other (please specify)

[Answer]: A

## Q6. [Developer] Direct requests with prompt caching, or the Batches API?

The Batches API costs half as much, but a batch can take up to 24 hours (usually minutes), so a run could wait a long time.

A. Direct requests with prompt caching in the first version; turn on Batches later only if the measured runs cost too much
B. The specialists through the Batches API (waiting up to 60 minutes), the orchestrator and the translation as direct requests
C. Everything through the Batches API
X. Other (please specify)

[Answer]: A

## Q7. [Developer] What happens when the article fails the quality gate, or the Opus call fails?

US-0207 already says that a specialist that fails leaves a gap named in the run log while the article is still written.

A. One repair attempt: the gate's failures go back to Opus once; if it still fails, that article is dropped and the run log says why
B. No retry: the article is dropped at once and the run log says why
C. Open the pull request anyway, as a draft marked as failing the gate
X. Other (please specify)

[Answer]: A

## Q8. [Operations engineer] When does the weekday run start, and which documents does it cover?

A. 06:00 UTC Monday to Friday, covering the documents since the previous run (Monday covers Friday to Sunday)
B. 18:00 UTC Monday to Friday, covering the same day's documents
C. 06:00 UTC Monday to Friday, covering only the previous calendar day
X. Other (please specify)

[Answer]: A

## Q9. [Operations engineer] What if the Riksdag MCP server on Render is down when the run collects?

A. Wake it with retries as today's pre-warm does (up to 6 tries, 20 seconds apart), then end the run before any AI call, with the reason in the run log
B. Fall back to the data.riksdagen.se open-data API directly for documents and votes
C. Both: retry first, then fall back to the open-data API
X. Other (please specify)

[Answer]: A

## Q10. [Product owner] With one article per document type, what does the $4 ceiling apply to?

Follow-up to Q1. Each article runs the five specialists, the Opus orchestrator and the Swedish translation. A weekday with four document types is four of those. The $100 monthly limit stays either way; at 22 weekdays a month it is reached sooner when each article has its own $4.

A. $4 per article: a run may cost up to $4 times its number of articles
B. $4 per run, shared by all the articles of that run
C. $4 per run; when the articles would cost more, only the document types with the most new documents get an article
X. Other (please specify)

[Answer]: B

## Q11. [Product owner] With several articles a run, how many pull requests does a run open?

Follow-up to Q1. The scope says one pull request per run (P5).

A. One pull request per run, holding every article of that run in English and Swedish
B. One pull request per article
X. Other (please specify)

[Answer]: A

## Q12. [Product owner] Which document types get their own article?

Follow-up to Q1. The old newsroom wrote articles on government bills, motions, committee reports and interpellations; the periodic reviews and outlooks were separate article types.

A. Those four: government bills, motions, committee reports and interpellations
B. Those four plus written questions
C. Only government bills and committee reports
X. Other (please specify)

[Answer]: A

## Q13. [Product owner] When the shared $4 would run out partway through a run, what happens to the articles?

Follow-up to Q10 and Q5. With $4 shared by all articles of a run and a hard cap that stops before a call could cross it, a busy day may not fit every document type.

A. Write the document types in order of most new documents first; publish the articles finished within $4, skip the rest, and name the skipped types in the run log and the pull request summary
B. Stop the whole run with no pull request
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1: a run writes one article for each document type that has new documents.
- Q12: the document types are government bills, motions, committee reports and interpellations.
- Q11: one pull request per run, holding every article of that run in English and Swedish.
- Q10: the $4 ceiling is per run, shared by all its articles.
- Q13: types with the most new documents go first; articles finished within $4 publish, the rest are skipped and named in the run log and the pull request summary.
- Q5: a hard cap in the orchestrator: every call has a `max_tokens` limit, the running cost is checked before each call, and nothing starts that could cross the ceiling.
- Q6: direct requests with prompt caching; the Batches API only later, if the measured runs cost too much.
- Q7: an article that fails the quality gate, or whose Opus call fails, gets one repair attempt with the gate's failures; if it still fails it is dropped and the run log says why.
- Q2: a weekday with no new documents stops after collecting: no AI call, no pull request, and the run log says so.
- Q8: the run starts at 06:00 UTC Monday to Friday and covers the documents since the previous run (Monday covers Friday to Sunday).
- Q9: when the Riksdag MCP server is down, the run retries as today's pre-warm does (up to 6 tries, 20 seconds apart), then ends before any AI call with the reason in the run log.
- Q3: the one election run gathers the result and seat changes (val.se), the government formation, and the Riksdag documents from election day up to the day of the run.
- Q4: runs write to the same `analysis/daily/<date>/` layout under new subfolders and reuse the aggregator, `validate-article`, the renderer and the news index, with the aggregator limited to its order list.

Does this all look correct before I generate the requirements artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
