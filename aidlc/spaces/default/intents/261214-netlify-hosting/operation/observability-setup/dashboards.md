# Dashboards: Netlify hosting (US-0906)

No dashboard is built. `../../construction/infrastructure-design/monitoring-design.md` adds none, and the maintainer chose no regular check on 2026-12-16 (Q1). These existing pages show how things stand:

| Question | Where to look |
|---|---|
| Did the last deploy succeed? | GitHub → Actions → **Deploy to Netlify** |
| Which version is live, and which can be restored? | Netlify → `riksdagsmonitor` → Deploys |
| How many Netlify credits are left this month? | Netlify → Team → Usage. The plan has 1,000, and a deploy costs 15 |
| Is sign-in answering? | https://riksdagsmonitor.netlify.app/api/session should show `{"signedIn":false}` when you are signed out |
| Are the functions failing? | Supabase → `riksdagsmonitor` → Edge Functions, and the searches in `log-queries.md` |
| How did recent sign-ins go? | The sign-in search in `log-queries.md` |
| What did the weekly security scan find? | The GitHub issue "ZAP DAST scan findings" |

Speed and accessibility are not measured now, because **Lighthouse CI** is switched off in GitHub (Q3). `performance-design.md` sets no page-speed target.

## When sign-in seems broken

1. Open `/api/session`. If it does not answer, check that the Supabase project is running, then the latest deploy.
2. Run the error search in `log-queries.md`. `Missing required secret` names the setting that is missing.
3. If nothing arrives by email: Supabase's built-in email sends only to members of the Supabase organization, a few an hour.
4. If the fault came with the latest deploy, follow `../deployment-pipeline/rollback-runbook.md`. A restore does not change Supabase.

## Sources

- `observability-setup-questions.md`: Q1, Q3.
- `../deployment-execution/deployment-log.md`: what is live.
- `../../construction/infrastructure-design/monitoring-design.md`, `infrastructure-specification.md`.
- `../../construction/nfr-design/performance-design.md`, `reliability-design.md`, `security-design.md`.
