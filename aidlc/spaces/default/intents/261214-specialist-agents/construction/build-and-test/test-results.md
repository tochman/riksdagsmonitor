# Test Results: the newsroom with specialist agents

Upstream: the five units' `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md`. Run on 2026-12-15 on the working tree at commit `062d391755`, on Linux with **Node 22.23.5**. The project and CI use Node 26, which is not installed on this machine.

## Result

Every build and test command passes. Four kinds of target cannot be checked before the newsroom runs on GitHub, and are `Unverified` (see the matrix in `build-and-test-summary.md`).

## After the repair (Loop-back 1)

The repair changed `.github/workflows/newsroom.yml` and `tests/workflows/newsroom.test.ts`, and nothing that the site or the newsroom's code uses. These were run again, each with exit code 0:

| Check | Result |
|---|---|
| `npx vitest run tests/workflows/newsroom.test.ts` | 19 tests passed |
| `npx vitest run tests/newsroom/`, then the type check of the scripts and ESLint on `scripts/newsroom` and `tests/newsroom` | 76 test files and 1,203 tests passed; types and lint clean |
| `npx eslint tests/workflows/newsroom.test.ts` | Clean |

**The full suite, the coverage commands and the site build were not repeated.** The numbers below are from before the repair. The team runs the full suite once in each piece of work.

## Commands

| Check | Command | Exit | Result |
|---|---|---|---|
| Types, scripts | `npx tsc --noEmit -p tsconfig.scripts.json` | 0 | Clean |
| Types, browser | `npx tsc --noEmit -p tsconfig.browser.json` | 0 | Clean |
| Lint | `npx eslint . --ignore-pattern '.cache/**' --ignore-pattern 'builds/**'` | 0 | 0 errors, 1 older warning in `scripts/build-csv-contracts-fixture.ts` |
| Full suite with coverage | `npm run test:coverage` | 0 | 539 test files passed, 1 skipped; 7,866 tests passed, 1 skipped; 578 s |
| Site build | `npm run build` | 0 | 1,459 pages in `dist/`; 5 min 41 s |
| Unused code, CI's blocking part | `npx knip --no-progress --include files,dependencies,unlisted,binaries,unresolved,duplicates` | 0 | Clean after the fix below |

Plain `npx eslint .` ends with 1 on this machine, for one error in `.cache/u1-foundation/legacy-usage.ts`. That folder is ignored by git and is not in CI.

The skipped test is `tests/mcp-client-smoke.test.ts`, which calls the live Riksdag server and is skipped by design.

The full run includes every test command in the units' instructions, also the older tests that the U5 summary listed as not run.

## Coverage

**Whole project** (floor: lines 80, statements 80, functions 70, branches 70), from the full run:

| Lines | Statements | Functions | Branches |
|---|---|---|---|
| 93.43 % | 91.99 % | 94.95 % | 82.86 % |

**Each unit** (target: lines 90, branches 85), with the command in its `unit-test-instructions.md`, each with exit code 0:

| Unit | Test files | Tests | Lines | Branches |
|---|---|---|---|---|
| U1, pattern over all of `scripts/newsroom/**` | 76 | 1,203 | 97.71 % | 92.35 % |
| U2 `collect/`, `bundle/` | 20 | 224 | 98.33 % | 90.94 % |
| U3 `translate/` | 11 | 170 | 100 % | 97.1 % |
| U4 `analyse/` | 17 | 391 | 99.8 % | 95.03 % |
| U5 `publish/` | 15 | 257 | 98.74 % | 92.08 % |

U1's target is for every module in `claude/`, `budget/`, `run-log/` and `shared/`. All have 100 % of lines; the lowest branches are `run-log/guards.ts` with 90.62 % and `shared/clock.ts` with 90.9 %.

The entry file `scripts/newsroom/collect.ts` has 0 % and is left out of U2's target by its plan. No test starts it the way the workflow does, unlike the steps of publish.

A first attempt at the five coverage commands ended with 1, because the options stood in another order and every file in the project was counted. All tests passed in it too. The table shows the commands as documented.

## Site build: archived pages

730 files under `news/` and `analysis/daily/` differ from the last commit, in time stamps only. So the changed renderer and aggregator leave the published articles as they were.

## Fixed in this stage

- **`knip.json`**: the hand-run tool `scripts/newsroom/tools/record-search-fixtures.ts` was reported as an unused file, which fails the check `knip.yml` on a pull request. Its folder is now listed as a starting point, like other such folders. No check was switched off.

## Packages with known flaws

`npm audit --omit=dev` lists three packages: `cross-spawn` (critical, on Windows only), `ws` (high) and `zod` (high). All have a fix through `npm audit fix`. The packages were in the project before this work; the Claude SDK names `zod` as an optional companion. Nothing was changed, because no plan names it.

## What was not tested

- No test called Claude or GitHub, and only the skipped test would call the Riksdag server.
- The tests run in Node with a DOM emulator (happy-dom). No browser opened an article page made from `article.sv.md`, and Cypress was not run.
- The workflow file has not run on GitHub.

## Failure log

No command failed for a fault in the newsroom's code. The targets below are `Unverified`:

| Target | Why | What would settle it |
|---|---|---|
| Time of a real run: collect about 5 and under 15 minutes (U2 NFR2.2), an article under 10 (U4 NFR2.2), publish under 10 (U5 NFR2.2) | Needs real servers, Claude and GitHub's machines | The three runs started by hand |
| The key is locked to `main` (U5 NFR4.9) | The GitHub environment `newsroom` does not exist yet; read with `gh api` on 2026-12-15 | The maintainer sets it up, then reads the rule |
| The monthly limit of $100 (NFR1) | Set in the Claude Console | The maintainer sets it |
| The host lists are enough for a run (U5 NFR4.4) | The two missing hosts are added, but a test can only compare the file with its own lists | The first run, and harden-runner's report of it |

No later stage in this plan owns them: the next one sets up CI.

**Accepted by the maintainer on 2026-12-15** ("Accept failure"). The targets stay `Unverified` until the maintainer's setup and the first real runs.

## Loop-Back Log

### Loop-back 1 — 2026-12-15T13:34:39Z

- **Diagnosis**: the three jobs in `.github/workflows/newsroom.yml` block every host that is not listed. `release-assets.githubusercontent.com` and `raw.githubusercontent.com` are not listed, while `quality-checks.yml` allows both for the same checkout, Node and install steps. If the runner has to download Node 26, the job would probably stop before any newsroom code runs. Found by reading the two files (U5 review finding R-01); not seen in a run.
- **Root-cause stage**: code-generation, unit `u5-publish-workflow`.
- **Planned fix**: add `release-assets.githubusercontent.com:443` and `raw.githubusercontent.com:443` to the list of each of the three jobs, and first change `tests/workflows/newsroom.test.ts` so that it expects them.
- **Estimated impact**: effort: a few lines and one test. Financial cost: none. Risk: low; two more GitHub hosts can be reached, also from the job that has the Claude key.
- **Result**: done, test first, and checked by a second reviewer, who reports the finding as fixed.
- **Not solved by this**: only a run proves the lists, and the other `Unverified` targets need a real run or the maintainer's setup.
