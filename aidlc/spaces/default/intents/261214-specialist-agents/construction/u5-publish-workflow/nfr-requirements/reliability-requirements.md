# Reliability Requirements: U5 `u5-publish-workflow`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR1.1, BR1.6, BR3.1 to BR3.5, BR5.4) and `inception/requirements-analysis/requirements.md` (requirements: NFR3).

| ID | Requirement | Measured by |
|---|---|---|
| NFR3.1 | The finished articles are never lost because publishing failed: the run folder stays as an artifact for 90 days, and the publish job can be repeated without a Claude call. | Tests of BR3.5; `retention-days: 90` in the workflow test. |
| NFR3.2 | A publish job that fails at any step leaves either the old branch or the whole new one, never a part of it. | A test that fails each `git` and `gh` step in turn and compares the remote branch. |
| NFR3.3 | Repeating the job after a failure at any step ends in exactly one open pull request with the run's articles. | The same test, followed by a second attempt. |
| NFR3.4 | Reading from GitHub is tried at most three times, with waits of 2 and 8 seconds, on a network error or a 5xx answer. A push, and opening or changing a pull request, is tried once: the repeated job is the retry. | A test that counts tries on a fake clock. |
| NFR3.5 | The job ends with 0 when it opened or updated a pull request or had nothing to publish, and with 1 otherwise. The run log is closed and uploaded in every case. | Tests on the exit code and log; `if: always()` in the workflow test. |
| NFR3.6 | A page in the pull request is the page the deploy makes, apart from time stamps. | The test of NFR7.2 also renders the article with the site build's command and compares. |

## Rollback

- **An article**: revert the pull request's merge, or restore an earlier Netlify deploy at once (team rule).
- **The newsroom**: turn the workflow off in GitHub. Nothing else depends on it.
- **The renderer and aggregator changes**: revert this unit's commit. Articles that have `article.sv.md` would then show English text on their Swedish page, as articles before this change do.

There is no availability target: this is a batch job, and the site does not depend on it while running.
