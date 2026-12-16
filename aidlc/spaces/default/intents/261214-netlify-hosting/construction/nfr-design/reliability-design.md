# Reliability Design: Netlify hosting (US-0906)

Designs `../nfr-requirements/reliability-requirements.md` (NFR5.1 to NFR5.8, NFR9) and the rollout order behind the open requirements finding on landing the `/api/*` rule. The tools are those in `../nfr-requirements/tech-stack-decisions.md`.

## Deploy sequence and failure handling

```mermaid
sequenceDiagram
  participant B as build job
  participant M as Maintainer
  participant D as deploy job
  participant N as Netlify API
  participant S as Site
  B->>D: artifact site-dist
  M->>D: approve production
  D->>N: getCurrentUser (pre-flight)
  D->>N: deploy --no-build (draft)
  N-->>D: deploy_id, deploy_url
  D->>S: Mermaid probe on deploy_url
  D->>N: restoreSiteDeploy(deploy_id)
  D->>N: getSite (verify published id)
  D->>S: Mermaid probe on production
```

Text fallback: the build hands over the artifact. After approval, the deploy job checks the token, uploads a draft, probes the draft, publishes that deploy id, checks that the published id matches, and probes production.

| Step fails | Effect | Production | What the maintainer does |
|---|---|---|---|
| Build | Run fails before approval | Unchanged | Fix and merge again |
| Pre-flight (token rejected) | Job fails, naming token expiry | Unchanged | Renew the token, re-run |
| Draft upload (API error, credits used up) | Job fails with the CLI's error | Unchanged | Check Netlify, re-run |
| Draft probe | Job fails, nothing published (NFR5.4) | Unchanged | Look at the draft address in the summary |
| Publish or verify | Job fails | Possibly the new deploy | Check Netlify's deploy list, restore if needed |
| Production probe | Job fails after publishing (NFR5.4) | New deploy, failing | Restore the previous deploy |

Nothing retries an upload or a publish by itself (NFR5.7). Re-running the job is the maintainer's choice.

## Probe design (NFR5.1 to NFR5.3)

- **Files probed**:
  - `/js/lib/mermaid/mermaid.esm.min.mjs`.
  - The first chunk file it imports. The workflow reads the name from `dist/js/lib/mermaid/` (the first `chunks/**/*.mjs` path referenced in the entry module) before probing.
- **Tries**: 10 tries, 15 seconds apart (2.5 minutes). Each try uses `curl -sS --max-time 30` and records the status and `Content-Type`.
- **Pass**: status 200 and a `Content-Type` containing `javascript`, for both files, in the same try.
- **Where it lives**: the probe is one shell function in the workflow, called twice: with the draft's `deploy_url`, then with `https://riksdagsmonitor.netlify.app`.

## Rollback (NFR5.5, NFR5.6)

- **How**: the maintainer publishes the previous deploy from Netlify's deploy list (Deploys → the deploy → "Publish deploy"). The same operation can be run from the command line with `restoreSiteDeploy`. Nothing is rebuilt, and a rollback costs no credits.
- **History**: how long Netlify keeps earlier deploys on the Personal plan is checked during setup and written into `RELEASE_PROCESS.md`.
- **Supabase**: a Netlify restore never touches Supabase. `RELEASE_PROCESS.md` states the rule that migrations and functions stay backward-compatible with the previous site deploy.

## Rollout order for `/api/*` (FR3.2, FR4)

The `/api/*` rule and the new Supabase addresses cannot work before the maintainer's Supabase project exists, so they land in this order:

1. **First pull request**:
   - The new workflow and `tools/netlify-cli/`.
   - The new and renamed release documents.
   - The `netlify.toml` comment update.
   - The `/api/*` rule still commented out.
   - After merge and approval, the site deploys, and pages work signed out (NFR5.8 fail-safe).
2. **The maintainer**:
   - Creates the Supabase project.
   - Applies the migrations and deploys the functions with the Supabase CLI.
   - Sets the secrets, including `SITE_ORIGIN=https://riksdagsmonitor.netlify.app`, and the auth addresses.
   - Points Stripe's webhook at `/api/stripe-webhook`.
   - Gives the project reference.
3. **Second change**: the `/api/*` rule is enabled with the real reference, and `supabase/config.toml` gets the new `site_url` and redirect address. After merge and approval, sign-in works on production.
4. **End-to-end check (FR6)**: recorded in build and test.

If step 3 has to be undone, restoring the deploy from step 1 brings back the signed-out pages, and nothing in Supabase needs undoing.

## AWS

`deploy-s3.yml` stays in the repository untouched and is no longer used by this project (Q5). The new workflow does not depend on it, and nothing in this work calls AWS (NFR5.8).

## Testing (NFR9)

No new tests are written for the workflow, `netlify.toml` or `tools/netlify-cli/` (one-off exception). The full suite, lint, type checks and HTMLHint run once at the end of the work. The live checks are the probes and the FR6 end-to-end check.

## Sources

- `../nfr-requirements/reliability-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q1, Q5.
- `../../inception/requirements-analysis/requirements.md`: FR3.2, FR4, FR6.
