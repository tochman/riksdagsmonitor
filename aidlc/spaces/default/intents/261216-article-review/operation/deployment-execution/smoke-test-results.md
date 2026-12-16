# Smoke Test Results: article review (US-0209)

Checked on 2026-12-16 after the deploy.

| Check | Where | Result |
|---|---|---|
| Diagrams (Mermaid) load on the draft and in production | Deploy run 49834193257 | Pass |
| The published deploy is the checked one | Deploy run 49834193257 | Pass |
| Security headers and the feed's header | `node scripts/probe-headers.ts`, run by hand at 15:47 UTC | Pass |
| Start page, Swedish start page, `/feed/v1/index.json` and `/sw.js` answer 200 | By hand at 15:47 UTC | Pass |
| "Newsroom weekly review" is active in GitHub Actions | GitHub | Pass |
| The environment `newsroom` has `ANTHROPIC_API_KEY` | GitHub, name only | Pass |

## Not tested

- **A newsroom run with the reviewers.** No real call to Claude has been made with them. It costs money and opens a pull request, so it is the maintainer's to start.
- **A draft made by the workflow.** Whether its token may do so is known after the first run with an A finding or a missing review. If GitHub refuses, the job fails with `pull-request-draft` and the pull request holds a warning.
- **The weekly review.** It needs a week with published articles.
