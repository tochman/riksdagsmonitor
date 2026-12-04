# Epic 09: Release and deployment

How changes reach people: versioned releases with supply-chain evidence, the npm package, the production deploy to AWS and the backup mirror. The maintainer runs releases and production deploys by hand.

**Stories:** US-0901 to US-0905

**Status (2026-12-04):** 📋 Planned (4 of 5 stories done; staging planned)

---

**US-0901: Releases with SBOM and provenance** ✅ Done, Released in v0.0.1

- **As a** maintainer
- **in order to** ship verifiable versions
- **I would like to** create a release with an SBOM and SLSA build provenance from one workflow
- **Epic:** 09 Release and deployment
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a version number, when the maintainer runs `release.yml`, then it bumps and tags the version, builds, tests, attaches an SPDX SBOM and SLSA attestations, and publishes the GitHub Release
- **Notes:** A release does not deploy production.
- **Dependencies:** US-0701, US-0702.

**US-0902: Production deploy with a smoke check** ✅ Done, Released in v0.0.1

- **As a** maintainer
- **in order to** update the live site safely
- **I would like to** deploy to S3 and CloudFront and have the live site checked afterwards
- **Epic:** 09 Release and deployment
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given the maintainer runs `deploy-s3.yml`, when it finishes syncing, then it clears the CloudFront cache and probes the live site, failing the deploy if the probe fails
  - [x] Given a bad deploy, when the maintainer runs `deploy-s3.yml` from a known-good commit, then the site is rolled back
- **Notes:** Manual dispatch only since 2026-05-17.
- **Dependencies:** US-0803.

**US-0903: npm package of shared browser code** ✅ Done, Released in v0.8.3

- **As a** developer
- **in order to** reuse the charts and data loaders
- **I would like to** install the shared browser utilities from npm
- **Epic:** 09 Release and deployment
- **Priority:** Low
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given a release, when it finishes, then the `riksdagsmonitor` package is published to npm with provenance
- **Notes:** None.
- **Dependencies:** US-0901.

**US-0904: Backup mirror on GitHub Pages** ✅ Done, Released in v0.0.1

- **As a** visitor
- **in order to** reach the site if AWS is down
- **I would like to** have a mirror on GitHub Pages
- **Epic:** 09 Release and deployment
- **Priority:** Medium
- **Complexity:** S
- **Acceptance Criteria:**
  - [x] Given a release, when it finishes, then the site and its API documentation are published to GitHub Pages
- **Notes:** None.
- **Dependencies:** US-0901.

**US-0905: Staging environment with deploy on merge** 📋 Planned

- **As a** maintainer
- **in order to** see every merged change running before it reaches production
- **I would like to** have each merge to `main` deployed to a staging environment, with production gated by my approval
- **Epic:** 09 Release and deployment
- **Priority:** Medium
- **Complexity:** L
- **Acceptance Criteria:**
  - [ ] Given a merge to `main`, when CI finishes, then the site is deployed to staging automatically
  - [ ] Given a staging deploy, when the maintainer approves it, then the same build can be deployed to production
- **Notes:** No staging environment exists yet, and the AWS resources are not described as code in this repository.
- **Dependencies:** US-0902.
