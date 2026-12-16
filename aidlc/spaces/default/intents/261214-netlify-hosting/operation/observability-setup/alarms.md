# Alarms: Netlify hosting (US-0906)

No new alarm is added (Q1). Everything goes to the maintainer; there is nobody to escalate to. This follows the alerts in `../../construction/infrastructure-design/monitoring-design.md`.

| Signal | When | Priority | How it reaches the maintainer |
|---|---|---|---|
| A deploy fails | Build, token check, upload, draft checks, publishing or production check | P2, look the same day | GitHub's email |
| The weekly security scan fails or finds something | Mondays at 05:00 UTC | P3 | GitHub's email, or a GitHub issue |
| The Netlify token expires soon | 7 days before | P3 | The maintainer's own calendar |

**The token's expiry date is not written down.** The token was replaced on 2026-12-15, and the table under "Token renewal" in `RELEASE_PROCESS.md` is still empty. If the new token also lasts 90 days, it expires around 2027-03-15. After that every deploy stops at the token check, while the live site keeps working.

## Switched off on 2026-12-16 (Q2)

Both jobs had failed on 14, 15 and 16 December, since GitHub has no Supabase or email secrets for them. Their failures could have hidden a real one.

| Job | Workflow | Needed before it is switched on again |
|---|---|---|
| Nightly saved-search alerts | `nightly-alerts.yml` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_ORIGIN`. Also a code change: the job may reach `riksdagsmonitor.com` but not `riksdagsmonitor.netlify.app` |
| Nightly members' content | `nightly-members-content.yml` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |

To switch one on: GitHub → Actions → the job → **Enable workflow**. Do it before the first paying member, since both deliver what members pay for.

## Accepted gap

If the site or sign-in stops working between two deploys, nobody is told. A reader reports it, or the maintainer notices. The maintainer accepted this on 2026-12-16.

An hourly check was offered and can be added later. The functions are ready for it: `/api/ops-health` reports the error rate of the last hour, for sign-in and, later, payments and emails, and marks it as an alert above 5%. The time to add it is when readers depend on signing in.

## Sources

- `observability-setup-questions.md`: Q1, Q2.
- `../../construction/infrastructure-design/monitoring-design.md`, `infrastructure-specification.md`.
- `../../construction/nfr-design/security-design.md` (token expiry), `reliability-design.md` (what each failed step means), `performance-design.md` (job time limits).
