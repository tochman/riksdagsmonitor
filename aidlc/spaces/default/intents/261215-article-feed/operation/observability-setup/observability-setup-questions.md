# Observability Setup: questions (US-0210 article feed)

Already settled:

- **During a deploy:** the deploy checks the diagrams, the security headers and the published version, and GitHub emails the maintainer when a run fails.
- **Between deploys:** Lighthouse runs every Monday. Nothing checks the feed.
  - Corrected 2026-12-16: Lighthouse is switched off in GitHub, so nothing checks the site between deploys.
- **Who is told:** the maintainer. There is nobody else to escalate to.
- **Logs:** the deploy's log in GitHub. The site is static and has no server of its own, so there is nothing to trace.

## Q1. [Maintainer] How should we notice if the site or the feed stops working between deploys?

A. A check every hour in GitHub Actions: the start page and the feed must answer, and the feed must list its articles. GitHub emails the maintainer when it fails. Target: 99% of the checks pass over 30 days. It is built with tests in a pull request of its own
B. No new check: rely on the checks in each deploy and the weekly Lighthouse run, and write down what to look at when something seems wrong
X. Other (please specify)

[Answer]: B. No new check
