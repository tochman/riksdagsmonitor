## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T13:51:02Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | .github/workflows/newsroom.yml > allowed-endpoints of the collect, analyse and publish jobs (all three omit hosts that `quality-checks.yml` allows for the same checkout, setup-node, npm cache and Node 26 steps) | Every job blocks all hosts except its list. `quality-checks.yml` runs the same checkout, `setup-node` (Node 26, `cache: npm`) and `npm ci`, and it also allows `raw.githubusercontent.com`, `release-assets.githubusercontent.com`, `pipelines.actions.githubusercontent.com` and `*.blob.core.windows.net`. `newsroom.yml` allows none of the first three and replaces the wildcard with 140 listed storage hosts, which skip 20-29 and 50-99. The code summary already admits that the first two may be needed. If setup-node or the cache hits a host that is not listed, all three jobs fail before any newsroom code runs. | Add `raw.githubusercontent.com`, `release-assets.githubusercontent.com` and `pipelines.actions.githubusercontent.com` to each job, or record why that workflow needs them and this one does not. Decide whether `*.blob.core.windows.net` is needed for the cache and artifact hosts. The host test in `tests/workflows/newsroom.test.ts` only repeats the file's own lists, so update it to expect the corrected set. Run once and read harden-runner's report before trusting the lists. | Resolved (reviewer) |
| R-02 | Minor | scripts/newsroom/publish/push.ts > push(); scripts/newsroom/publish/git.ts > push(); scripts/newsroom/publish/pull-request-text.ts > changeLines | When a date's pull request is open, the branch is rebuilt as one commit and force-pushed (this is BR3.2/BR3.4 as designed). Maintainer commits to files outside the article folders are dropped. The pull request text names the files, but not the SHA of the replaced tip. Getting those commits back then depends on GitHub's force-push timeline entry or the reflog. | Put the replaced tip's commit SHA in the run's section of the pull request text, when `notTaken` is not empty, so the dropped commits can be found. | Unresolved |
| R-03 | Minor | .github/workflows/news-*.lock.yml (13 files) and the 13 `news-*.md` sources | The schedules were removed from the compiled files by hand, and the summary states that the compiled files no longer match their sources. The compile step may overwrite the edit or refuse a hand start. The unit changes the sources the same way, so a recompile should give the same result, but nobody has checked that. | Before merge, compile one old workflow and diff it against the edited file. Otherwise put the "run Compile first" note in the pull request text. | Unresolved |
| R-04 | Minor | .github/workflows/newsroom.yml > publish job, steps "Prepare the articles" and "Push and open the pull request" | The step that runs the site's code on model-written text and the step that holds the token share one runner and one checkout. The path-allowed check stops changes to tracked files, but `node_modules` is ignored by git, so it is not covered. The mitigations stand (no token in the prepare environment, `--ignore-scripts`, a path check before the commit), so this is residual risk and not a defect. | Note the residual risk in the security design, or run the push step from a fresh checkout. | Unresolved |
| R-05 | Minor | .github/workflows/newsroom.yml > allowed-endpoints of all three jobs | The host lists were fixed by comparing with `quality-checks.yml` and not from a run. Another needed host would fail every job before any newsroom code runs. | After the first real run, read harden-runner's report and correct the lists. Note this in the pull request text. | New |

> R-01 Reviewer note: The repair adds `raw.githubusercontent.com` and `release-assets.githubusercontent.com` to the collect, analyse and publish jobs (git diff on newsroom.yml, +6 lines). The test's expected host set was updated to match (tests/workflows/newsroom.test.ts line 186). `pipelines.actions.githubusercontent.com` is still left out, and code-summary.md (Step R1) records why: no step here is known to need it. The finding allowed "record why", so this counts as fixed. The blob-host question is not raised again. Residual: harden-runner's report from a first real run has not been read.

> R-02 Reviewer note: No change. The replaced branch tip's SHA is still not put in the pull request text.

> R-03 Reviewer note: No change. The compiled `news-*.lock.yml` files were edited by hand, and nobody has diffed a recompile.

> R-04 Reviewer note: No change. Residual risk: the prepare step and the push step share one runner and checkout, so ignored `node_modules` is not covered by the path check.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/workflows/newsroom.test.ts | PASS: 1 file, 19 of 19 tests | The workflow contract tests pass, including the corrected host set. |
| npx eslint tests/workflows/newsroom.test.ts | PASS: no output | No lint errors. |

### Summary

The repair is small and does what R-01 asked: the missing hosts are added, the test is updated, and the one omission is explained. No Critical or Major findings are open. Three Minor findings from before remain, plus one new Minor about checking the host lists on a first run.
