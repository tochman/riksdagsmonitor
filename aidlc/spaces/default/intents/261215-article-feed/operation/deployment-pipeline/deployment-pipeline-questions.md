# Deployment Pipeline: questions (US-0210 article feed)

No questions were asked. Everything this step needs was already decided:

| Subject | Decision | Where |
|---|---|---|
| Strategy | One switch to a deploy that was checked first on a test address | `RELEASE_PROCESS.md`, US-0906 |
| Path to production | Merge to `main`, checks, build, the maintainer's approval | `team.md`, Deployment |
| Approval | The maintainer alone, in the GitHub environment `production` | `project.md`, Mandated |
| Rollback | The maintainer restores an earlier deploy in Netlify, with no rebuild | `team.md`, Deployment |
| Turning features on | Notifications are off until `FEED_SUBSCRIBERS` is set | Requirements Analysis, Q4 |
| Missing headers | Fixed in this work; a missing one stops the publishing | Requirements Analysis, Q5 and FR6.2 |
