# Reliability Requirements: Netlify hosting (US-0906)

Derived from `../../inception/requirements-analysis/requirements.md` (NFR5, NFR9, FR1.4 to FR1.6, FR5.3) and the answers in `nfr-requirements-questions.md` (Q3). The test tooling named here is as listed in `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` (Vitest, ESLint, TypeScript, HTMLHint).

## Availability

No availability target is set for `riksdagsmonitor.netlify.app` (Q3). Netlify's own availability is accepted, and `riksdagsmonitor.com` on AWS stays production for the public until a later story moves the domain. A reader who needs an SLO for this address records it in that later story.

## Requirements

### NFR5 Smoke check

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR5.1 | The Mermaid probe requests `/js/lib/mermaid/mermaid.esm.min.mjs` and at least one chunk file it imports, on the draft address before publishing and on `https://riksdagsmonitor.netlify.app` after publishing. | Run log lists both addresses and the files probed |
| NFR5.2 | Each probe tries at least 10 times, 15 seconds apart (at least 2.5 minutes in all), before it fails. | Probe loop settings |
| NFR5.3 | Any HTTP status other than 200, or a `Content-Type` that is not JavaScript, for any probed file counts as a failure for that try. | Probe checks status and type, as `deploy-s3.yml` does |
| NFR5.4 | A failed draft probe fails the job before publishing, so production keeps serving the previous deploy. A failed production probe fails the job after publishing, so the maintainer is told and can restore the previous deploy. | Job outcome in both cases |

### Rollback and recovery

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR5.5 | Rollback is publishing an earlier deploy from Netlify's deploy list, with no rebuild. Netlify keeps earlier deploys for the plan's retention period; the setup document states that period for the Personal plan. | Setup document; a test restore during build and test |
| NFR5.6 | A Netlify restore does not touch Supabase. Supabase migrations and functions are kept backward-compatible with the previous site deploy, so restoring the site never needs a Supabase rollback. | Setup document states the rule |
| NFR5.7 | When Netlify or the token fails (expired token, credits used up, Netlify outage), the deploy job fails with the CLI's error in the log and production keeps the last published deploy. Nothing retries the upload on its own; the maintainer re-runs the job. | Run log on a forced failure (expired token) |
| NFR5.8 | `riksdagsmonitor.com` on AWS and its GitHub Pages mirror are unaffected by any Netlify failure. | No step of the new workflow touches AWS or Pages |

### NFR9 Testing

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR9.1 | For this piece of work only, no new tests are written for the workflow or `netlify.toml` (practices Q7, Q8). | No new test files for them |
| NFR9.2 | The existing unit tests, lint, type checks and HTMLHint stay green; the full suite runs once, at the end of the work. | `npm run test:coverage`, `npm run lint`, type checks, HTMLHint at build and test |
| NFR9.3 | The live checks are the probes (NFR5.1 to NFR5.4) and the end-to-end check on production (FR6), recorded in build and test with what was checked and by whom. | Build-and-test record |

## Sources

- `../../inception/requirements-analysis/requirements.md`: NFR5, NFR9, FR1.4 to FR1.6, FR5.3, FR6.
- `nfr-requirements-questions.md`: Q3.
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: test tooling.
- `.github/workflows/deploy-s3.yml`: today's Mermaid probe.
