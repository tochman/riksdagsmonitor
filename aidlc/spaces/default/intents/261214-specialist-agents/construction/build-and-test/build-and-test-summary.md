# Build and Test Summary: the newsroom with specialist agents

Upstream: the five units' `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md`. Details are in `test-results.md`.

## Status

| Question | Answer |
|---|---|
| Does it build? | Yes |
| Do the tests pass? | Yes: 7,866 passed, 1 skipped by design |
| Ready for a pull request? | Yes, with the open points below in its text |
| Ready for a first real run? | Not yet: the maintainer's setup is missing |

## Tests

| Type | Where | Runs in |
|---|---|---|
| Unit | `tests/newsroom/`, `tests/render-lib/` | Node with happy-dom |
| Integration | `tests/newsroom/integration/` (5 files) | Node with happy-dom, real `git` in U5 |
| Workflow contract | `tests/workflows/newsroom.test.ts` | Node |
| Speed and hostile text | Part of the unit and integration tests | Node |
| Browser | None in this work | Not applicable |

Separate instruction files for performance and security are not written: the strategy is Standard, and those checks are part of the tests above.

## Target Verification Matrix

`P` stands for `construction/`. "Full run" is `npm run test:coverage`, exit code 0. Targets that share a source, a check and a verdict share a row.

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| Coverage floor | Testing Contract of all units | Lines 80, statements 80, functions 70, branches 70 | 93.43 / 91.99 / 94.95 / 82.86 % | Full run | build-and-test | Met |
| U1 coverage | U1 test instructions | Each module: lines 90, branches 85 | Lines 100 %, lowest branches 90.62 % | U1 command, exit 0 | build-and-test | Met |
| U2 coverage | U2 test instructions | Lines 90, branches 85 | 98.33 / 90.94 % | U2 command, exit 0 | build-and-test | Met |
| U3 coverage | U3 test instructions | Lines 90, branches 85 | 100 / 97.1 % | U3 command, exit 0 | build-and-test | Met |
| U4 coverage | U4 test instructions | Lines 90, branches 85 | 99.8 / 95.03 % | U4 command, exit 0 | build-and-test | Met |
| U5 coverage | U5 test instructions | Lines 90, branches 85 | 98.74 / 92.08 % | U5 command, exit 0 | build-and-test | Met |
| Tests in CI before merge | Testing Contract of all units | Selected tests run in CI | CI Pipeline, later in this plan, sets up CI to run these tests before merge | None yet | ci-pipeline | N/A |
| U1 NFR1.1 to NFR1.4 | P`u1-claude-budget/nfr-requirements/` | At most $4.00 a run, also with parallel, retried, timed-out and killed calls; 5 % margin; prices under contract | As expected, with a fake Claude | `budget/`, `claude/`, `integration/u1-three-jobs.test.ts` in the full run | build-and-test | Met |
| NFR1, month | `inception/requirements-analysis/requirements.md` | At most $100 a month, set in the Claude Console | Not known to be set | None | None in this plan; the maintainer | Unverified |
| U1 NFR2.1 to NFR2.3, NFR3.1 | P`u1-claude-budget/nfr-requirements/` | 55-minute deadline, 10-minute call, 30-second count, at most 2 retries | As expected, on a test clock | `claude/gateway.test.ts` | build-and-test | Met |
| U1 NFR4.1 to NFR8.1 | P`u1-claude-budget/nfr-requirements/` | Key never written; exact SDK version; allowed request fields only; files checked on read | As expected; job rights are checked in U5's workflow test | `claude/`, `run-log/`, `workflows/newsroom.test.ts`, `package.json` | build-and-test | Met |
| U2 NFR2.2, typical time | P`u2-bundle-collector/nfr-requirements/` | About 5 minutes, under 15 | No real run | None | None in this plan; first real run | Unverified |
| U2 NFR2.2, NFR2.3, longest time | Same, and `nfr-design/performance-design.md` | Phase budgets add up to 2,710 s, under the 55-minute deadline | As expected, on a test clock | `collect/phases.test.ts` | build-and-test | Met |
| U2 NFR2.4 to NFR2.8 | P`u2-bundle-collector/nfr-requirements/` | 4 calls at a time, 50 a type, 500 rows, 25 MB, no Claude call | As expected | `collect/` tests | build-and-test | Met |
| U2 NFR3.2 to NFR3.7 | P`u2-bundle-collector/nfr-requirements/` | 6 wake-up tries, counted retries, votes first, bundle written last, recorded reply | As expected | `collect/`, `integration/u2-collect.test.ts` | build-and-test | Met |
| U2 NFR4.5 to NFR5.4, NFR8.2 to NFR8.4 | P`u2-bundle-collector/nfr-requirements/` | No secret, listed hosts only, inputs checked, public fields only, reasons logged | As expected | `collect/`, `bundle/`, `workflows/newsroom.test.ts` | build-and-test | Met |
| U3 NFR1.1 to NFR1.3 | P`u3-swedish-translation/nfr-requirements/` | At most 2 calls; instructions under 10,500 characters | As expected | `translate/` tests | build-and-test | Met |
| U3 NFR2.1 | Same | Check under 1 second at 36,000 characters, also on hostile text | Under the limit in the test | `translate/` tests | build-and-test | Met |
| U3 NFR4.1 to NFR9.1 | Same | One file written, only after a pass; article kept apart from instructions; no added link or tag | As expected | `translate/`, `validate-file-ownership-exec-brief.test.ts` | build-and-test | Met |
| U4 NFR1.1 to NFR1.5 | P`u4-article-analysis/nfr-requirements/` | Counted calls; an article starts only when $2.36 or $2.50 fits | As expected | `analyse/` tests | build-and-test | Met |
| U4 NFR2.1 | Same | Ends within the 55-minute deadline | As expected, on a test clock | `analyse/job.test.ts` | build-and-test | Met |
| U4 NFR2.2 | Same | An article without repairs under 10 minutes | No real call | None | None in this plan; first real runs | Unverified |
| U4 NFR2.3, NFR2.4 | Same | Own work under 5 s; hostile text under 5 s, references under 2 s | 0.85 s; at most 0.14 s; at most 0.07 s in the results read | `integration/u4-analyse.test.ts`, `analyse/gate.test.ts`, `analyse/references.test.ts` | build-and-test | Met |
| U4 NFR2.5 to NFR2.7 | Same | Bounded requests, at most 6 calls at once, at most 2 MB | As expected | `analyse/` tests | build-and-test | Met |
| U4 NFR3.1 to NFR9.1 | Same | One failure stops no other article; safe paths; no raw HTML; key-free errors; outcomes logged | As expected | `analyse/`, `integration/u4-analyse.test.ts` | build-and-test | Met |
| U5 NFR1.1, NFR1.2 | P`u5-publish-workflow/nfr-requirements/` | No Claude call in publish; cost shown as in the run log | As expected | `publish/` tests | build-and-test | Met |
| U5 NFR2.1, NFR2.3 to NFR2.6 | Same | 60-minute jobs, 120 s a command, only the run's folders, 60,000 characters, one run at a time | As expected | `publish/`, `workflows/newsroom.test.ts` | build-and-test | Met |
| U5 NFR2.2 | Same | Publish job under 10 minutes | No run on GitHub | None | None in this plan; first real runs | Unverified |
| U5 NFR3.1 to NFR3.6 | Same | Whole branch or none, one pull request, 3 tries for reads, 90 days kept | As expected, with a local repository and a fake GitHub | `publish/`, `integration/u5-publish.test.ts` | build-and-test | Met |
| U5 NFR4.1 to NFR4.3, NFR4.5 to NFR4.8, NFR4.10 to NFR4.13 | Same | Least rights, one secret, token in one step, no outside text in commands, no active content in pages | As expected | `publish/`, `workflows/newsroom.test.ts` | build-and-test | Met |
| U5 NFR4.4, as written | Same | Actions pinned, `harden-runner` first, exact hosts, no wildcard | As expected | `workflows/newsroom.test.ts` | build-and-test | Met |
| U5 NFR4.4, enough for a run | Review finding R-01 | A run reaches every host it needs | Two missing hosts added (Loop-back 1); no run yet | `newsroom.yml` against `quality-checks.yml` | None in this plan; first real run | Unverified |
| U5 NFR4.9 | P`u5-publish-workflow/nfr-requirements/` | Environment `newsroom` limited to `main` | The environment does not exist yet | `gh api repos/{owner}/{repo}/environments` | None in this plan; the maintainer | Unverified |
| U5 NFR5.1 to NFR9.1 | Same | Public data only; a person merges; archived pages unchanged; two languages | As expected; the site build changed time stamps only in archived articles | `publish/`, `render-lib/`, `npm run build` | build-and-test | Met |

## Before the first real run

1. The maintainer creates the GitHub environment `newsroom`, limited to `main`, with the secret `ANTHROPIC_API_KEY`.
2. The maintainer turns on "Allow GitHub Actions to create and approve pull requests".
3. The maintainer sets the monthly limit in the Claude Console.
4. After the first run, read harden-runner's report and correct the host lists if something was blocked.

## Known limitations

- Whether Claude's articles pass the gate and read well is not known. The good articles in the tests are written by hand.
- The addresses of val.se's 2026 result files are not filled in, so an election run would lack the result (US-0208).
- A monthly limit that arrives as a 429 instead of a 402 is treated as a rate limit. No call is paid for, but the run keeps trying.
- No browser has opened a Swedish page made from `article.sv.md`.
- The tests ran on Node 22, not 26. CI runs them on 26.
- Three minor review findings on U5 are open: the pull request's text does not name the commit it replaces (R-02), the old newsroom workflows' compiled files were edited by hand and not compiled again (R-03), and the two publish steps share one machine (R-04).
- The full suite, the coverage commands and the site build ran before the repair of the host lists. That repair changed only the workflow file and its test, which were tested again.
