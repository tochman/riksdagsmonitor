# Rollback: article feed (US-0210)

The maintainer decides on and carries out every rollback. There is nobody else to escalate to.

## When to roll back

- Pages or diagrams do not load after the deploy.
- A header breaks something that worked before.
- The feed shows something that must not be public.

## If the draft fails

Nothing was published, so nothing has to be undone. The log names the fault.

## If production fails

1. Open the run summary in GitHub and note the **restore target**.
2. In Netlify, open Deploys, choose that deploy and select **Publish deploy**. Nothing is rebuilt.
3. Open the start page and one article to check them.
4. Revert the pull request, or the next deploy brings the fault back.

Restoring a deploy from before this work also removes the feed and the new headers. Readers of the feed then get a 404 until the next deploy. Nobody is notified of a restore.

If the run failed before it recorded a restore target, choose the latest earlier deploy marked as published. If there is none, correct the fault and deploy again.

## Undo only a part

| Part | How |
|---|---|
| Notifications | Remove the subscriber from `FEED_SUBSCRIBERS`. It applies from the next deploy |
| One article's text and evidence in the feed | Record it as withdrawn in `data/article-changes.json`, merge and deploy |
| A header | Change it in `netlify.toml` and `scripts/probe-headers.ts`, merge and deploy |

Something that others have already fetched from the feed cannot be called back.
