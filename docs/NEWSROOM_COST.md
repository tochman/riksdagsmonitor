# Newsroom: structure and cost of the analysis

Measured on 2026-12-16. It compares the newsroom in `newsroom.yml` with the 14 `news-*` workflows it replaces, as they ran in April and May 2026.

**One article's analysis now costs about $0.30 to $1.05. Before, it cost about $27.** That is roughly 25 to 90 times cheaper. The articles are also shorter, so per word the saving is about 5 to 15 times.

All amounts are the AI models' list prices in US dollars. They are not invoices.

## Cost compared

| | Before (April–May 2026) | Now | Difference |
|---|---|---|---|
| Analysis of one English article | Median $27; most runs $18–42 | $0.31 (3 documents) to about $1.05 (a full week) | 25–90 times cheaper |
| Article length, English | Median 13,000 words | 2,200–2,500 words | 5–6 times shorter |
| Analysis per 1,000 words | About $2.10 | About $0.14–0.42 | 5–15 times cheaper |
| Translation | Median $18 per run, up to 13 languages | About $0.10 for the whole article in Swedish | Not like for like |
| A month | About $10,000 in April, $6,500 in May | At most $88, with 22 weekday runs at the $4 limit | 75–115 times cheaper |
| Analysis runs a month | About 200 successful | About 22, if a weekday schedule is added | |

There is no schedule today. Runs are started by hand, so the newsroom costs nothing between them.

## How the analysis worked before

- One AI agent did the whole job in one long session: it fetched documents, analysed them in several passes, checked the result, wrote the article and opened a pull request.
- Each workflow made one type of article, on its own schedule.
- The instructions, methods and templates it worked from were 72 files, 1.9 MB in all (mid-May 2026).
- It ran through GitHub Copilot, with Opus 4.6, Opus 4.7 or Sonnet 4.6 depending on the date.
- A separate workflow translated: whole articles in April, then short summaries into 13 languages in May.

The session was the expensive part. The model was sent the growing conversation again at every step. A run used a median of 6.9 million weighted tokens (explained under "How this was measured").

## How it works now

Three jobs follow each other. Ordinary code decides the steps, and Claude is called only where judgement or writing is needed.

| Step | What happens | Model |
|---|---|---|
| 1. Collect | Fetches new documents, scores them by significance and cuts the material to a fixed size | None |
| 2. Specialists | Five specialists work at the same time: documents, votes and coalitions, economy, outlook and risks, stakeholders | Sonnet 5.5 |
| 3. Write | One writer makes the article from the specialists' answers and a list of at most 30 documents | Opus 5.5 |
| 4. Check | Code checks the article. If it fails, the writer gets one chance to repair it | None (a repair uses Opus 5.5) |
| 5. Translate | The whole article is translated to Swedish and checked, with at most one second attempt | Sonnet 5.5 |
| 6. Review | Two reviewers that did not write the article read it at the same time: one sees only the article, the other also the documents and the specialists' answers. They report and change nothing | Sonnet 5.5 |
| 7. Publish | Makes the pages and opens one pull request with the reviewers' findings, which a person reads and merges. It is a draft when there is a serious finding or a review is missing | None |

A run about the election adds a sixth specialist.

Step 6 was added after the two runs below, so the measured amounts in this document do not include it. By the limits, it adds at most about $0.36 for each article.

A review of a whole week is a workflow of its own, `newsroom-weekly-review.yml`. It is started by hand and reads the week's published articles in one call.

### Limits that keep the cost down

| Call | Most input tokens | Most output tokens |
|---|---|---|
| Specialist | 30,000 | 6,000 |
| Writer | 40,000 | 16,000 |
| Writer, repair | 60,000 | 16,000 |
| Translation | 18,000 | 20,000 |
| Translation, repair | 40,000 | 20,000 |
| Review, article only | 18,000 | 6,000 |
| Review, with the sources | 70,000 | 8,000 |
| Weekly review | 160,000 | 8,000 |

- **Per run:** at most $4.00. Each call's highest possible cost is reserved before it starts, and an article starts only if its worst case still fits. With both reviews, the worst case is about $2.72 for an article, and about $2.86 in a run about the election.
- **Per weekly review:** at most $0.50, outside the $4.00.
- **Per month:** the plan is a $100 limit in the Claude Console. It has not been confirmed that it is set.

The limits are in `scripts/newsroom/claude/limits.ts` and the prices in `scripts/newsroom/claude/prices.json`.

## The two measured runs

Both are from 2026-12-15.

| | One day, 3 documents | One week, 56 documents |
|---|---|---|
| GitHub run | 49571050035 | 49580956348 |
| Claude calls | 7 | 14 |
| Specialists | $0.12 | $0.75 |
| Writer | $0.19 | $1.38 |
| Swedish translation | $0.10 | Not reached |
| **Total** | **$0.40** | **$2.13** |
| Articles | 1, passed at the first attempt | 2, both refused by the check |

In the week's run:

- **The writer was cut off.** Its first answer reached the output limit for both articles and had to be written again. Those two lost answers cost $0.80 of the $2.13. The writer's effort setting has since been lowered from high to medium (#14).
- **Both articles were refused** because the opening did not name a document. They were corrected by hand and published in #15. The writer's instructions were changed in #14.
- **Two more article types were skipped**, because their worst case no longer fitted in the $4.

If the writer is no longer cut off, a full week's article should cost about $0.65 to $0.70 plus translation. That is an estimate and has not been tested.

## Why it is cheaper

1. **Less reading.** Each call gets a short, prepared selection once, instead of a long session that is sent again at every step. This is the main reason.
2. **The right model for each step.** Sonnet does the specialist work, and Opus only writes.
3. **Code does the routine work.** Collecting, checking and publishing use no AI.
4. **Shorter articles and fewer languages.** This is a smaller product, not only a cheaper one.
5. **Lower prices.** Opus 5.5 costs $4 / $20 per million input / output tokens. The calculation uses $5 for input to the earlier Opus models.

## How this was measured

**Before**
- The old workflows wrote their usage in the footer of each pull request, as "effective tokens": input counts 1, cached input 0.1, output 4 and cache writes 1, times a factor for the model.
- The factors changed between versions of the tool. Each run was therefore matched to the version and model in its own workflow file, and the factor was divided out.
- The weighted tokens were then multiplied by the model's input price: $5 per million for Opus 4.6 and 4.7, $3 for Sonnet 4.6.
- This covers 324 analysis runs and 111 translation runs. Runs from late May are left out, because their numbers could not be matched to a known factor.
- The month totals multiply the average cost by the number of successful runs. Failed runs are not included, so the real totals were probably higher.

- Article lengths are the words on the published English pages, counted the same way for both: 334 pages from April and May, and the two from 2026-12-15, after they were corrected by hand.

**Now**
- The cost comes from each run's own log, `run-log.json`, which records the tokens and list price of every call. GitHub keeps it for 90 days.

**How far to trust it**
- The old figures are an estimate, but rest on many runs. What was actually paid to GitHub is not known.
- The new figures rest on two runs only, and the larger one did not produce an approved article by itself.
- Article quality was not compared.

## What to measure next

`newsroom.yml` asks for three measured runs under $4 before a weekday schedule is added. A run over 7 days with the corrected writer would show whether articles pass without hand corrections, and what a full week really costs.
