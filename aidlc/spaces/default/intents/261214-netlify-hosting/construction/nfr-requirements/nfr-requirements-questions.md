# NFR Requirements: questions (US-0906 Netlify hosting)

These questions cover the non-functional areas that `../../inception/requirements-analysis/requirements.md` leaves without a measurable target. The areas it already settles (supply chain NFR1, least privilege NFR2, approval NFR3, integrity NFR4, smoke check NFR5, run time NFR6, cost of Netlify builds NFR8, testing NFR9, governance NFR10) are not asked again.

## Q1. Netlify plan and the number of production deploys

Netlify's credit-based plans charge 15 credits for each production deploy. Draft and preview deploys, failed deploys and rollbacks are free. The Free plan has 300 credits a month, which also pay for bandwidth and web requests, so it allows at most 20 production deploys a month, and fewer once visitors use bandwidth. When the credits run out, the site stops until the next month or an upgrade. Personal is $9 a month for 1,000 credits, and Pro is $20 per member a month for 5,000 credits. These figures come from Netlify's pricing pages and are to be checked on the account. Which plan is the site on, and how many production deploys a month should the design allow?

A. Free plan; at most 15 production deploys a month, leaving room for bandwidth; the maintainer approves fewer merges or batches them
B. Personal plan ($9 a month); up to about 50 production deploys a month
C. Pro plan ($20 a month); deploys are no constraint
X. Other (please specify)

[Answer]: B. Personal plan ($9 a month); up to about 50 production deploys a month

## Q2. Several merges waiting for approval

Each merge to `main` starts a run that waits for the maintainer's approval. When three merges land before the maintainer approves, what should happen to the older waiting runs?

A. Only the newest waits: a newer merge cancels older runs that are still waiting, and a run that is already deploying is never cancelled (production always gets the newest approved commit)
B. Every merge waits on its own; the maintainer approves or rejects each one in order
X. Other (please specify)

[Answer]: A. Only the newest waits

## Q3. Availability and monitoring of the production site

There is no availability target for the site today, and nothing watches riksdagsmonitor.netlify.app between deploys. GitHub emails the maintainer when a deploy run fails.

A. No availability target; Netlify's own availability is accepted. The deploy probes and GitHub's failure email are the only monitoring
B. As A, plus a scheduled workflow that probes the production address once a day (start page and Mermaid runtime) and fails, so GitHub emails the maintainer
C. A target of 99.5% a month, measured by an external uptime monitor that alerts the maintainer
X. Other (please specify)

[Answer]: A. No availability target; deploy probes and GitHub's failure email only

## Q4. Lifetime of the Netlify access token

A Netlify personal access token has the maintainer's full account access; it cannot be limited to one site. It lives only in the GitHub `production` environment.

A. The token expires after 90 days, and the maintainer renews it (the setup document says how)
B. The token expires after one year
C. The token never expires; the maintainer revokes it by hand if it leaks
X. Other (please specify)

[Answer]: A. The token expires after 90 days

## Q5. Page speed on Netlify

`lighthouse-ci.yml` measures `https://riksdagsmonitor.com` by default and takes another address as input.

A. The Netlify site must meet the same Lighthouse scores as the AWS site; the maintainer runs `lighthouse-ci.yml` once against `https://riksdagsmonitor.netlify.app` after the first production deploy and the result is recorded in build and test
B. No page-speed requirement for this work
X. Other (please specify)

[Answer]: B. No page-speed requirement for this work

## Consolidated Summary Confirmation

- Q1: the site moves to Netlify's Personal plan ($9 a month, 1,000 credits); the design allows up to about 50 production deploys a month.
- Q2: only the newest waiting merge run waits; a newer merge cancels older runs that are still waiting, and a run already deploying is never cancelled.
- Q3: no availability target; Netlify's own availability is accepted, and the deploy probes plus GitHub's failure email are the only monitoring.
- Q4: the Netlify access token expires after 90 days and the maintainer renews it, as the setup document describes.
- Q5: no page-speed requirement for this work.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
