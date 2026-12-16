# Infrastructure Design: questions (US-0906 Netlify hosting)

These questions close what the NFR design in `../nfr-design/` leaves to infrastructure: the open finding on the deploy job's network access (R-01 on `security-design.md`), where the Supabase project runs, how long a build waits for approval, and which Stripe keys the new project starts with (requirements OQ1).

## Q1. The deploy job's network access

The deploy job holds the whole-account Netlify token. It can reach any `*.netlify.app` address, because the draft address has a new name for each deploy and the probes need to reach it. A compromised package inside the pinned Netlify CLI could therefore send the token to an attacker's Netlify site. Moving the probes into a job without the token would close that hole. But publishing must come after the draft probe and needs the token. A second job in the `production` environment asks for approval again, so each merge would then need two approvals.

A. Keep one approval: the probes stay in the deploy job with `*.netlify.app` allowed. This is recorded as an accepted risk in `THREAT_MODEL.md`, limited by the lockfile pins, reviewed Dependabot updates and the 90-day token
B. Two approvals per merge: upload the draft in one approved job, probe it in a job with no token, and publish in a second approved job. The token-holding jobs reach only GitHub, npm and `api.netlify.com`
X. Other (please specify)

[Answer]: A. Keep one approval; probes stay in the deploy job with `*.netlify.app` allowed, recorded as an accepted risk in `THREAT_MODEL.md`

## Q2. Supabase region

The new Supabase project holds members' personal data (accounts, saved searches, billing references).

A. Stockholm (`eu-north-1`), closest to Swedish visitors and inside the EU
B. Frankfurt (`eu-central-1`), inside the EU
X. Other (please specify)

[Answer]: A. Stockholm (`eu-north-1`)

## Q3. How long a build waits for approval

The build job uploads `dist/` as an artifact for the deploy job. If the maintainer approves after the artifact has expired, the run fails and has to be re-run, which means a new build of more than 15 minutes.

A. 3 days
B. 1 day (as the NFR requirements state)
C. 7 days
X. Other (please specify)

[Answer]: A. 3 days

## Q4. Stripe keys for the new Supabase project (requirements OQ1)

A. Test keys first: the end-to-end check (FR6) uses Stripe's test cards, and the maintainer switches to live keys in a later step
B. Live keys from the start: the end-to-end check starts a real checkout and cancels it before paying
X. Other (please specify)

[Answer]: B. Live keys from the start; the end-to-end check starts a real checkout and cancels it before paying

## Consolidated Summary Confirmation

- Q1: one approval per merge. The probes stay in the token-holding deploy job, which may reach `*.netlify.app`; this is recorded as an accepted risk in `THREAT_MODEL.md`, limited by the lockfile-pinned CLI, reviewed Dependabot updates and the 90-day token.
- Q2: the Supabase project runs in Stockholm (`eu-north-1`).
- Q3: the built site waits 3 days for approval (artifact retention 3 days, replacing the 1 day in NFR6.4); a later approval needs a re-run.
- Q4: the Supabase project starts with Stripe live keys; the end-to-end check starts a real checkout and cancels it before paying.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
