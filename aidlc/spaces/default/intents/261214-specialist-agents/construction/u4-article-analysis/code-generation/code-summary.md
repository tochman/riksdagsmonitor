# Code Summary: U4 `u4-article-analysis`

U4 is the newsroom's analyse job. Five specialists (six for the election) read the collected documents, the writer makes the English article from their handoffs, the existing aggregator and four checks judge it with one repair attempt, and U3 translates it. It was built test first (TDD), layer by layer, following the approved plan's 17 steps. Change classification: **Normal** (the job runs in no workflow until U5; human review and DCO sign-off before merge).

## Files created

| File | Holds |
|---|---|
| `scripts/newsroom/analyse.ts` | Entry point; needs `NEWSROOM_RUN_DIR`, writes the job summary |
| `scripts/newsroom/analyse/job.ts` | The job: what may start, what is skipped, the outcomes in the run log |
| `scripts/newsroom/analyse/article.ts` | One article, from specialists to translation |
| `scripts/newsroom/analyse/specialist.ts` | A specialist's instructions, request and result |
| `scripts/newsroom/analyse/writer.ts` | The writer's instructions, the first request and the repair request |
| `scripts/newsroom/analyse/gate.ts` | Files, assembled article and the four existing checks |
| `scripts/newsroom/analyse/plan.ts` | Which articles, in which order, with which documents |
| `scripts/newsroom/analyse/references.ts` | Document ids, numbers, links, tags and the title |
| `scripts/newsroom/analyse/files.ts` | Paths, emptying the article's folder, the list to publish |
| `scripts/newsroom/analyse/data-block.ts` | Outside text between marker lines |
| `scripts/newsroom/analyse/handoff.ts` | The handoff's schema and limits |
| `scripts/newsroom/analyse/parts.ts` | The article's files, and the reading of a writer's reply |
| `scripts/newsroom/analyse/outcome.ts` | How an article ended: type, limits, guard, reader |
| `scripts/newsroom/analyse/roles.ts` and `roles/*.md` | The six roles and their guides (627 to 684 words each) |
| `scripts/newsroom/analyse/summary.ts` | The job summary, and `markdownCell` for outside text |

Tests: `tests/newsroom/analyse/` (16 test files and 3 helpers), `tests/newsroom/integration/u4-analyse.test.ts` and `tests/render-lib/coverage-report-date.test.ts`.

## Files modified

- `scripts/render-lib/aggregator/aggregate.ts`: no coverage report in articles dated 2026-12-15 or later.
- `docs/features/epic-02-newsroom.md`: US-0206 set to 🚧 In progress in its marker and the epic's status line. `docs/FEATURES.md` needed no change: the row of epic 02 is already 🚧 In progress.
- `tests/render-lib.test.ts`: one test of the coverage report used the date 2099-01-01 and now uses 2026-06-01 (deviation 13).

## Key implementation decisions

- **The steps of an article are written out one by one**, with no loop, so the number of calls can be read in the code: one per role, one writer call, at most one repair, and U3's one or two.
- **Everything that can be wrong before the first call is read first**: bundle, guides, banned phrases and prices. Such an error costs nothing.
- **The writer's instructions state what the gate checks**, with some margin: a reference in every 120 words (the check starts from one in 200), a title of 30 to 70 characters, an opening paragraph of 200 to 600.
- **Outcomes are recorded after every article**, always the whole list, so an error later keeps the finished ones.
- **After a refusal that is final for the run** (budget, monthly limit, time) no repair call is tried.

## Test results (unit-scoped only, per the team rule)

| Check | Result |
|---|---|
| Unit, integration and date-rule tests | passed: 18 files, 376 tests (368 in `analyse/`, 3 integration, 5 date rule) |
| The aggregator's existing tests | 272 passed |
| `npx tsc --noEmit -p tsconfig.scripts.json` | clean |
| ESLint on the new and changed files | clean |
| Coverage of `scripts/newsroom/analyse/**` | lines 99.8 %, statements 98.8 %, branches 94.7 %, functions 100 % (target: lines 90 %, branches 85 %) |
| Time of a whole run with the largest article | 0.8 s, with six handoffs of over 11,000 characters and an article of over 34,000 (target: under 5 s) |

The coverage command prints "Failed to parse" for the six `.md` guides, because its pattern covers them too. They are left out of the figures. `analyse.ts` is outside the pattern.

The full test suite was not run; it runs once at the end of the intent. No test calls Claude or the network, so the quality of a real article is not tested.

### Failing first (Red)

