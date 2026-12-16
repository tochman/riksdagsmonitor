# Dashboards: article feed (US-0210)

No dashboard is built. The maintainer chose on 2026-12-16 to add no new monitoring (Q1). These existing pages show how things stand:

| Question | Where to look |
|---|---|
| Did the last deploy succeed? | GitHub → Actions → **Deploy to Netlify** |
| Which version is live, and which can be restored? | Netlify → `riksdagsmonitor` → Deploys |
| Is the feed up, and what does it hold? | https://riksdagsmonitor.netlify.app/feed/v1/index.json |
| Is the site fast and accessible? | Not measured now. **Lighthouse CI** is switched off in GitHub (corrected 2026-12-16; this said that it runs every Monday) |

## When something seems wrong

1. Open the feed's index. It should list at least 520 articles, the number on 2026-12-15. Withdrawn articles stay in the list, so the number should not fall.
2. Run `node scripts/probe-headers.ts https://riksdagsmonitor.netlify.app` from an up-to-date copy of `main`. It names any header that is missing or wrong.
3. Open the latest deploy run and read its summary.
4. If the fault came with the latest deploy, follow `../deployment-pipeline/rollback-runbook.md`.
