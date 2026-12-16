# Log Queries: article feed (US-0210)

The only logs are those of the GitHub runs. They are kept as long as the repository's setting says. Which readers fetch the feed is not logged by this project.

| Looking for | Search the deploy run's log for |
|---|---|
| A network address that was blocked | `domain not allowed` |
| Why a step failed | `❌` or `Error:` |
| The version to restore | `Restore target` |
| What was published | `Published` |

With the GitHub CLI: `gh run list --workflow deploy-netlify.yml` gives the run's number, and `gh run view <number> --log` prints the log.

**"Project not found" at the upload** does not have to mean a wrong token or site ID. Search for `domain not allowed` first; that was the cause on 2026-12-15.
