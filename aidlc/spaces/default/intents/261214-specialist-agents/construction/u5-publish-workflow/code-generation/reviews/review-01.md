## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T12:46:30Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | .github/workflows/newsroom.yml > allowed-endpoints of the collect, analyse and publish jobs (all three omit hosts that `quality-checks.yml` allows for the same checkout, setup-node, npm cache and Node 26 steps) | Every job blocks all hosts except its list. `quality-checks.yml` runs the same checkout, `setup-node` (Node 26, `cache: npm`) and `npm ci`, and it also allows `raw.githubusercontent.com`, `release-assets.githubusercontent.com`, `pipelines.actions.githubusercontent.com` and `*.blob.core.windows.net`. `newsroom.yml` allows none of the first three and replaces the wildcard with 140 listed storage hosts, which skip 20-29 and 50-99. The code summary already admits that the first two may be needed. If setup-node or the cache hits a host that is not listed, all three jobs fail before any newsroom code runs. | Add `raw.githubusercontent.com`, `release-assets.githubusercontent.com` and `pipelines.actions.githubusercontent.com` to each job, or record why that workflow needs them and this one does not. Decide whether `*.blob.core.windows.net` is needed for the cache and artifact hosts. The host test in `tests/workflows/newsroom.test.ts` only repeats the file's own lists, so update it to expect the corrected set. Run once and read harden-runner's report before trusting the lists. | New |
| R-02 | Minor | scripts/newsroom/publish/push.ts > push(); scripts/newsroom/publish/git.ts > push(); scripts/newsroom/publish/pull-request-text.ts > changeLines | When a date's pull request is open, the branch is rebuilt as one commit and force-pushed (this is BR3.2/BR3.4 as designed). Maintainer commits to files outside the article folders are dropped. The pull request text names the files, but not the SHA of the replaced tip. Getting those commits back then depends on GitHub's force-push timeline entry or the reflog. | Put the replaced tip's commit SHA in the run's section of the pull request text, when `notTaken` is not empty, so the dropped commits can be found. | New |
| R-03 | Minor | .github/workflows/news-*.lock.yml (13 files) and the 13 `news-*.md` sources | The schedules were removed from the compiled files by hand, and the summary states that the compiled files no longer match their sources. The compile step may overwrite the edit or refuse a hand start. The unit changes the sources the same way, so a recompile should give the same result, but nobody has checked that. | Before merge, compile one old workflow and diff it against the edited file. Otherwise put the "run Compile first" note in the pull request text. | New |
| R-04 | Minor | .github/workflows/newsroom.yml > publish job, steps "Prepare the articles" and "Push and open the pull request" | The step that runs the site's code on model-written text and the step that holds the token share one runner and one checkout. The path-allowed check stops changes to tracked files, but `node_modules` is ignored by git, so it is not covered. The mitigations stand (no token in the prepare environment, `--ignore-scripts`, a path check before the commit), so this is residual risk and not a defect. | Note the residual risk in the security design, or run the push step from a fresh checkout. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `vitest` (publish, integration u5-publish, workflows/newsroom, render-lib) | PASS: 21 files, 318 tests | Matches the summary. The workflow test cannot find the host gap above, because it compares the file with itself. |
| `vitest` (render and article tests, including archive-page fixtures and the political-context tests) | PASS: 13 files, 433 tests | Articles dated before 2026-12-15 render as before. The `isNewsroomDate` gate is applied in the aggregator, `article-pages` and the renderer, and the stored pages of earlier dates are compared. |
| `tsc --noEmit -p tsconfig.scripts.json` | clean (no output) | |
| `eslint` on the named paths | clean (no output) | |
| Not run | `tests/newsroom/run-log`, `analyse`, `translate`, `collect/collector`, `news-workflow-pass2-budget-contract` and `check-pat-fallback-coverage` were not run by me | Per the code summary they pass (654 tests). |

### Summary

The design holds up. The token is deleted from the environment of the push step and is given only to `git` and `gh`. The prepare step runs the site's code with no token. Untrusted text is kept out of commands, the branch name, the commit message and log lines. Re-running publish is safe. Earlier-dated articles are unchanged. The one significant risk is the harden-runner host lists, which leave out hosts that the repository's own working workflow needs. Fix that before the first real run.
