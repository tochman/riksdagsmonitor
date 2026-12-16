# Logical Components: Netlify hosting (US-0906)

The component view that Infrastructure Design builds on. It applies the NFR designs in this folder to the requirements in `../nfr-requirements/` (performance, security, scalability, reliability and observability requirements, and `tech-stack-decisions.md`).

## Inventory

| ID | Component | Kind | Owner | Holds secrets | NFR patterns applied |
|---|---|---|---|---|---|
| LC1 | `build` job in the new workflow `.github/workflows/deploy-netlify.yml` | CI job, GitHub-hosted runner | Repository | None | Pinned actions, harden-runner `block`, 90-minute timeout, copied build steps |
| LC2 | `deploy` job in the same workflow | CI job, environment `production` | Repository | Netlify token and site id | Approval gate, `main` only, lockfile CLI, pre-flight, draft, probe, publish by id, verify, summary |
| LC3 | `tools/netlify-cli/` (`package.json`, `package-lock.json`) | Pinned tool package | Repository | None | Integrity-pinned supply chain, Dependabot updates |
| LC4 | GitHub environment `production` | Repository setting | Maintainer | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | Required reviewer, branch policy `main` |
| LC5 | Netlify site `riksdagsmonitor.netlify.app` | CDN host | Maintainer's Netlify account (Personal plan) | None in the repository | `netlify.toml` headers, cache rules, `/api/*` proxy, deploy history for rollback |
| LC6 | Supabase project | Edge functions, auth, database | Maintainer, deployed by hand | Supabase secrets in Supabase | `SITE_ORIGIN`, auth addresses; not touched by CI |
| LC7 | `RELEASE_PROCESS.md` (new) and `RELEASE_PROCESS-aws.md` (renamed) | Documentation | Repository | None | Setup, token renewal, rollback, where to look, credits |
| LC8 | `deploy-s3.yml` and AWS | Retained file, unused | Hack23 | AWS OIDC role | Out of scope (`nfr-design-questions.md` Q5) |

## Interactions

```mermaid
flowchart TB
  LC1["LC1 build"] -->|site-dist artifact| LC2["LC2 deploy"]
  LC4["LC4 environment production"] -->|approval + secrets| LC2
  LC3["LC3 CLI lockfile"] -->|npm ci| LC2
  LC2 -->|draft, publish by id| LC5["LC5 Netlify site"]
  LC5 -->|"/api/* proxy"| LC6["LC6 Supabase"]
  LC7["LC7 release docs"] -.->|guides| LC4
  LC7 -.->|guides| LC6
```

Text fallback:
- LC1 hands the artifact to LC2.
- LC4 releases the approval and secrets to LC2, and LC3 supplies the CLI.
- LC2 uploads to and publishes on LC5, and LC5 forwards `/api/*` to LC6.
- LC7 guides the maintainer's settings in LC4 and LC6.
- LC8 is connected to nothing.

## Failure domains and blast radius

| Failure | Domain | Blast radius |
|---|---|---|
| LC1 build breaks | CI only | No deploy; site unchanged |
| LC3 dependency compromised | Deploy job | Could misuse the token. Limited by integrity pins, reviewed Dependabot updates, harden-runner egress and the 90-day token |
| LC4 token expired or leaked | Maintainer's Netlify account | Expired: deploys fail with a named cause. Leaked: whole account until revoked; the token is revoked and renewed per LC7 |
| LC5 outage or credits used up | Site | Site unavailable; `riksdagsmonitor.com` (Hack23) unaffected |
| LC6 down or misconfigured | Paid tier only | Public pages work; the header falls back to signed out |
| A bad deploy published | Site | Restored from Netlify's deploy list in minutes; Supabase unaffected |

## Isolation

- The token is only in LC2, and LC2 runs only `main`'s reviewed workflow file.
- Supabase changes never pass through CI.
- AWS (LC8) shares nothing with the new path.

## Sources

- `../nfr-requirements/security-requirements.md`, `../nfr-requirements/reliability-requirements.md`, `../nfr-requirements/scalability-requirements.md`, `../nfr-requirements/performance-requirements.md`, `../nfr-requirements/observability-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q1 to Q6.
