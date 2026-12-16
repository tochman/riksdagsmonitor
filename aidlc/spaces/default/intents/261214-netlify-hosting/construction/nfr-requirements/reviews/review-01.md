## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T13:08:02Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-requirements/security-requirements.md > Threats considered, NFR3.1, NFR3.3 | The preview job runs under the `pull_request` trigger, so it uses the workflow file from the pull request's own branch, and it needs the `production` environment, which holds the full-account Netlify token. A branch in this repository (the team's normal flow is AI-assisted `feat/*` branches) can edit the workflow to print or send the token. The maintainer's approval click covers the run, not the diff. The threat table lists none of this, and NFR3.3 only excludes forks and Dependabot. | Add a threat and a requirement for it. Options: restrict the `production` environment's deployment branches to `main` and give previews a separate environment or no token; or require that a pull request changing `.github/workflows/**` gets no preview run; or state it as an accepted residual risk that the maintainer reads the workflow diff before approving a preview. Add a pass/fail check. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-requirements/security-requirements.md > NFR1.2 | The harden-runner allow list permits "`*.netlify.app`" and "Netlify's upload host" without naming it. A wildcard on `netlify.app` lets an approved job reach any attacker-owned Netlify site, which weakens the egress control. The upload host is not identified, so a developer would have to guess it. | Name the exact hosts: `api.netlify.com`, the upload host, `riksdagsmonitor.netlify.app`. Allow draft hosts as `<deployid>--riksdagsmonitor.netlify.app` only if the CLI output proves they are needed. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-requirements/security-requirements.md > NFR2.5 | The 90-day token expiry is mandated, but no reminder or detection exists. The only monitoring is GitHub's failure email (Q3 answer A), so an expired token surfaces as a failed production deploy at the moment of need. | Add a requirement that the setup document records the expiry date and a renewal reminder (for example the maintainer's calendar), or that the deploy fails with a message naming token expiry as the likely cause. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-requirements/security-requirements.md > NFR2.4 | The claim that the CLI's JSON output "can hold URLs only, never the token" is unverified. NFR2.4's pass check is a review of the workflow, which cannot confirm it. | Reword it as: write only the fields needed (deploy id, URLs) to the run summary, and never the whole JSON. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-requirements/traceability.json > upstream_ids | The traceability lists only NFR1 to NFR10. The security document also relies on FR2.4 and FR3.3 as sources, and the file does not map them. | Add FR2.4 and FR3.3 to the traceability, or state that they are covered through NFR3 and NFR2.6. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Stage validation tools | None listed in the stage frontmatter | Not applicable. Manual checks followed. |
| Repo cross-check: `supabase/functions/_shared/accounts/session-cookies.ts` | HttpOnly, Secure, SameSite Lax (`rm_access`) and Strict (`rm_refresh`); no `Domain` found | Confirms the NFR2.6 claim. |
| Repo cross-check: `netlify.toml` headers | HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy and Permissions-Policy are present for `/*` | Confirms NFR2.7. The `/api/*` rule is still commented out, as the upstream work expects. |
| Repo cross-check: `publish-briefing.yml` | Uses `environment: briefing` and the `ubuntu-26.04` runner | Confirms the environment-approval pattern (A5) and the runner claim. |
| Repo cross-check: NFR IDs across the artifacts | NFR1 to NFR10 are all covered, and the sub-IDs in `traceability.json` match those used in the documents | No broken references. |

### Summary

The security requirements are measurable, trace to NFR1 to NFR4 and NFR10 upstream, and agree with the repo files I checked. One Major gap remains: a same-repository pull request can edit the workflow and read the full-account token once the maintainer approves a preview. Four Minor points are the broad egress wildcard, no token-expiry reminder, an unverified claim about the CLI output, and incomplete traceability. This is below the NOT-READY threshold, but the Major should be resolved or explicitly accepted.
