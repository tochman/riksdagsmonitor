# Reliability Requirements: U4 `u4-article-analysis`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR1.4, BR1.7, BR2.5, BR4.4 to BR4.8) and `inception/requirements-analysis/requirements.md` (requirements: NFR3).

| ID | Requirement | Measured by |
|---|---|---|
| NFR3.1 | Timeouts and retries of transient errors are U1's alone. U4 sets no timer and repeats no call for a network reason; the writer's second attempt is a repair (BR2.5). | A test where the gateway returns each failure outcome and the number of requests is counted. |
| NFR3.2 | One failed article never stops another. Only a bad bundle or a file error ends the job early. | A test with three articles where the second fails at each step in turn. |
| NFR3.3 | One failed specialist never stops the other specialists of the article. | A test with one that fails at once and others that answer later. |
| NFR3.4 | The job exits with 0 when it ended by its own rules, also with no ready article, and with an error for a bad bundle or a file error. The run log is closed in both cases. | Tests on the exit code and the log. |
| NFR3.5 | Outcomes and article files never disagree: an outcome becomes ready only after all its files exist, and U4 checks that every file it names is there. | A test that removes a file before the outcome is made. |
| NFR3.6 | A second attempt of the workflow's analyse job is refused by U1 (`rerun-refused`) before U4 does anything. Recovering from a failed run means starting a new one. | A test with run attempt 2: no call and no file. |

There is no availability target: U4 is a batch job, and the site does not depend on it while running. Nothing needs a backup, since published files are in git and the run folder is kept as a workflow artifact by U5.
