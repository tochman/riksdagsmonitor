# Scalability Design: Netlify hosting (US-0906)

Designs `../nfr-requirements/scalability-requirements.md` (NFR7) for a Netlify Personal plan with about 50 production deploys a month, as `../nfr-requirements/tech-stack-decisions.md` sets out. There are no pull request previews in this work (`nfr-design-questions.md` Q1).

## Concurrency

```yaml
concurrency:
  group: netlify-production
  cancel-in-progress: false
```

- **NFR7.1 and NFR7.2**: one group covers every run, from merges and manual starts alike. GitHub keeps at most one running and one pending run in a group:
  - A newer run replaces the pending one, so an older merge still waiting for approval is cancelled.
  - A run that has started deploying is never cancelled.
  - At most one publish happens at a time.
- **NFR7.3**: does not apply, because there are no preview runs (Q1).

## Deploy volume

- **NFR7.4**: the maintainer's approval is the throttle. The concurrency group folds a burst of merges into one deploy of the newest commit. A merge that changes nothing on the site (for example only `aidlc/` records) can be left unapproved: a later merge supersedes it, and an unapproved run fails after 30 days at the latest, as GitHub's environment wait limits it.
- **NFR7.5**: the new `RELEASE_PROCESS.md` says where the credit use is shown (Netlify, Team → Usage). It also says that 15 credits go to each production deploy, that a rollback costs none, and that the site stops serving when the credits run out, until more are bought or the month turns.

## Traffic

Netlify's CDN serves `dist/` with no configuration. Visitor traffic draws on the same credit pool. No autoscaling, sharding or capacity rules apply to a static site on a CDN.

## Sources

- `../nfr-requirements/scalability-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q1, Q3.
