# Monitoring Design: Netlify hosting (US-0906)

Implements `../nfr-design/observability-design.md` on GitHub Actions and Netlify. The maintainer chose no availability target and no monitoring beyond the deploy probes and GitHub's failure email (NFR requirements Q3), so this design adds no monitoring service. The probes come from `../nfr-design/reliability-design.md`; the components are those in `../nfr-design/logical-components.md`, and the cost signals follow `../nfr-design/scalability-design.md`. `../nfr-design/security-design.md` and `../nfr-design/performance-design.md` set what the summary may contain (named fields only) and the job timeouts.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Draft probe result and tries | Run summary, step 14 | Pass within 10 tries | Nothing broken is published |
| Production probe result and tries | Run summary, step 17 | Pass within 10 tries | Production serves the Mermaid runtime |
| Published id equals probed id | Run summary, step 16 | Equal | Integrity (NFR4) |
| Restore target | Run summary, step 14a | Present before every publish | One-click rollback after a failed production probe |
| Superseded runs | Run summary, step 10a | — | Shows an old approval was stopped, not published |
| Build duration | Actions run time | Under 90 minutes | Build timeout (NFR6.1) |
| Netlify credits used this month | Netlify, Team → Usage (checked by hand) | Below 1,000; about 750 for deploys | The site stops when credits run out |
| Token expiry date | `RELEASE_PROCESS.md`, the maintainer's calendar | Renew 7 days before | Deploys fail after expiry |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Deploy run failed | Any job fails (build, pre-flight, upload, probe, publish, verify) | P2 | GitHub's failed-run email to the maintainer |
| Token renewal due | 7 days before the recorded expiry | P3 | The maintainer's calendar reminder |

No paging and no other alerting (Q3).

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Availability of `riksdagsmonitor.netlify.app` | None set (NFR requirements Q3; Netlify's own availability accepted) | — |
| Deploy success | None set; each failure is handled as it comes | — |

## Logs & Tracing

- **Run logs**: GitHub Actions keeps run logs for the repository's retention period. The summary carries only named fields, never the CLI's whole JSON.
- **Netlify**: the deploy list and each deploy's log.
- **Supabase**: function logs for `/api/*` errors.
- **Tracing**: none. A static site and one deploy job have nothing to correlate.
- **Dashboards**: none. The GitHub run summary is the per-deploy view, and `RELEASE_PROCESS.md` lists where to look.

## Sources

- `../nfr-design/observability-design.md`, `../nfr-design/reliability-design.md`, `../nfr-design/scalability-design.md`, `../nfr-design/logical-components.md`, `../nfr-design/security-design.md`, `../nfr-design/performance-design.md`.
- `cicd-pipeline.md`: step numbers.
