# Infrastructure Specification: Netlify hosting (US-0906)

Infrastructure for the components in `../nfr-design/logical-components.md`. Each choice traces to the NFR design (`../nfr-design/performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`) and to `infrastructure-design-questions.md`. There is no infrastructure as code: the settings live in files in the repository where possible, and the maintainer sets the rest by hand from `RELEASE_PROCESS.md` (team practice).

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Static files on Netlify's CDN; serverless Supabase Edge Functions (Deno) behind `/api/*` | The site is a static Vite build; the paid tier already runs as Supabase functions |
| Build compute | GitHub-hosted runner `ubuntu-26.04` (the repository's standard), Node 26 | Netlify builds nothing (NFR8.1) |
| Networking, ingress | `https://riksdagsmonitor.netlify.app` (Netlify-managed TLS); `/api/*` proxied by Netlify with status 200 to `https://<project-ref>.supabase.co/functions/v1/:splat` | One address, so HttpOnly cookies reach the functions (FR3.3) |
| Networking, CI egress | harden-runner `block` with named hosts; the deploy job also allows `*.netlify.app` (accepted risk, Q1) | Security design NFR1.2 |
| Storage | Netlify keeps each atomic deploy; the GitHub artifact `site-dist` is kept 3 days (Q3) | Rollback by restore; approval up to 3 days later |
| Environments | One: `production`. Each deploy's draft address is its pre-production check | No staging (requirements out of scope; US-0905) |
| IaC approach | None. `netlify.toml` (publish directory, headers, `/api/*` rule), `supabase/config.toml`, `supabase/migrations/`; account settings by hand per `RELEASE_PROCESS.md` | Team practice: no IaC in the repository |
| Sizing | Netlify Personal plan (1,000 credits a month, about 50 production deploys); Supabase plan as the maintainer chooses (not sized here) | Scalability design NFR7.4 |
| Region | Netlify: global CDN. Supabase: Stockholm `eu-north-1` (Q2) | Members' personal data stays in the EU, close to Swedish visitors |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Netlify site `riksdagsmonitor.netlify.app` | cdn | Personal plan; builds stopped; publish directory `dist`; headers from `netlify.toml`; deploy history kept for rollback | Existing site on the maintainer's account (requirements A1) |
| Netlify redirect rule | load-balancer (reverse proxy) | `from = "/api/*"`, `to = "https://<project-ref>.supabase.co/functions/v1/:splat"`, `status = 200`, `force = true` | Enabled in rollout step 3, after the project exists |
| Netlify DNS | dns | Netlify subdomain only; no custom domain | `riksdagsmonitor.com` is left to Hack23 (project rule) |
| Supabase project | database and functions | Region `eu-north-1`; Postgres from `supabase/migrations/`; the 14 functions in `supabase/functions/`; auth `site_url = https://riksdagsmonitor.netlify.app`, redirect `https://riksdagsmonitor.netlify.app/api/auth-callback`; secret `SITE_ORIGIN = https://riksdagsmonitor.netlify.app` | Deployed only by the maintainer with the Supabase CLI |
| Supabase Storage | storage | The private members' files bucket from the migrations | Unchanged design |
| Stripe | payments | **Live** keys from the start (Q4); webhook `https://riksdagsmonitor.netlify.app/api/stripe-webhook` | The end-to-end check starts a real checkout and cancels before paying |
| GitHub environment `production` | secrets store and approval | Required reviewer: maintainer; "Prevent self-review" off; branches: `main`; secrets `NETLIFY_AUTH_TOKEN` (90-day token), `NETLIFY_SITE_ID` | Security design NFR2.3, NFR3.1 |
| GitHub Actions artifact storage | storage | `site-dist`, about 237 MB, kept 3 days | Free for public repositories |

## Cost

| Item | Cost | Note |
|---|---|---|
| Netlify Personal | $9 a month | 15 credits per production deploy (published pricing). Whether drafts, failed deploys and restores are free is **not verified**: if drafts also cost credits, about 25 merges a month fit instead of 50; checked on the account before the first deploy and recorded in `RELEASE_PROCESS.md` |
| Supabase | The maintainer's chosen plan | Not changed by this work's design |
| GitHub Actions | None | Public repository |
| Stripe | Per transaction | Live keys |

## Assumptions to confirm during setup

- Netlify's credit prices and the deploy history kept on the Personal plan, both recorded in `RELEASE_PROCESS.md` after checking the account.
- That `netlify api restoreSiteDeploy` and `getSite` exist in the pinned CLI version and publish a CLI draft, checked on the first run (steps 15 and 16 in `cicd-pipeline.md`); the fallback is `netlify deploy --prod --no-build` with the same `dist/` (`cicd-pipeline.md`, Publish fallback).

## Sources

- `../nfr-design/logical-components.md`, `../nfr-design/security-design.md`, `../nfr-design/performance-design.md`, `../nfr-design/scalability-design.md`, `../nfr-design/reliability-design.md`, `../nfr-design/observability-design.md`.
- `infrastructure-design-questions.md`: Q1 to Q4.
- `netlify.toml`, `supabase/config.toml`, `supabase/functions/`.
