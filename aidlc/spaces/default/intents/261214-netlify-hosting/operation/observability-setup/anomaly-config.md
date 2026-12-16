# Anomaly Detection: Netlify hosting (US-0906)

No automatic detection is added (Q1). With no users yet there is no normal level to compare with.

## Limits that already act by themselves

| Unusual event | What happens |
|---|---|
| Many sign-in emails to one address | Supabase sends at most one a minute to each address |
| A deploy that serves something other than what was checked | The run fails, and GitHub emails the maintainer |
| A newer commit arrives while a deploy waits | The older deploy stops without publishing |

## Worth a look by hand

| When | What | Unusual if |
|---|---|---|
| After each deploy that changes `/api/*` | The error search in `log-queries.md` | Anything except the missing Stripe keys |
| Monthly | Netlify → Team → Usage | Over 750 of the 1,000 credits are used. The site stops when they run out |
| Monthly | The sign-in results in `log-queries.md` | Any `error`, or many more `failure` than `success` |

These are suggestions. Nothing reminds you of them.

## Sources

- `observability-setup-questions.md`: Q1.
- `../deployment-execution/deployment-log.md`: the deploy that stopped for a newer commit.
- `../../construction/infrastructure-design/monitoring-design.md`, `infrastructure-specification.md`.
- `../../construction/nfr-design/security-design.md`, `reliability-design.md`, `performance-design.md`.
