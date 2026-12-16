# Security Design: Netlify hosting (US-0906)

Designs the controls for `../nfr-requirements/security-requirements.md` (NFR1, NFR2, NFR3, NFR4, NFR10), with the choices in `nfr-design-questions.md` (Q1 to Q6) and the tools in `../nfr-requirements/tech-stack-decisions.md`.

## Design decisions that shape security

| Decision | Source | Security effect |
|---|---|---|
| No pull request previews in this work; FR2 moves to a later story | Q1 | The Netlify token is only ever present in runs of `main`'s own workflow file. No pull request code runs where the token is |
| Triggers are `push` to `main` and `workflow_dispatch` on `main` only | Q3 | Every run that can reach the token runs reviewed, merged code |
| Build and deploy are separate jobs; only the deploy job has the `production` environment | Tech-stack decision 2 | The token is absent while `npm ci` and the build run third-party code |
| The Netlify CLI is installed from a committed lockfile | This design, replaces the plain `npx` of tech-stack decision 3 | Every transitive package of the CLI is pinned by integrity hash, not only the top-level version |
| `deploy-s3.yml` stays untouched and unused by us | Q5 | The AWS OIDC role is not used by the new workflow |

## Trust boundaries

```mermaid
flowchart LR
  subgraph GH["GitHub Actions (main only)"]
    B["build job\nno secrets\ncontents: read"]
    D["deploy job\nenvironment: production\nNETLIFY_AUTH_TOKEN, NETLIFY_SITE_ID"]
  end
  M(["Maintainer approval"])
  N["Netlify API\napi.netlify.com"]
  S["riksdagsmonitor.netlify.app\n(and draft address)"]
  B -- "artifact site-dist" --> D
  M -- "approves" --> D
  D -- "token over HTTPS" --> N
  D -- "probe, no token" --> S
```

Text fallback: the build job, with no secrets, hands the `site-dist` artifact to the deploy job. The deploy job starts only after the maintainer approves the `production` environment. Only the deploy job holds the token, and it sends the token only to `api.netlify.com`. The probes call the site addresses without the token.

## Controls

### Supply chain (NFR1)

- **NFR1.1**: every `uses:` names a full commit SHA with `# vX.Y.Z` after it. The actions are the ones the repository already pins: `step-security/harden-runner`, `actions/checkout`, `actions/setup-node`, `actions/upload-artifact` and `actions/download-artifact`, at the same SHAs other workflows use.
- **NFR1.2**: each job starts with harden-runner and `egress-policy: block`, the pattern `deploy-s3.yml` already uses.
  - **build job**: `github.com:443`, `api.github.com:443`, `codeload.github.com:443`, `objects.githubusercontent.com:443`, `registry.npmjs.org:443`, `nodejs.org:443`, plus the result-storage hosts that `actions/upload-artifact` needs (copied from an existing workflow that uploads artifacts).
  - **deploy job**:
    - The same GitHub and artifact hosts, `registry.npmjs.org:443` and `api.netlify.com:443`.
    - `riksdagsmonitor.netlify.app:443`.
    - `*.netlify.app:443`, for the draft address `https://<deploy-id>--riksdagsmonitor.netlify.app`, whose name changes every run, so harden-runner cannot list it in advance.
  - **Why the wildcard is accepted**: the only code in the deploy job is this repository's reviewed `main` workflow and the lockfile-pinned CLI. Without previews, pull request code never runs there. The token is sent only to `api.netlify.com` (the CLI's configured API host), and the probes send no credentials. The open review finding on this wildcard is answered by this rationale rather than by removing it.
- **NFR1.3**: the Netlify CLI is installed from a lockfile:
  - `tools/netlify-cli/package.json` pins `netlify-cli` at an exact version, and its `package-lock.json` is committed.
  - The deploy job runs `npm ci --prefix tools/netlify-cli --ignore-scripts` and calls `tools/netlify-cli/node_modules/.bin/netlify`.
  - Dependabot's existing npm configuration gets a second directory entry, so updates come as reviewed pull requests.
  - The folder is outside the root package, so the site's install, Knip and the SBOM are unchanged.

