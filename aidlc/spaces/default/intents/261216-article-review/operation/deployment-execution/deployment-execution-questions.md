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

## Q2. [Maintainer] How should pull request #27 be merged?

The first run of the checks found one fault, a CodeQL alert in `scripts/newsroom/review/report.ts`. It is fixed in `4d5f331fab`, and CodeQL now passes. Merging to `main` publishes the site by itself.

A. Claude merges it: the maintainer has reviewed the code. Claude squash-merges once every check has passed, then follows the deploy and checks the site
B. The maintainer merges it: Claude then follows the deploy and checks the site
X. Other (please specify)

[Answer]: A. Claude merges it
