# Epic 08: Security and compliance

Security controls and the Hack23 ISMS practices the project follows: code and dependency scanning, hardened workflows, privacy by design and the published security documents.

**Stories:** US-0801 to US-0803

**Status (2026-12-04):** ✅ Done (3 of 3 stories done)

---

**US-0801: Code and dependency scanning** ✅ Done, Released in v0.0.1

- **As a** maintainer
- **in order to** catch vulnerabilities before they ship
- **I would like to** scan every change with CodeQL, dependency review and the OpenSSF Scorecard
- **Epic:** 08 Security and compliance
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a pull request, when CI runs, then CodeQL and dependency review report findings and block on serious ones
  - [x] Given the repository, when the Scorecard workflow runs, then the score is published
- **Notes:** None.
- **Dependencies:** None.

**US-0802: Weekly scan of the live site** ✅ Done, Released in v0.9.5

- **As a** maintainer
- **in order to** find weaknesses in the deployed site
- **I would like to** run an OWASP ZAP scan against production every week
- **Epic:** 08 Security and compliance
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given the weekly schedule, when `zap-scan.yml` runs, then it scans riksdagsmonitor.com and reports its findings
- **Notes:** None.
- **Dependencies:** None.

**US-0803: Hardened workflows and privacy by design** ✅ Done, Released in v0.0.1

- **As a** visitor and maintainer
- **in order to** trust the site and its supply chain
- **I would like to** have pinned, hardened workflows and pages with no tracking or third-party scripts
- **Epic:** 08 Security and compliance
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given any workflow, when it runs, then its actions are pinned to a full commit SHA and `harden-runner` is the first step
  - [x] Given any page, when it loads, then it collects no personal data and loads no script from a third-party CDN
  - [x] Given AWS, when a workflow deploys, then it uses the GitHub OIDC role, never static keys
- **Notes:** The security documents (`SECURITY_ARCHITECTURE.md`, `THREAT_MODEL.md` and others) must never be deleted.
- **Dependencies:** None.
