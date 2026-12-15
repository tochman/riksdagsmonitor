# Code Summary: U5 `u5-publish-workflow`

U5 is the newsroom's workflow and its publish job. The maintainer starts `newsroom.yml` by hand. It collects, analyses and publishes: the finished articles and their English and Swedish pages go to the branch `newsroom/<date>`, with one pull request for each date. It was built test first (TDD), layer by layer, following the approved plan's 20 steps. Change classification: **Normal** (human review and DCO sign-off before merge).

**It has not run on GitHub.** No test reaches GitHub, Claude or the network.

## What the maintainer must set up

1. The GitHub environment `newsroom`, limited to the branch `main`, with the secret `ANTHROPIC_API_KEY`. The branch rule is the only lock that keeps the key from a changed workflow on another branch. Check it before the first run with `gh api repos/{owner}/{repo}/environments/newsroom`.
2. Settings, Actions, General: turn on "Allow GitHub Actions to create and approve pull requests".
3. The monthly spend limit in the Claude Console, before the first measured run.
4. Only if an old news workflow is to be started by hand: run "Compile Agentic Workflows" first.
5. After three measured runs under $4 each: add the schedule in a second pull request. The workflow's opening comment has the lines.

## Files created

| File | Holds |
|---|---|
| `.github/workflows/newsroom.yml` | The three jobs, their rights, secrets and hosts |
| `scripts/newsroom/publish/prepare.ts` | First step, without a token: puts the articles and pages into the checkout |
| `scripts/newsroom/publish/push.ts` | Second step, with the token: commit, push, pull request |
| `scripts/newsroom/publish/step.ts` | What both steps share: run log, result, job summary, start |
| `scripts/newsroom/publish/article.ts` | One article: copy, compare, make pages, check, or put back |
| `scripts/newsroom/publish/page-check.ts` | The check of a finished page |
| `scripts/newsroom/publish/git.ts`, `github.ts`, `command.ts` | Every command the job can make |
| `scripts/newsroom/publish/pull-request-text.ts` | Title, text and job summary |
| `scripts/newsroom/publish/plan.ts`, `paths.ts`, `report.ts`, `console.ts` | The plan, the paths, the errors, the log lines |
| `scripts/newsroom/shared/origin.ts` | The mark that says whether the real services were used |
| `scripts/render-lib/article-pages.ts`, `article-translation.ts`, `newsroom-dates.ts`, `markdown/rehype-heading-ids.ts` | The Swedish page from `article.sv.md`, and the date rules |
| `scripts/types/htmlhint.d.ts` | Types for `htmlhint`, which has none |

Tests: `tests/newsroom/publish/` (14 test files, 6 helpers), `tests/newsroom/integration/u5-publish.test.ts`, `tests/workflows/newsroom.test.ts`, four files in `tests/render-lib/`, and six stored pages in `tests/fixtures/newsroom/archive-pages/`.

## Files changed

- **Page renderer**: `scripts/render-articles.ts`; in `scripts/render-lib/`: `article.ts`, `article-scannability.ts`, `markdown/pipeline.ts`, `aggregator/aggregate.ts`.
- **Moved**: `scripts/newsroom/translate/markdown-readers.ts` to `scripts/render-lib/markdown/`, with new import paths in `translate/check.ts` and `analyse/references.ts`.
- **Earlier units**: `run-log/redact.ts`, `claude/client.ts`, `collect.ts`, `collect/clients.ts`, `collect/collector.ts`, `analyse/job.ts`, `analyse/outcome.ts`, `analyse/plan.ts`, `analyse/references.ts`, `analyse/writer.ts`.
- **13 old workflows**, `.md` and `.lock.yml`: only the schedule is gone. Each `.md` has one comment line that says so.
- **Documents**: `.github/workflows/README.md`, `WORKFLOWS.md`, and U4's `code-summary.md` (one reference in 200 words, not 160).
- **Existing tests**: `redact`, `markdown-readers`, `references`, `plan`, `job` and `writer` got new cases; `news-workflow-pass2-budget-contract` expects no schedule; `political-context` and `render-lib` see deviation 8.

## U4's four review findings

1. A bare e-mail address in running text fails the gate.
2. An address that the check would refuse is left out of the writer's document list, and also out of the evidence in the handoffs.
3. U4's summary is corrected.
4. The length of the writer's finished instructions is checked before the first call.

## Test results (the commands in `unit-test-instructions.md`)

| Check | Result |
|---|---|
| Unit, page, workflow and integration tests | passed: 21 files, 318 tests |
| Collect, analyse, translate, run-log and old workflow tests | passed: 34 files, 654 tests |
| The aggregator's existing tests | passed: 3 files, 272 tests |
| The renderer's existing tests | passed: 10 files, 161 tests |
| `npx tsc --noEmit -p tsconfig.scripts.json` | clean |
| ESLint on the new and changed files | clean |
| Knip | exit code 1, for one file from U2 that nobody imports: `scripts/newsroom/tools/record-search-fixtures.ts`. No unused file, export or dependency in U5. Three exported types in `publish/` are listed for information. Knip also hints that `htmlhint` no longer needs its exception in `knip.json` |
| Coverage of `scripts/newsroom/publish/**` | lines 98.7 %, statements 98.2 %, branches 92.1 %, functions 98 % (target: lines 90 %, branches 85 %) |
| `npm ci --ignore-scripts` in a temporary copy | works: the three jobs' code loads, and four articles were prepared. Run on Node 22, not 26 |
| Time to prepare one article, both pages and all checks | 0.14 to 0.33 seconds |

