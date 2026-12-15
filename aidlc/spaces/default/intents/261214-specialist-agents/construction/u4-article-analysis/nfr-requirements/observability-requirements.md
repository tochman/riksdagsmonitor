# Observability Requirements: U4 `u4-article-analysis`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR3.6, BR4.5, BR4.7) and `inception/requirements-analysis/requirements.md` (requirements: NFR8).

| ID | Requirement | Measured by |
|---|---|---|
| NFR8.1 | Every planned article has one outcome in `articles` of `run-log.json`, with one reason when it is not ready. It is written when the log is closed, also after an error. U4 exports the type and a guard, and U5 reads it only through them. | A test per status and reason, each checked with the guard. |
| NFR8.2 | The outcome shows which specialists failed and why, and what the gate said about each attempt: at most 30 lines of at most 300 characters, and how many more there were. The article itself never mentions a missing specialist. | Tests on the bounds, and on the writer's request with a failed specialist. |
| NFR8.3 | The calls can be told apart in the log and the pull request summary: the agent label is the role name or `writer`, and the article id is on every call. | A test on the call records of one article. |
| NFR8.4 | The job log has one line when an article starts and one when it ends, with type, status, reason, words and seconds. No document or article text is logged. | A test on the lines. |
| NFR8.5 | The job summary (`$GITHUB_STEP_SUMMARY`) shows one row per article: type, title, status, reason, specialists answered, attempts, cost. Text from the model is escaped for Markdown tables. | A test on the text, with a title that holds a pipe and a link. The workflow step is U5's. |

No alert is set up. A failed job already sends GitHub's own mail to the maintainer, and a run without a ready article shows in the job summary.
