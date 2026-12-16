# Service Level Objectives: Netlify hosting (US-0906)

**No availability target is set.** The maintainer decided so in the requirements, `../../construction/infrastructure-design/monitoring-design.md` records it, and Q1 keeps it. Without a regular check there is nothing to measure a target with.

## What each deploy enforces

| Requirement | Enforced by |
|---|---|
| Nothing broken is published | The diagrams and the security headers are checked on the draft first |
| Production serves the version that was checked | The published deploy's id is compared with the draft's |
| An earlier version can be restored | The deploy before is recorded before publishing |
| The build ends in time | Stopped after 90 minutes; the deploy job after 30 (`performance-design.md`) |

## What can be measured when needed

| Measure | Source | On 2026-12-16 |
|---|---|---|
| Deploys that reached publishing and succeeded | GitHub → Actions → Deploy to Netlify | The last 3 runs succeeded |
| Share of function requests answered with 500 | `log-queries.md` | 5 of 25 in 24 hours, all from the missing Stripe keys |
| Share of sign-ins that end in an error | `log-queries.md` | None. Two failures, both our own tests |

## If the hourly check is added

The proposed target is that 99% of the checks pass over a rolling 30 days. With one check an hour that allows about 7 failed checks in 30 days. The warning would come at the first failed check, well before the target is missed.

## Sources

- `observability-setup-questions.md`: Q1.
- `../../construction/infrastructure-design/monitoring-design.md`, `infrastructure-specification.md`.
- `../../construction/nfr-design/reliability-design.md`, `performance-design.md`, `security-design.md`.
