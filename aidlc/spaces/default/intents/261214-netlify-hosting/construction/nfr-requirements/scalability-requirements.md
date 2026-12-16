# Scalability Requirements: Netlify hosting (US-0906)

Derived from `../../inception/requirements-analysis/requirements.md` (NFR7, assumption A2) and the answers in `nfr-requirements-questions.md` (Q1, Q2). Hosting today is AWS S3 with CloudFront, as `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` records; Netlify's CDN takes that role for the new address.

## Load and capacity

| Item | Figure | Source |
|---|---|---|
| Site size | 237 MB, about 1,870 files in `dist/` | Local build, 2026-12-14 |
| Netlify plan | Personal, $9 a month, 1,000 credits a month | Q1 |
| Cost of a production deploy | 15 credits; draft deploys, previews, failed deploys and rollbacks are free | Netlify pricing pages, to be checked on the account |
| Production deploys the design allows | up to about 50 a month (750 credits), leaving about 250 credits for bandwidth and web requests | Q1 |

The credit figures come from Netlify's public pricing pages and may change. The maintainer checks them on the account during setup (FR5.1).

## Requirements

### NFR7 Concurrency and deploy volume

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR7.1 | Runs from `main` share one concurrency group with `cancel-in-progress: false`. A newer merge replaces an older run that is still waiting for approval (GitHub keeps only the newest pending run in a group), and a run that is already deploying is never cancelled. Production therefore always gets the newest approved commit (Q2). | Workflow `concurrency:`; with three quick merges only the newest waits |
| NFR7.2 | At most one production publish runs at a time. | Same concurrency group covers the deploy job |
| NFR7.3 | Preview runs use one concurrency group per pull request with `cancel-in-progress: true`, so a newer push cancels an older preview run that is waiting or building (FR2.5). Preview groups never share the `main` group. | Workflow `concurrency:` uses the pull request number |
| NFR7.4 | The design fits within about 50 production deploys a month on the Personal plan (Q1). The maintainer's approval is the throttle: merges that are not approved are not deployed, and NFR7.1 folds waiting merges into one deploy. | Netlify's usage page shows production deploys below 50 in a month |
| NFR7.5 | The setup document tells the maintainer where to see credit use in Netlify and that the site stops serving when the credits run out before the month ends, unless more credits are bought. | Setup document section |

## Scaling of visitor traffic

Netlify's CDN serves the static files and scales without configuration. Visitor traffic draws bandwidth and request credits from the same 1,000-credit pool; no traffic target is set for this work, and the maintainer watches usage on Netlify's usage page (NFR7.5).

## Sources

- `../../inception/requirements-analysis/requirements.md`: NFR7, FR2.5, A2.
- `nfr-requirements-questions.md`: Q1, Q2.
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: hosting today.
