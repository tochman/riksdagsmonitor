# Observability Design: Netlify hosting (US-0906)

Designs `../nfr-requirements/observability-requirements.md` (NFR5.9 to NFR5.13). There is no SLO, uptime monitor or dashboard (requirements Q3), and the run summary is the main record of each deploy. The run time is GitHub Actions, as `../nfr-requirements/tech-stack-decisions.md` sets out.

## Run summary (NFR5.9, NFR5.10)

Each step appends to `$GITHUB_STEP_SUMMARY`. Only named fields are written, never the CLI's whole JSON (security design, NFR2.4).

| Section | Content | Written by |
|---|---|---|
| Build | Commit SHA, trigger (`push` or manual start, and who started it), `dist/` size and file count | `build` job, last step |
| Draft | Draft address (`deploy_url`), `deploy_id` | Draft upload step |
| Draft probe | Result, number of tries, files probed | Probe function |
| Publish | Published `deploy_id`, verified published id, match yes/no | Publish and verify steps |
| Production probe | Result, number of tries | Probe function |
| On failure | The failed step and the address it was probing, plus the fixed advice for that step from the reliability design's failure table | `if: failure()` step |

## Alerting (NFR5.12)

A failed run triggers GitHub's standard failed-run email to the maintainer. Nothing else is added.

## Where to look (NFR5.13)

`RELEASE_PROCESS.md` has a "Where to look" list:
- the GitHub run summary
- Netlify's deploy list and deploy log
- Netlify's usage page for credits
- the Supabase function logs for `/api/*` errors

## Not applicable

- **NFR5.11** (the pull request's deployment address): there are no previews in this work (`nfr-design-questions.md` Q1).
- **Tracing and correlation IDs**: a static site and a single deploy job have nothing to correlate.

## Sources

- `../nfr-requirements/observability-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q1.
