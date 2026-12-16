# Code Summary: Independent Review of Each Article (US-0209)

All 14 plan steps are done. Nothing is committed.

## What was built

- **Two reviews of each article.** After the Swedish translation has passed, a cold reader (only the article) and a source reviewer (documents, digests, handoffs and the article) read it at the same time. They change nothing. A review that fails or cannot be read is `missing`, with a reason.
- **Findings in the pull request.** The cold reader's account, then one table sorted A, B, C. When the text is too long, older runs go first, then C findings, then B findings, with the numbers stated.
- **Draft pull requests.** An A finding or a missing review in an article that is in the pull request makes it a draft. If GitHub refuses, the findings and a warning are still written and the job fails with `pull-request-draft`. Repeating the job tries again. Nothing marks a draft as ready.
- **Weekly review.** A workflow started by hand for one ISO week, with one Claude call and a ceiling of $0.50.

## Files

**New code:** `scripts/newsroom/review/` (`outcome.ts`, `guides.ts`, `request.ts`, `report.ts`, `review.ts`, three guides in `guides/`, and `weekly/` with `week.ts`, `articles.ts`, `report.ts`, `job.ts`), `scripts/newsroom/weekly-review.ts`, `.github/workflows/newsroom-weekly-review.yml`.

**New tests:** `tests/newsroom/review/` and `tests/workflows/newsroom-weekly-review.test.ts`.

**Changed code:** `scripts/newsroom/shared/types.ts`; `claude/limits.ts`, `prices.ts`; `analyse/article.ts`, `files.ts`, `handoff.ts`, `job.ts`, `outcome.ts`, `roles.ts`, `specialist.ts`, `summary.ts`; `publish/github.ts`, `push.ts`, `pull-request-text.ts`, `report.ts`.

**Changed documents:** `docs/NEWSROOM_COST.md`, `WORKFLOWS.md`, and the opening comment of `.github/workflows/newsroom.yml`.

## Decisions made during the build

- The weekly review has no run log. Its cost comes from the same call journal as the newsroom's and is stored in `weekly-review.json`.
- Sections that the website adds to every article are sent to the reviewers, who are told not to review them.
- The check of quotations also ignores case and punctuation.

## Cost

Highest possible cost: $2.72 for an article and $2.855 in an election run, against the $2.90 of NFR1. An article now starts only when at most $1.28 of the run's $4.00 is spent ($1.145 in an election run).

## Tests

| Check | Result |
|---|---|
| New and affected newsroom tests | 59 files, 1,042 tests passed |
| Type check of the scripts | Clean |
| Lint of `scripts/newsroom`, `tests/newsroom`, `tests/workflows` | Clean |

Every step with new behaviour had a failing test first. Step 12 had none: its tests guard import rules that the code already followed.

Existing expectations changed because the behaviour did: the list of call kinds, the worst-case costs, the number of calls for each article, the budget at which an article no longer fits, the fields of a pull request, and that a ready article must have its reviews.

**Not run in this stage:** the full suite and the coverage check (Build and Test), and Cypress. A real Claude call and a real draft on GitHub were not tried, because they need the maintainer to start the newsroom.

## Deviations

- **From FR4.6:** "A findings of the newest run are never left out." If one reviewer gives more than 15 A findings for one article, only the first 15 are listed. The pull request says how many more there are and where they are kept, and it is a draft. This was in the plan (D3). The reviewers are asked for at most 15 findings in all, so it should happen only when a reviewer ignores that.

## Open points

- It is not confirmed that the workflow's token may make an open pull request a draft. If it may not, each publish job that needs a draft fails until the rights change.
- A reviewer's answer that is cut off counts as a missing review and gives a draft. Watch this in the first real run.
- `STORAGE_HOSTS` stands in two workflow files. A test fails if they differ.
- `WORKFLOWS.md` already had wrong totals for the number of workflows. They were left alone.
