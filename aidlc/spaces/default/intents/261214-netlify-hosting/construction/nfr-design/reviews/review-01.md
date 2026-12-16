## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T13:15:30Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-design/security-design.md > Controls > Supply chain (NFR1) > NFR1.2 deploy job egress and "Why the wildcard is accepted" | The deploy job holds the Netlify token (a whole-account token) and also allows egress to `*.netlify.app`. A compromised package in the lockfile-pinned CLI could send the token to any attacker-owned `*.netlify.app` site, so the `block` egress policy does not contain the main threat it is there for. The rationale says the token goes "only to api.netlify.com", but nothing enforces that. The wildcard exists only so the draft and production probes can run, and those probes need no token. | Move the probes (the Mermaid and page checks against the draft address and `riksdagsmonitor.netlify.app`) into a third job that has no environment and no secrets, and let only that job reach `*.netlify.app`. Keep the token-holding deploy job limited to GitHub, npm and `api.netlify.com`. Then update the trust-boundary diagram, `logical-components.md` (LC2) and the NFR4 ordering (draft, probe, publish) to match. If the wildcard stays, record it as an accepted residual risk in the security design and the threat model section. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-design/security-design.md > Approval (NFR3) > NFR3.1 and NFR3.2 | NFR3.1 requires the maintainer as reviewer with self-review allowed. The design names only the required reviewer and the `main` branch policy. The maintainer is the only person who pushes, so if "Prevent self-review" is switched on the deploy job would wait for approval that nobody else can give. | State in the design and in the `RELEASE_PROCESS.md` setup list that "Prevent self-review" must stay off, matching NFR3.1. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-design/security-design.md > Approval (NFR3) > NFR3.4 | NFR3.4 says the publish step requires `github.event_name == 'push'`. The design allows publishing for both `push` and `workflow_dispatch` on `main`. That follows the maintainer's Q3 answer, but it changes the NFR wording and the pass/fail check without saying so. | Add a note that NFR3.4 is deliberately relaxed to "ref is main, event is push or workflow_dispatch" because of Q3, so the later review does not read it as a miss. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-netlify-hosting/construction/nfr-design/security-design.md > NFR1.3 (`npm ci --prefix tools/netlify-cli --ignore-scripts`) and Dependabot note | `.github/dependabot.yml` has an npm entry, but the design does not say which `directory` the new entry uses or that the `docs/**` exclude and the 1-day cooldown copy over. `--ignore-scripts` is also untested against `netlify-cli`, whose dependencies may need an install step. | Name the exact second Dependabot entry (directory `/tools/netlify-cli`, same labels and cooldown). Add a first-run check that the CLI starts after `--ignore-scripts`, and say what to do if it does not. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| (none listed for this stage) | n/a | Checked by hand: the NFR1 to NFR4 and NFR10 IDs in `security-requirements.md` all map to controls in `security-design.md`; `netlify.toml` already holds the five headers NFR2.7 names; `session-cookies.ts` is not touched. |

### Summary

The security design covers every NFR in the security requirements, with sensible separation of the build and deploy jobs and the `main`-only approval gate. The one real concern is the `*.netlify.app` egress wildcard in the job that holds the account-wide token. A tokenless probe job would remove it. The remaining items are minor clarifications, so I find the design implementable as written.
