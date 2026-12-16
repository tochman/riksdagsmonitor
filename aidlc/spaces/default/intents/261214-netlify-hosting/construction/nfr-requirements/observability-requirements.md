# Observability Requirements: Netlify hosting (US-0906)

Derived from `../../inception/requirements-analysis/requirements.md` (FR1.7, FR2.2, NFR5) and the answers in `nfr-requirements-questions.md` (Q3). The runs are GitHub Actions jobs, as `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` records for all CI/CD.

## Approach

The maintainer chose no availability target and no monitoring beyond the deploy probes and GitHub's failure email (Q3). Observability for this work is therefore the deploy run itself: what it did, what it probed and whether it failed. No SLO, uptime monitor or dashboard is added.

## Requirements

Observability requirements refine NFR5, whose probe results they report.

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR5.9 | Every deploy run writes to its run summary: the commit SHA, the trigger (merge or pull request number), the draft address, the deploy id, each probe's result with the number of tries, and for `main` the published deploy id and the production probe's result. | Run summary of a successful run |
| NFR5.10 | A failed run's summary names the step that failed and the address it was probing. | Run summary of a forced failure |
| NFR5.11 | A preview run sets the pull request's deployment address to its draft address, so the address shows on the pull request (FR2.2). | Pull request's deployments panel |
| NFR5.12 | A failed run is reported by GitHub's standard failed-run email to the maintainer; no other alerting is added (Q3). | GitHub notification settings |
| NFR5.13 | The setup document tells the maintainer where to look: the run summary in GitHub, the deploy list and deploy log in Netlify, the usage page for credits, and the Supabase function logs for `/api/*` errors. | Setup document section |

## Health and error signals

| Component | Health signal | Error signal |
|---|---|---|
| Static site on Netlify | Production Mermaid probe passes after each deploy | Probe failure fails the run (email) |
| Deploy workflow | Run succeeds | Run fails (email) |
| `/api/*` forwarding to Supabase | Sign-in works in the end-to-end check (FR6) | Supabase function logs; no automatic signal (out of scope, practices Q5) |

## Sources

- `../../inception/requirements-analysis/requirements.md`: FR1.7, FR2.2, NFR5, FR6.
- `nfr-requirements-questions.md`: Q3.
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: CI/CD runtime.
