# Deployment Strategy: Netlify hosting (US-0906)

## Strategy

**Atomic switch with a pre-publish check.** Netlify serves either the previous deploy or the new one, never a mix. Each deploy is first uploaded as a draft with its own address and probed there. Only that same deploy is then published, so nothing is uploaded again (`../../construction/infrastructure-design/cicd-pipeline.md`, Deployment strategy).

| Option | Why not |
|---|---|
| Canary or traffic split | A static site with one maintainer and no metrics pipeline gains nothing that the draft probe does not already give |
| Blue-green with a second site | The draft address already gives a full pre-production copy without a second site or domain |
| Rolling | Not applicable to a CDN atomic deploy |

## Environment promotion matrix

| From | To | Gate | Who |
|---|---|---|---|
| Pull request | `main` | Review, DCO, Quality Checks, unit tests (when they run), CodeQL, dependency review, Knip | Maintainer merges |
| `main` commit | Build artifact `site-dist` | Quality Checks success; unit tests success or not run; HTML guard; build verification; Mermaid check | Automatic |
| Build artifact | Draft deploy | Approval of environment `production`; newest-wins guard; token check | Maintainer approves |
| Draft deploy | Production | Draft probe passes | Automatic, inside the approved job |
| Production | Kept | Published id verified; production probe passes; else the maintainer restores | Automatic check, manual restore |

There is no staging environment (out of scope, US-0905).

## Approval workflow

One approval per merge, in the GitHub environment `production`:
- the maintainer is the required reviewer;
- "Prevent self-review" is off;
- only `main` may deploy.

Queued deploys:
- At most one deploy waits behind the one holding the concurrency group, and a newer one replaces it.
- An old run that is approved late ends as "Superseded" without publishing.

## Feature flags

None. This is a static site, and the signed-in features are switched on by the `/api/*` rollout (step 3), not by flags.

## Rollout order

| Step | What | Who |
|---|---|---|
| 1 | Merge this branch's pull request, then the first approved deploy (`/api/*` still commented out) | Maintainer |
| 2 | Create the Supabase project in `eu-north-1`; migrations, functions, secrets (Stripe live keys); auth and Stripe webhook addresses | Maintainer, Supabase CLI |
| 3 | Pull request enabling `/api/*` and moving `supabase/config.toml` to the Netlify address, with `/api/` excluded from the ZAP active scan first; approved deploy | Maintainer approves |
| 4 | FR6 end-to-end check (sign up, sign in, members area, Stripe checkout cancelled before paying, sign out) | Maintainer |

## Security implications

Recorded in `THREAT_MODEL.md` and `SECURITY_ARCHITECTURE.md`, Netlify sections:
- a new whole-account token, kept only in the `production` environment with a 90-day expiry;
- `*.netlify.app` egress while the token is present, an accepted risk;
- the build job's read-only `actions: read`;
- a new pinned dependency tree under `tools/netlify-cli/`.

No existing control is removed. `deploy-s3.yml` and its OIDC role stay untouched and unused.

## Sources

- `deployment-pipeline-questions.md`.
- `../../construction/infrastructure-design/cicd-pipeline.md`, `infrastructure-specification.md`.
- `../../construction/ci-pipeline/ci-config.md`, `quality-gates.md`.
