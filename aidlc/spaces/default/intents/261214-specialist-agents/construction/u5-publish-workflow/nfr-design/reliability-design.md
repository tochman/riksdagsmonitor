# Reliability Design: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/reliability-requirements.md` (reliability-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

## Order of writes (NFR3.2, NFR3.3)

Push changes GitHub in two places only, in this order: the branch, with one push, and then the pull request. A push is one change of the branch or none.

| Fails at | State on GitHub | The repeated job |
|---|---|---|
| Any step before the push | As before | Does everything again |
| The push, because the branch moved | The other person's state | Reads the new state and keeps their changes to other types |
| Opening the pull request | Branch with the new articles, no pull request | Finds no open pull request, replaces the branch, opens one |
| Changing the pull request's text | New articles, old text | Finds it, pushes the same articles, writes the text |

After the push, push asks GitHub again for the open pull request before it opens one. So a request that was opened although the answer was lost is found by the repeated job, and not opened twice.

## Retries (NFR3.4)

`withRetry(read)` wraps `gh api` GET calls, `git ls-remote` and `git fetch`: at most three tries, 2 and 8 seconds between them. For `gh api` a network error or a 5xx answer is tried again and nothing else; for the two `git` commands any failure is, since `git` does not tell them apart. Writes are not wrapped.

## Leaving an article out (BR1.6)

To put an article back, prepare first removes its folder and two pages from the working tree, and then takes back with `git checkout HEAD -- <path>` each of the three that `git ls-tree HEAD` knows. A new article, which is the usual case, so leaves nothing behind. Nothing is staged in prepare. The paths are checked first as in security-design §4. Tests: a new article, a replaced one, and one with only a page in `HEAD`. An error with a system error code, such as a full disk, is no fault of the article and ends the job.

## Run log and exit (NFR3.1, NFR3.5)

- Both steps open the run log for the job `publish` with U1's `withRunLog`, so it is closed on every way out. The log then has two entries for that job.
- Prepare writes the field `publish` with `nothing-to-publish` or `failed`, and leaves it out when push goes on. Push writes `opened`, `updated` or `failed`.
- Exit code 0 for opened, updated and nothing to publish; 1 for everything else. An article left out beside a prepared one does not change the code.
- The artifact is uploaded with `if: always()`, `overwrite: true`, `retention-days: 90`.

## The same page as the deploy (NFR3.6)

Prepare calls one function, `renderArticlePages({ root, date, subfolder, languages })`, taken out of `scripts/render-articles.ts` into `scripts/render-lib/`. The command uses the same one, so both find `article.sv.md`, the briefs and the list of files in the same way. It returns the texts of the pages and writes nothing. The test of NFR7.2 compares prepare's pages with what the command writes for the same folder. The later steps of the prebuild that touch all of `news/*.html` (page frame, language links) are not part of that test; they do the same to every page and do not touch the article's text.

A page the site build cannot make stops the build: `render-articles.ts --all` already ends with an error and the article's folder; the message then holds the file name and the first position that differs.

## Recovery

Repeat the publish job for a failure in publish; start a new run for one in collect or analyse. Articles already merged are taken back with a revert.
