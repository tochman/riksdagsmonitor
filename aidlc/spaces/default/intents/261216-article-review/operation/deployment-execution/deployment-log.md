# Deployment Log: article review (US-0209)

The article review reached `main` on 2026-12-16 at 15:25 UTC. From then on, every newsroom run includes the two reviewers. The site was published from a commit that holds the change at 15:46 UTC.

| | |
|---|---|
| Pull request | #27, squash-merged by Claude on the maintainer's word, after every check had passed |
| Commit on `main` | `8a7923b861` |
| Published from | `6a4bd32173`, the next commit on `main`, which holds the change |
| Run that published | 49834193257 |
| Published deploy | `6b22b2385d954cec1e386ca5` |
| Restore target | `6b22a831a2da0670e7696893` |
| Change type | Normal |
| Database migrations | None |
| New secrets | None |

## What happened on the way

- **CodeQL alert before the merge:** a pattern in `scripts/newsroom/review/report.ts` skipped only comments on one line. Fixed with a test in `4d5f331fab`; the second run of the checks passed in full.
- **Runs that published nothing:** run 49832826895 for the merged commit stopped before publishing, because a newer commit was on `main`. It still shows as successful. That is how the workflow is meant to work; the run for the newer commit published both.

## Rollback

Not needed. Revert pull request #27: the next newsroom run then works without reviewers. The site's own pages did not change, so restoring a Netlify deploy is not needed for this work, and would not switch the reviewers off.
