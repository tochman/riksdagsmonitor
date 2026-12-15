# Tech Stack Decisions: U5 `u5-publish-workflow`

Upstream: `codekb/riksdagsmonitor/technology-stack.md` (technology-stack), `inception/requirements-analysis/requirements.md` (requirements), `functional-design/functional-spec.md` (functional-spec) and `functional-design/rules.md` (rules).

U5 adds no dependency.

| Area | Decision | Why | Alternatives rejected |
|---|---|---|---|
| Language and runtime | TypeScript (strict, ES modules with `.js` imports) on Node 26, under `scripts/newsroom/publish/` | Same stack as U1 to U4 | Shell in the workflow file (hard to test) |
| Workflow | One plain GitHub Actions file, `.github/workflows/newsroom.yml`, runner `ubuntu-26.04` | Requirements: no `gh aw`; the pattern of the nightly workflows | Three workflows that start each other (needs a stronger token) |
| Git | The `git` command, started with an argument list | On the runner; exact control of the push condition (`--force-with-lease` with the commit that was read) | A pull request action from the marketplace (a new party with the token, and no such condition) |
| GitHub | The `gh` command on the runner, only through `gh api` with JSON, also for opening and changing the pull request | On the runner; `gh api` works the same in old and new versions, and bodies go in through a file | Octokit (new dependency) |
| Comparing the pull request's branch (BR3.2) | GitHub's comparison of `main` with the branch: it gives the changed files and the common starting commit, which is the "branch's own starting point on main" of BR3.2 | The same files the pull request shows, also after the maintainer updated the branch from `main`; no history to fetch | The parent of the first commit (wrong after such an update); fetching the history (5 GB) |
| Limits of that comparison | All pages are read. The job fails before the push, naming the limit, when the answer says there are more than 250 commits or 300 changed files, which is all GitHub gives | A cut answer would lose the maintainer's changes silently | Reading the first page only |
| Base of the new commit | The commit the run started from (`GITHUB_SHA`), which all three jobs check out with `fetch-depth: 1`. The branch's commit and the common starting commit are fetched one by one with depth 1 | Every job sees the same code and archive; `main` may move on, and GitHub shows the pull request correctly all the same | The newest `main` at publish time (not what was rendered) |
| Rendering | The existing renderer and aggregator, called as functions | The site build uses the same ones (NFR3.6) | Starting the commands for each article |
| Page check | The installed `htmlhint` package with `.htmlhintrc`, and the HTML parser the renderer already uses | The repository's own rules | Regular expressions on HTML |
| Passing the run folder | `upload-artifact` and `download-artifact`, pinned, one name per job, overwriting on, 90 days | In use in `release.yml`; 90 days is the most a public repository allows | The cache (may vanish); a branch (write access in every job) |
| Date rules | One constant, 2026-12-15, in `scripts/render-lib/` for BR2.1, BR2.5 and the coverage report | One answer for the newsroom and the build | Three constants; a setting |
| Old workflows | Remove the schedule by hand from source and compiled file | FR8.4; the compiler is not installed here | Compiling all of them again with another compiler version (a large change to paused files) |
| Tests | Vitest 5 under `tests/newsroom/publish/` and `tests/workflows/newsroom.test.ts`, with local git repositories in temporary folders and a fake for `gh` | Team testing posture | A test repository on GitHub |

## Hosts per job

| Job | Hosts |
|---|---|
| All | `api.github.com`, `codeload.github.com`, `github.com`, `nodejs.org`, `objects.githubusercontent.com`, `registry.npmjs.org`, and the hosts of GitHub's artifact storage: `results-receiver.actions.githubusercontent.com` and each `productionresultssa<n>.blob.core.windows.net` by its full name, as GitHub lists them at `https://api.github.com/meta` when the workflow is written |
| `collect` | The hosts U2's clients call, taken from its code when the workflow is written |
| `analyse` | `api.anthropic.com` |
| `publish` | None besides those for all |

## Risks

- **A missing host** stops a job, and shows only in a real run. The first hand-started run tests the list; a blocked host stands in harden-runner's report. GitHub may add storage hosts later; the upload then fails, and the list is renewed from the same address. A wildcard would avoid that, but anyone can own an address that matches it.
- **The first real run** is also the first time the built-in token opens a pull request here. The setting that allows it is off today; the error names it.
- **Rendering changes reach every article.** NFR7.3 guards the archive.