| Layer | Failing output before the code |
|---|---|
| 1. Data model | 4 suites: `handoff.js`, `outcome.js`, `parts.js` and `roles.js` cannot be resolved |
| 2. Data access | 3 suites: `data-block.js`, `references.js` and `files.js` cannot be resolved; 3 of 5 date-rule tests, because the report was still there and the aggregator added 8,846 characters (limit 7,500) |
| 3. Business logic | 2 suites: `plan.js` and `gate.js` cannot be resolved |
| 4. API boundary | 6 suites: `specialist.js`, `writer.js`, `article.js`, `job.js`, `summary.js` cannot be resolved; 2 tests in `imports.test.ts`, with 9 modules instead of 14 |
| Hostile replies (added in Step 15) | 4 of 16 tests: the gate took 7 to 27 s on long runs of `<`, backticks, `<a ` and `<!--` |

The integration test came after the code it joins together, as the plan orders.

**Tests changed after they were written.** Three layer 4 tests failed against the new code, and the tests were corrected, not the rule they check:

- `article.test.ts` expected the good title from a reply whose title the test itself had replaced.
- `job.test.ts`, deadline: the clock jumped during the specialists' calls, which ends as `too-few-specialists`, not `writer-failed`. It now jumps during the writer's call, and the article ends as `translation-failed`.
- `summary.test.ts` expected a single added backslash for `\|`. Both characters are now escaped, and the code was changed too.

Not in a Red step first: the check of `GITHUB_RUN_ATTEMPT` (deviation 11), whose tests were written together with the code.

## Deviations from the plan and the design

1. **Role ids, names of checks and gate types are in `outcome.ts`**, so that U5 can read outcomes without the rest.
2. **A handoff's adjustments never name a source that was dropped.** An invented id would otherwise count as given.
3. **A file that starts with front matter is refused.** The aggregator's parser could run such a block as JavaScript.
4. **Document ids are looked for in runs of at most 64 letters and digits**, because the existing reader becomes very slow on long runs.
5. **The writer's document list cuts a title at 300 characters and authors at 8.** Documents that stand twice in an election run are counted once.
6. **Words are counted by U4's own small function**, which stays fast on any text.
7. **Three test helper files** instead of one: articles, bundles and the fake Claude.
8. **When the aggregator throws, `validate-article` is skipped**, since there is no `article.md`. The other checks still run.
9. **More than 1,000 `<` and backticks in all files together is a failure of check `reply`**, and the article is not assembled. The existing checks take up to 27 seconds on tens of thousands of them.
10. **Hostile text is tested on the whole gate too**, not only on the reference check: 16 kinds of text in a reply of 118,000 characters, each under 5 seconds. The reference check alone stays under 2 seconds, as planned.
11. **A `GITHUB_RUN_ATTEMPT` that is not a whole number from 1 is an error**, so that a second attempt cannot pass for a first and spend money again.
12. **More tests than planned**: 376 instead of about 130, mostly table rows.
13. **One older test was changed outside the plan's list.** `tests/render-lib.test.ts`, "classifies a sibling that exists on disk + alias-suppressed…", checks the coverage report with a date in 2099, where articles no longer have one. Only its date changed; what it checks is the same.

## Handed to U5

- Run `npx tsx scripts/newsroom/analyse.ts` with `NEWSROOM_RUN_DIR` set. Exit code 1 means an error: publish nothing. A run where every article was skipped or dropped ends with 0: open no pull request.
- Import only `outcome.ts` and `summary.ts` from `analyse/`. Read the outcomes with `readArticleOutcomes(record)`, and put every text from an outcome through `markdownCell`.
- For each ready outcome, publish exactly its `files` from `folder` to `analysis/daily/<run date>/<documentType>/`. Afterwards that folder holds nothing else. Replace an existing folder whole, or leave the article out and say why.
- Assemble with the existing aggregator, with the same address and date. The body must equal U4's `article.md`; only `generated_at` may differ. Otherwise do not publish the article.
- Make the aggregator publish only files in its order list (FR5.3).
- The job needs the repository checked out with `analysis/daily/` and `analysis/methodologies/`, for the older titles and the banned phrases.

## Open issues

- **The instructions and guides are not tried on Claude.** The good articles in the tests are written by hand. Whether the writer passes the gate at the first try shows in the first measured runs, as do the time per article (NFR2.2) and the assumption of 3 characters per token.
- **The year 2026 stands in the election texts** (`roles/election.md` and `writer.ts`), since the election article is made once (US-0208).
