# Deployment Execution: questions (US-0210 article feed)

Already settled:

- **Checks before the deploy:** the tests, coverage and site build pass (`../../construction/build-and-test/test-results.md`). The pull request runs the project's checks again.
- **Database migrations:** none.
- **Services that must be available:** GitHub and Netlify. Netlify refused the deploy of 2026-12-15 with "Project not found", so a Netlify setting in the GitHub environment `production` must be corrected first.
- **Time of the deploy:** right after the merge to `main`. Since 2026-12-15 no approval is needed.

## Q1. Open the pull request?

A. Yes: push `feat/us-0210-article-feed` to GitHub and open a pull request to `main`. The maintainer reviews and merges it
B. Not yet: keep the branch on this computer
X. Other (please specify)

[Answer]: A. Yes

## Q2. [Maintainer] How should pull request #16 be merged?

Merging to `main` now publishes the site by itself. The site ID was corrected on 2026-12-15 at 20:37 UTC, but the next deploy attempt at 20:44 UTC still failed with "Project not found". Netlify accepts the token, so it probably belongs to a login that cannot open the project.

A. Claude merges it: the maintainer has reviewed the code and replaced `NETLIFY_AUTH_TOKEN`. Claude merges once all checks pass, then follows the deploy and checks the site
B. The maintainer merges it: Claude then follows the deploy and checks the site
X. Other (please specify)

[Answer]: A. Token replaced, merge it

## Q3. [Maintainer] Is the new Netlify token saved in GitHub?

After the answer to Q2, GitHub still showed `NETLIFY_AUTH_TOKEN` in the environment `production` as last changed on 2026-12-14 at 13:55 UTC, and the new token is in no other environment and not among the repository's secrets. Pull request #16 is not merged until this is settled.

Checked on 2026-12-15: the site belongs to the Netlify team `tochman`, and `NETLIFY_SITE_ID` was set to its ID at 20:56 UTC. The deploy was run again at 20:57 UTC and still got "Project not found" when it looked up the site. The token is valid but cannot open the site, so it must be replaced.

A. Saved now: Claude checks the date, merges and follows the deploy
B. Merge anyway: the deploy is expected to fail, and is run again when the token is replaced
X. Other (please specify)

[Answer]: A. Saved now (GitHub shows 2026-12-15 21:02 UTC). It did not help: the cause was another one, see Q4

## Q4. [Maintainer] May the deploy job reach `api.netlifysdk.com`?

The deploy job blocked this address, which the Netlify CLI asks for the site's extensions. The CLI then said "Project not found". The token and the site ID were not shown to be at fault.

A. Yes: add the address to pull request #16, merge it when the required checks pass, and follow the deploy
B. No: give the CLI the site's name instead, which avoids the address but is untested
X. Other (please specify)

[Answer]: A. Yes, add it and merge