### Secrets and least privilege (NFR2)

- **NFR2.1 and NFR2.2**: top-level `permissions: contents: read`. Neither job declares more. The deploy job downloads the artifact from its own run, which needs no extra permission. With no previews, `deployments: write` and `pull-requests: write` are not needed (NFR2.2 is met by granting nothing).
- **NFR2.3**: `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` exist only as secrets of the GitHub environment `production`. The deploy job maps them to the CLI's `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` environment variables in the steps that call the CLI, and nowhere else.
- **NFR2.4**: no step uses `set -x`. The CLI's `--json` output is captured into a shell variable and parsed with `jq` for exactly three fields: `deploy_id`, `deploy_url` and `site_id`. Only those fields reach the run summary or step outputs, and the whole JSON is never printed or saved. This answers the open finding that the JSON's contents were unverified: nothing relies on what else it holds.
- **NFR2.5**:
  - The token is created with a 90-day expiry.
  - The deploy job's first CLI step is a pre-flight call, `netlify api getCurrentUser`. A 401 or 403 fails the job with the message "The Netlify token was rejected: it has probably expired. Renew it as RELEASE_PROCESS.md, section Token renewal, describes." The failure email then names the cause.
  - `RELEASE_PROCESS.md` records the token's creation and expiry dates and tells the maintainer to set a calendar reminder 7 days before expiry.
- **NFR2.6**: no change to `supabase/functions/_shared/accounts/session-cookies.ts`. The cookies carry no `Domain`, so they stay bound to `riksdagsmonitor.netlify.app` and are not sent to draft addresses or other `*.netlify.app` sites.
- **NFR2.7**: the five headers stay in `netlify.toml` under `for = "/*"`. Each page's CSP `<meta>` tag is unchanged. The `/api/*` proxy rule does not change headers on function responses, which set their own.

### Approval (NFR3)

- **NFR3.1 and NFR3.2**: only the deploy job declares `environment: production`. The environment's required reviewer is the maintainer, its deployment branch policy allows only `main`, and the setup document lists both settings. No other job runs the CLI.
- **NFR3.3**: does not apply in this work, because there are no previews (Q1). No `pull_request` or `pull_request_target` trigger exists in the workflow.
- **NFR3.4**: the deploy job's `if:` requires `github.ref == 'refs/heads/main'` for both `push` and `workflow_dispatch`. The environment's branch policy enforces the same rule outside the workflow file, so a changed workflow on another branch cannot reach the token.

### Integrity (NFR4)

- **NFR4.1**: the draft upload step writes `deploy_id` to a step output. The publish step reads `steps.draft.outputs.deploy_id` and calls `netlify api restoreSiteDeploy --data '{"site_id":"…","deploy_id":"…"}'`.
- **NFR4.2**: the next step calls `netlify api getSite` and compares `published_deploy.id` with the draft's id. A mismatch fails the job.

### Governance (NFR10)

- **NFR10.1 and NFR10.2**: the pull request is labelled a Normal change, and every AI-assisted commit has a DCO sign-off.
- **NFR10.3**: the workflow contains no `supabase` command. The `/api/*` rule and the Supabase settings land only after the maintainer has created the project (reliability design, rollout order).

## Documentation

- A new `RELEASE_PROCESS.md`, asked for by the maintainer (Q4, Q6), describes the token, the environment settings and the renewal.
- The current file is renamed to `RELEASE_PROCESS-aws.md` and marked superseded.
- `SECURITY_ARCHITECTURE.md` and `THREAT_MODEL.md` each get a short section for Netlify hosting. They are extended, never replaced (project rule).

## Sources

- `../nfr-requirements/security-requirements.md`, `../nfr-requirements/tech-stack-decisions.md`.
- `nfr-design-questions.md`: Q1, Q3, Q4, Q5, Q6.
- `.github/workflows/deploy-s3.yml`: the harden-runner `block` pattern.
