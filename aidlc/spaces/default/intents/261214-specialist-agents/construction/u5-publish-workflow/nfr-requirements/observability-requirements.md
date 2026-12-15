# Observability Requirements: U5 `u5-publish-workflow`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR1.6, BR4.1, BR4.3, BR5.4) and `inception/requirements-analysis/requirements.md` (requirements: NFR8).

| ID | Requirement | Measured by |
|---|---|---|
| NFR8.1 | Every run leaves its run log in an artifact, whichever job it stopped in. | Workflow test: each job uploads with `if: always()`. |
| NFR8.2 | The run log's field `publish` says how publishing ended, with the pull request's number or the reason, and the reason for each article left out. | A test per outcome. |
| NFR8.3 | Every skipped, dropped or left-out article stands in the pull request's text with its one-line reason. The maintainer need not open the log to see why a type is missing. | A test with one of each. |
| NFR8.4 | The job summary of `publish` holds the same content as the pull request's newest section, also when no pull request was made or the job failed. | A test for nothing to publish and for a failure. |
| NFR8.5 | An error names the step and what to do next, in one sentence of at most 200 characters, without a token. | A test per row of the specification's table of errors. |

No alert is set up. GitHub mails the maintainer about a failed run, and a new pull request tells of a good one. A run with nothing to publish is silent on purpose and shows in the job summary.

The three measured runs are judged from the pull requests: total cost, duration of `analyse`, articles ready, and dropped ones with their reason.
