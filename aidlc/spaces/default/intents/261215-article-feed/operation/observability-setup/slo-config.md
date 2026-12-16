# Service Level Objectives: article feed (US-0210)

No availability target is set. Without a regular check there is nothing to measure it with, and a figure would be a guess.

What each deploy enforces, 100% of the time:

| Requirement | Enforced by |
|---|---|
| The feed exists in the build | The build fails without `feed/v1/index.json` |
| All security headers are sent | Nothing is published if one is missing |
| The diagrams work | Nothing is published if their files do not load |
| Production serves the version that was checked | The run fails otherwise |

Two figures can be read from the existing runs when needed: the share of **Deploy to Netlify** runs that fail, and whether the last run passed. If the hourly check is added later, the proposed target is that 99% of the checks pass over a rolling 30 days.
