# Observability Design: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/observability-requirements.md` (observability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Run log (NFR8.1, NFR8.2)

`publish` in `run-log.json` holds the PublishReport: outcome, pull request number, articles with status and reason, reason. `origin` marks stand in `sourcesFrom` and `claudeFrom`. Every job uploads the folder, whatever happened.

## Pull request and job summary (NFR8.3, NFR8.4)

One pure function, `renderRunSection(record, plan, kept, replaced)`, makes the section for both places:

1. One line: run date, run link, stop reason when there is one.
2. Articles: type, title, status, reason, specialists answered, attempts, cost, and for a ready one whether it replaced an earlier article.
3. Not published: each skipped, dropped or left-out article with reason and detail; specialists that did not answer, with their reason.
4. Cost: calls, tokens in and out, and cost per agent, and the total. "Estimates from list prices."
5. What was collected: window, documents per type, sources that failed, and election data when collected.
6. Articles of earlier runs that stay in this pull request, and files on the branch that were not taken.

The fixed text above all sections gives the review duty, the change class and where to make a correction. Prepare writes the job summary when it ends the job itself; otherwise push does, also after a failure.

## Errors (NFR8.5)

A `PublishError` has a step from a fixed list and a message for the maintainer from a table in the code, one entry per row of the specification's table. The message of GitHub or `git` follows, on one line, redacted and cut to 200 characters in all. GitHub's refusal to let Actions open pull requests is known by its answer 403 and the words "not permitted to create"; the setting is named then.

## Job log

```text
newsroom publish: propositions prepared
newsroom publish: motions left out, page-check-failed
newsroom publish: pull request 41 updated (2 articles, 1 kept)
```

Only types, fixed reasons and numbers are printed.

## Judging the first three runs

Total cost per run under $4 (FR8.3), minutes of `analyse`, ready against dropped articles with their reasons. All of it stands in each pull request. No alert is set up (observability-requirements).
