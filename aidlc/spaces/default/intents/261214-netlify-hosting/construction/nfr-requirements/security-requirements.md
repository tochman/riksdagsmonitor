# Security Requirements: Netlify hosting (US-0906)

Derived from the inception NFRs in `../../inception/requirements-analysis/requirements.md` (NFR1, NFR2, NFR3, NFR4, NFR10), the answers in `nfr-requirements-questions.md` (Q4), the approved practices, and the runtime notes in `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` (GitHub Actions with SHA-pinned actions and `harden-runner`, runner `ubuntu-26.04`).

## What is being protected

| Asset | Why it matters | Where it lives |
|---|---|---|
| Netlify personal access token | Full access to the maintainer's whole Netlify account; Netlify has no site-scoped tokens | GitHub environment `production` secret `NETLIFY_AUTH_TOKEN` |
| Netlify site id | Not a secret on its own, but kept with the token so the workflow cannot target another site by mistake | GitHub environment `production` secret `NETLIFY_SITE_ID` |
| The production site's content | Visitors trust what `riksdagsmonitor.netlify.app` serves; it carries the paid tier's sign-in | Netlify |
| Session cookies `rm_access` and `rm_refresh` | Sign in members; HttpOnly, Secure, `SameSite` Lax and Strict, no `Domain` attribute (`supabase/functions/_shared/accounts/session-cookies.ts`) | Browser, set by the Supabase functions through `/api/*` |
| Supabase project and its secrets | Members' personal data and Stripe keys | Supabase, deployed only by the maintainer |

## Threats considered

| Threat | Mitigation |
|---|---|
| A compromised or substituted GitHub Action steals the Netlify token | NFR1.1, NFR1.2, NFR1.3 |
| A pull request from a fork or Dependabot reads the token | NFR2.3, NFR3.3 |
| An AI agent or a careless branch pushes code that publishes itself | NFR3.1, NFR3.2 |
| A preview reaches production | NFR3.4 |
| What was published differs from what was probed | NFR4.1, NFR4.2 |
| A leaked token keeps working for a long time | NFR2.5 |
| The token or a Supabase secret is printed into a public run log | NFR2.4 |
| Session cookies leak to another site on `netlify.app` | NFR2.6 |
| Clickjacking, MIME sniffing, downgrade to HTTP | NFR2.7 |

## Requirements

### NFR1 Supply chain

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR1.1 | Every `uses:` in the new workflow names a full 40-character commit SHA, with the version in a trailing comment. | `grep -E 'uses: [^@]+@[0-9a-f]{40}'` matches every `uses:` line |
| NFR1.2 | Every job's first step is `step-security/harden-runner`, pinned the same way, with egress allowed only to the hosts the job needs (GitHub, the npm registry, `api.netlify.com`, Netlify's upload host, `riksdagsmonitor.netlify.app` and its draft hosts). | First step of every job is harden-runner; its allow list names no wildcard beyond `*.netlify.app` |
| NFR1.3 | The Netlify CLI is installed at an exact version (`netlify-cli@27.29.0` at the time of writing, or the newest at build time, pinned), never `latest` or a range. | The install command names an exact version |

### NFR2 Least privilege and secrets

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR2.1 | The workflow's top-level `permissions` is `contents: read`. | Top-level block reads exactly that |
| NFR2.2 | Only the job that sets the pull request's deployment address gets `deployments: write` (and `pull-requests: write` only if a comment is used). No job gets `id-token: write`, `packages`, or `actions: write`. | Per-job `permissions` blocks list nothing more |
| NFR2.3 | `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` exist only as secrets of the GitHub environment `production`; they are not repository or organisation secrets, and nothing in `netlify.toml` or the repository holds a token, key or Supabase secret. | Repository secret list has neither; `git grep` for the token prefix finds nothing |
| NFR2.4 | No step echoes a secret, runs with shell tracing (`set -x`), or writes the CLI's JSON output (which can hold URLs only, never the token) anywhere but the run summary. | Review of the workflow; run logs show `***` for secrets |
| NFR2.5 | The Netlify access token is created with a 90-day expiry. The setup document tells the maintainer how to create, store and renew it, and that an expired token makes the deploy step fail until it is renewed (Q4). | Token's expiry in Netlify is at most 90 days from creation |
| NFR2.6 | Session cookies keep no `Domain` attribute, so they are bound to `riksdagsmonitor.netlify.app` and never sent to another `*.netlify.app` site. This work does not change the cookie code. | `session-cookies.ts` sets no `Domain` |
| NFR2.7 | Every response from the site carries HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and the `Permissions-Policy` in `netlify.toml`. Each page keeps its Content-Security-Policy `<meta>` tag. | `curl -sI` on the start page and one dashboard shows all five headers |

### NFR3 Approval

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR3.1 | Every job that uses the Netlify token declares `environment: production`, and that environment requires the maintainer as reviewer with self-review allowed and no other reviewer. | Environment settings; the job waits with "Waiting for review" |
| NFR3.2 | 100% of uploads to Netlify, drafts and previews included, happen after that approval. No job uploads without the environment. | No `netlify deploy` outside a `production`-environment job |
| NFR3.3 | The preview job runs only when the pull request's head repository is this repository and its author is not `dependabot[bot]`; it uses the `pull_request` trigger, never `pull_request_target`. | Workflow `if:` condition and trigger |
| NFR3.4 | Only a run triggered by a push to `main` may publish to production; the publish step's `if:` checks `github.ref == 'refs/heads/main'` and `github.event_name == 'push'`. | Preview runs never call the publish step |

### NFR4 Integrity

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR4.1 | The deploy id that is published is read from the same run's draft-upload output, never typed, looked up as "latest", or taken from another run. | Publish step's input is the draft step's output |
| NFR4.2 | After publishing, the workflow reads the site's current published deploy id from the Netlify API and fails if it differs from the probed draft's id. | Run summary shows both ids equal |

### NFR10 Governance

| ID | Requirement | Pass/fail check |
|---|---|---|
| NFR10.1 | The change is classified as a Normal change under Hack23 ISMS `Change_Management.md`, and the pull request says so. | Pull request description |
| NFR10.2 | Every AI-assisted commit carries a DCO `Signed-off-by` line, and the maintainer reviews and merges the pull request. | `git log` of the branch |
| NFR10.3 | Supabase functions, migrations and secrets are deployed only by the maintainer with the Supabase CLI; no workflow step and no agent runs `supabase` deploy, migration or secret commands. | `grep supabase` in the new workflow finds no such command |

## Compliance notes

- The site's personal data stays where it is today: in Supabase, under the maintainer's account. Netlify serves only the static build and forwards `/api/*`; it stores no member data. Netlify's request logs hold visitors' IP addresses, as AWS CloudFront's did.
- `SECURITY_ARCHITECTURE.md` and `THREAT_MODEL.md` are extended, not replaced, when the hosting change is documented (project rule).

## Sources

- `../../inception/requirements-analysis/requirements.md`: NFR1, NFR2, NFR3, NFR4, NFR10, FR2.4, FR3.3, constraints.
- `nfr-requirements-questions.md`: Q4 (90-day token).
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: CI/CD runtime and hosting notes.
- `supabase/functions/_shared/accounts/session-cookies.ts`: cookie attributes.
- `netlify.toml`: current headers.
