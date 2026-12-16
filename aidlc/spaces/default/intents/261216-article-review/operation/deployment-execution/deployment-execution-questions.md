# Deployment Execution: questions (US-0209 article review)

Already settled:

- **Checks before the deploy:** see `../../construction/build-and-test/test-results.md`. The pull request runs the project's checks again, with the full suite and the full site build.
- **Database migrations:** none.
- **Services that must be available:** GitHub and Netlify. The latest finished deploy of `main` on 2026-12-16 succeeded.
- **Time of the deploy:** right after the merge to `main`, with no further approval. The site itself does not change. The merge makes the reviews part of the next newsroom run, and the weekly review available under Actions.

## Q1. Open the pull request?

A. Yes: commit the work on `feat/article-review`, push it to GitHub and open a pull request to `main`. Nothing is merged until the maintainer says so
B. Not yet: keep the work uncommitted on this computer
X. Other (please specify)

[Answer]: A. Yes
