# Alarms: article feed (US-0210)

No new alarm is added (Q1). What already exists:

| Signal | When | Who is told |
|---|---|---|
| The deploy run fails | The build, the diagrams, the security headers or the publishing fails | The maintainer, by GitHub's email |
| A warning in the deploy run | An article changed without a recorded reason, or a notification failed | Nobody; it is seen only in the run |

The maintainer is the only one to tell. There is nobody to escalate to.

## Accepted gap

If the site or the feed stops working between two deploys, nobody is told. It is noticed by a reader, by Torgny, or at the next deploy. The maintainer accepted this on 2026-12-16.

An hourly check in GitHub Actions was offered and can be added later. The time to do so is when another publication depends on the feed.
