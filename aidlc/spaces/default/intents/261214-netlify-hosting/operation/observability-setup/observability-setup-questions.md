# Observability Setup: questions (US-0906 Netlify hosting)

Already settled:

- **Availability target:** none (NFR requirements Q3). `monitoring-design.md` adds no monitoring service: only the checks in each deploy, and GitHub's email when a run fails.
- **Between deploys:** on 2026-12-16 the maintainer chose no new check for the site and the feed (US-0210, Observability Setup Q1). `/api/*` was not live when that was decided.
- **Who is told:** the maintainer. There is nobody else to escalate to.
- **Tracing:** none (`monitoring-design.md`).

Found on 2026-12-16:

- **Two nightly jobs have failed every night on record (14, 15 and 16 December).** "Nightly alerts" and the members' content job need Supabase and email secrets that GitHub does not have. Each failure can send an email, so a real failure is easy to miss.
- **Lighthouse CI is switched off in GitHub.** The article feed's record says it runs every Monday, which is wrong.
- **The last weekly security scan (14 December) did not finish.** Its runner was shut down after about an hour. The next run is on Monday 21 December, with the new settings.
- **The sign-in functions already count their own results** (sign-in links, sign-ins, errors) and can report the last hour at `/api/ops-health`. Nothing reads that report.

## Q1. [Maintainer] Sign-in now runs through `/api/*`. Should something check it between deploys?

You chose no regular check for the site and the feed. Sign-in can break without a deploy, for example if the Supabase project is paused or a secret changes.

A. No regular check, the same choice as for the site and the feed. I write down what to look at and the log searches to use
B. An hourly check in GitHub Actions: the start page and `/api/session` must answer, and the sign-in error rate must be below 5%. Target: 99% of the checks pass over 30 days. Built with tests in a pull request of its own
X. Other (please specify)

[Answer]: A. No regular check

## Q2. [Maintainer] What should happen to the two nightly jobs that fail every night?

A. Switch both off in GitHub until their secrets are set. Nothing is lost: there are no members and no saved searches yet. Claude does it now, and it can be undone with one click
B. Leave them on and accept the nightly failures
X. Other (please specify)

[Answer]: A. Switch both off until their secrets are set

## Q3. [Maintainer] Should the weekly Lighthouse check of speed and accessibility run again?

A. Leave it off. I correct the article feed's record
B. Switch it on again in GitHub, and I follow the first run
X. Other (please specify)

[Answer]: A. Leave it off, and correct the article feed's record

## Consolidated Summary Confirmation

- Q1: no regular check of `/api/*`, the same choice as for the site and the feed. There is no availability target. If sign-in breaks between deploys, nobody is told until a reader reports it. I write down what to look at and the log searches to use.
- Q2: "Nightly alerts" and the nightly members' content job are switched off in GitHub until their Supabase and email secrets are set. They must be switched on again before the first paying member.
- Q3: the weekly Lighthouse check stays off. I correct the article feed's record, which says that it runs every Monday.
- What remains to warn you: GitHub's email when a deploy, the weekly security scan or another workflow fails.
- The sign-in functions keep counting their own results. You can ask me to read them, or use the searches I write down.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