**Not run**: the full suite (it runs once, at the end of the intent); the older integration tests of U1 to U4 and the tests of `claude/` and `collect/` other than `collector.test.ts`, which are not in the unit's commands although this unit changed code they use; other tests that read the old workflows. The Build and Test run covers all of them.

### Failing first (Red)

| Layer | Failing output before the code |
|---|---|
| 1. Data model | 5 files: modules missing; `redact` 1 failed, 8 passed |
| 2. Data access | 4 files: "Failed to resolve import" |
| 3. Pages | 4 files: `article-pages.js`, `article-translation.js` and `markdown/markdown-readers.js` cannot be resolved |
| 4. Business logic | 3 files: `article.js`, `page-check.js` and `pull-request-text.js` cannot be resolved |
| 5. API boundary | 9 of 10 files: `prepare.js`, `push.js` and `newsroom.yml` missing; 12 tests on U4's findings and the old schedule. `instructions.test.ts` passed at once, since the instructions already named no other language |
| Start outside of Vitest (Step 19) | 1 test: `prepare.ts` ended with "does not provide an export named 'HTMLHint'" |

The last row is a real fault that the other tests did not see. `htmlhint` is a CommonJS package; Vitest accepted the import, plain Node did not, so the publish job would have failed at once on GitHub. Both steps are now started in a test the way the workflow starts them.

**Tests corrected after they were written**, not the rules they check: in layer 3 a heading position and a pattern that was too wide; in layer 5 a clock that cannot wait for real programs, and one comparison; in the integration test the time a page was made is left out of the comparison. In layer 4, 9 of 71 tests failed at the first Green run, and the faults were in the new code (a page selector that also matched the site's own scripts, a list method, a missing value and an error passed on wrongly). The code was corrected.

The integration test came after the code it joins together, as the plan orders. It compares the pages with the shared function `renderArticlePages`, which the command `render-articles.ts` calls, and not with the command itself.

## Repair after Build and Test (Step R1)

Each job's host list lacked two GitHub hosts that "Quality Checks" allows for the same setup steps. `raw.githubusercontent.com:443` and `release-assets.githubusercontent.com:443` are now allowed in all three jobs.

- **Changed**: `.github/workflows/newsroom.yml` (six lines added) and `tests/workflows/newsroom.test.ts` (the expected list).
- **Failing first**: 1 failed, 18 passed. "reach exactly the hosts each job needs" lacked these two hosts in `collect`. The test stops at the first job that fails, so `analyse` and `publish` gave no failing output of their own.
- **After**: 19 passed. ESLint on the test file is clean. The other tests were not run again, because no code they use has changed.
- **Security**: the job with the Claude key can now reach these two hosts as well. Both belong to GitHub. No wildcard was added.
- **Left out**: `pipelines.actions.githubusercontent.com`, which "Quality Checks" also allows. No step here is known to need it.

The tables above are from the first build, before this repair. The file that Knip reported is since listed in `knip.json`, done in Build and Test.

## Deviations from the plan and the design

1. **Small modules the design does not name**: `publish/step.ts`, `shared/origin.ts`, `markdown/rehype-heading-ids.ts` and `scripts/types/htmlhint.d.ts`.
2. **The plan file holds no paths.** Push builds them again from the date and the type.
3. **Log lines**: `::` becomes `: :`, because a space in front of it might not be enough, and `##[` is broken up too. How the runner reads such a line is from memory, not checked.
4. **`setRedactionSecret` takes several values** and keeps its name.
5. **`git` also runs with `--literal-pathspecs`.** After a failed push the branch is read once more, to tell a failed push from one that was overtaken.
6. **One more error code, `bundle`**, for a missing or bad `bundle.json`.
7. **A read of GitHub that fails after the push** is reported as "the pull request could not be opened" or "its text could not be changed", since "Nothing was pushed" would be wrong there.
8. **Two older tests changed outside the plan's list**: `tests/political-context.test.ts` and one test in `tests/render-lib.test.ts` used the date 2099, where the new date rules apply. Only the date changed, to 2026-06-01.
9. **`article.sv.md` is used only for dates from 2026-12-15.** 13 archived folders of May 2026 have an old file of that name with English text.
10. **The scannability option is called `translated`**, not `hiddenTexts: false`. The contents list of a Swedish page shows its own Swedish headings.
11. **A different number of headings is found by the comparison after rendering**, not by the step that sets the ids.
12. **A second section with the same run mark is kept as ordinary text.** The notes on cut texts stand right after the newest section.
13. **An unexpected error from the site's code leaves the article out**, with only the error's type as detail. An error of the machine, such as a full disk, ends the job.
14. **`analyse/writer.ts` and its test changed too**, for findings 2 and 4.

## Open issues

- **The first real run shows what no test can**: whether the host lists are complete, how long the publish job takes (target: under 10 minutes), and whether the writer passes the gate. A blocked host shows in harden-runner's report.
- **The list of 140 storage hosts can go out of date.** The workflow's opening comment says how to renew it.
- **The old workflows' compiled files no longer match their sources.** Starting one by hand may be refused until they are compiled again. All 13 are switched off in GitHub today.
- **Documents**: the totals of workflow files in `README.md` and `WORKFLOWS.md` were already wrong and differ from each other, and the long-horizon sections of `WORKFLOWS.md` still draw a cron trigger. I did not change these.
- **The value `open-pull-request` of `replaces`** is in the plan's type but is never written. The pull request's text takes that fact from the comparison with the branch.
- **If analyse ends with an error after some articles were ready, nothing is published**, as designed. The articles are in the run's artifact.
- **Story status** in `docs/` was not changed. It follows after the full test run and the maintainer's approval, in Build and Test.
