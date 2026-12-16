# Performance Requirements: Netlify hosting (US-0906)

Derived from `../../inception/requirements-analysis/requirements.md` (NFR6, NFR8) and the answers in `nfr-requirements-questions.md` (Q5). The build itself is unchanged; the stack is as listed in `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` (Vite 8.3.6, Node 26, `tsx` scripts for baking statistics and minifying).

## Scope

This work changes where `dist/` is published, not what is built or how pages load. The maintainer chose no page-speed requirement for this work (Q5): no Lighthouse target is set for `riksdagsmonitor.netlify.app`, and `lighthouse-ci.yml` keeps measuring `riksdagsmonitor.com`.

## Requirements

### NFR6 Run time

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR6.1 | The build job's `timeout-minutes` is 90, as in `deploy-s3.yml`. A build that takes longer fails. | Workflow setting |
| NFR6.2 | The time a run waits for the maintainer's approval is outside the build timeout: the build runs before the approval, in a job without the `production` environment, and hands `dist/` to the deploy job as a workflow artifact. | Build job has no `environment:`; deploy job downloads the artifact |
| NFR6.3 | The deploy job (upload, probe, publish, probe) has `timeout-minutes: 30`. The upload of the 237 MB, about 1,870-file `dist/` sends only files Netlify does not already have. | Workflow setting; a run's upload step lists the changed-file count |
| NFR6.4 | The build artifact is kept for 1 day (`retention-days: 1`), enough for a run whose approval comes the same or next day. A run approved later fails at the download and is re-run by the maintainer. | Upload-artifact setting |

### NFR8 Cost

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR8.1 | Netlify spends no build minutes: builds are stopped in the site settings, and the workflow uploads with `netlify deploy --no-build`. | Netlify's deploy log for a run shows no build |
| NFR8.2 | Within GitHub Actions, the build job runs once per run; the deploy job never rebuilds. | Deploy job has no `npm run build` |

## Not required

- Page-speed scores on Netlify (Q5).
- Response times for `/api/*`: forwarding adds one hop to Supabase, which this work does not measure.

## Sources

- `../../inception/requirements-analysis/requirements.md`: NFR6, NFR8, FR1.1.
- `nfr-requirements-questions.md`: Q5.
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: build tooling.
- `.github/workflows/deploy-s3.yml`: 90-minute timeout.
