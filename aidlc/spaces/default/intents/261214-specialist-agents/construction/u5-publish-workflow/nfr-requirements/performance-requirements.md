# Performance Requirements: U5 `u5-publish-workflow`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules), `inception/requirements-analysis/requirements.md` (requirements: NFR1, NFR2) and `codekb/riksdagsmonitor/technology-stack.md` (technology-stack). The requirement numbers are this unit's own.

No questions were asked: the maintainer's answers Q1 to Q6 in Functional Design and the requirements settle every target.

## Cost

| ID | Requirement | Measured by |
|---|---|---|
| NFR1.1 | Publishing makes no Claude call, in a first or a repeated attempt. The publish job has no API key, and `scripts/newsroom/publish/` imports neither the Claude client nor the code that calls it. | A test on the imports; the workflow test on the one secret. |
| NFR1.2 | The pull request shows the run's cost per agent and in total, equal to the run log's sums, so that the three measured runs can be compared with $4 (FR8.3). | A test that compares the summary with a run log. |

## Duration

| ID | Requirement | Measured by |
|---|---|---|
| NFR2.1 | Every job has `timeout-minutes: 60`. | The workflow test. |
| NFR2.2 | The publish job is expected to take under 10 minutes with four articles, the installation of packages included. This is a target for the measured runs, not a limit in the code. | The job's duration on GitHub. |
| NFR2.3 | Every `git` and `gh` command ends after at most 120 seconds, and a command that hangs fails the job with its name. | A test with a command that does not end and a short limit. |
