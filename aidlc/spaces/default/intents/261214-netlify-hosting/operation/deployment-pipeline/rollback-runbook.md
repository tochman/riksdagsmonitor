# Rollback Runbook: Netlify hosting (US-0906)

The maintainer's runbook. The same steps are in `RELEASE_PROCESS.md` § Rollback, the copy people actually use. The pipeline it rolls back is in `cd-config.md`, `../../construction/infrastructure-design/cicd-pipeline.md` and `../../construction/infrastructure-design/infrastructure-specification.md`. The gates that trigger it are in `../../construction/ci-pipeline/quality-gates.md` and `../../construction/ci-pipeline/ci-config.md`.

## Triggers

| Trigger | Signal |
|---|---|
| Production probe failed | Deploy run fails at "Probe production"; GitHub emails the maintainer; the summary shows the restore target |
| Published id mismatch | Deploy run fails at "Verify the published deploy" |
| Bad deploy found later | Seen on the site, or reported by a user |

## Procedure

1. **Find the restore target.** It is the "Restore target" row in the failed run's summary. For a bad deploy found later, use the deploy before it in Netlify → Deploys.
2. **Restore it.** Netlify → Deploys → that deploy → **Publish deploy**. There is no rebuild and no new upload.
3. **Without the Netlify UI**, from the maintainer's machine:
   `netlify api restoreSiteDeploy --data '{"site_id":"<site id>","deploy_id":"<restore target>"}'`
4. **Verify.** Run `scripts/probe-mermaid.sh https://riksdagsmonitor.netlify.app <a local dist/>`, or open an article with a diagram. Confirm that Netlify → Deploys shows the restored deploy as published.
5. **Stop it coming back.** Revert the bad commit on `main` through a pull request. The next approved run deploys the revert (15 credits).

## What a restore does not do

- **It does not touch Supabase.** Functions, migrations and secrets stay as they are, because Supabase changes are kept backward-compatible with the previous site deploy. To undo a Supabase change, the maintainer redeploys the previous function version with the Supabase CLI or applies a new migration. A migration is never rolled back by deleting it.
- **It does not change the token or the environment.**

## Escalation and contacts

| Situation | Who | How |
|---|---|---|
| Any rollback | Maintainer (repository owner, the only person who deploys) | GitHub failed-run email; Netlify dashboard |
| Suspected token leak | Maintainer | Revoke the token in Netlify at once, create a new 90-day token, replace `NETLIFY_AUTH_TOKEN`, check Netlify's deploy and audit logs |
| Netlify outage | Maintainer | Netlify status page; wait, since there is no second host |

## After a rollback

Write down in the pull request or issue: the time, the deploy ids (the bad one and the restore target), the cause and the fix. A post-incident review follows for an outage of the whole site (P1/P2, operation phase rules).

## Sources

- `RELEASE_PROCESS.md` (branch `feat/us-0906-netlify-deploy`).
- `cd-config.md`, `deployment-strategy.md`.
- `../../construction/infrastructure-design/cicd-pipeline.md`, `infrastructure-specification.md`.
- `../../construction/ci-pipeline/ci-config.md`, `quality-gates.md`.
