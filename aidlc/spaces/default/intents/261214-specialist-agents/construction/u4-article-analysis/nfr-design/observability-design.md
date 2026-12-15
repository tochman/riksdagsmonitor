# Observability Design: U4 `u4-article-analysis`

Upstream: `nfr-requirements/observability-requirements.md` (observability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Outcomes (NFR8.1, NFR8.2)

- `outcome.ts` holds the type ArticleOutcome, its maximum sizes and `isArticleOutcome`. It imports only shared types, so U5 can read outcomes without any Claude code.
- `readArticleOutcomes(record)` checks every entry of `articles` in the run log and fails on the first bad one.
- Outcomes are handed to `recordArticles` after each article. U1 writes them when the log closes.

## Calls (NFR8.3)

The agent label is the role id (`documents`, `votes-coalitions`, `economy`, `outlook-risks`, `stakeholders`, `election`) or `writer`; U3 uses its own. The article id, `<run date>-<type>`, is on every call. U1's totals per agent need no change. The cost of an article is added up from the call records with its id.

## Job log (NFR8.4)

```text
newsroom analyse: propositions started (14 documents)
newsroom analyse: propositions ready (2,140 words, 412 s)
newsroom analyse: motions dropped, gate-failed (389 s)
newsroom analyse: interpellations skipped, cost
```

Only types, reasons and numbers are printed. Texts from replies are in the run log alone.

## Job summary (NFR8.5)

`renderAnalyseSummary(record)` makes one table: type, title, status, reason, specialists answered out of asked, attempts, words and cost. Texts from replies go through `markdownCell` (security-design §6). The entry point appends it to `GITHUB_STEP_SUMMARY` when that is set, also when the job failed.

## What to look at after the first runs

Cost and minutes per article, how often the gate failed and on which check, how often a specialist failed on its JSON, and how often a translation needed its second attempt. All of it is in the run log. No alert is set up (observability-requirements).
