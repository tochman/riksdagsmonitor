# Epic 09: Release and deployment

How changes reach people: versioned releases with supply-chain evidence, the npm package, the production deploy to AWS and the backup mirror. The maintainer runs releases and production deploys by hand.

**Stories:** US-0901 to US-0906

**Status (2026-12-16):** 🚧 In progress (4 of 6 stories done, 1 in progress; staging planned)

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

**US-0906: Deploy to Netlify and Supabase on the maintainer's accounts** 🚧 In progress

- **As a** maintainer
- **in order to** run the site on accounts I control, at low cost
- **I would like to** have the built site deployed to Netlify, with `/api/*` forwarded to the Supabase Edge Functions
- **Epic:** 09 Release and deployment
- **Priority:** High
- **Complexity:** M
- **Acceptance Criteria:**
  - [x] Given a build in GitHub Actions, when the deploy job runs, then `dist/` is uploaded to Netlify with the Netlify CLI and nothing is built on Netlify
  - [ ] Given the deployed site, when the browser calls an `/api/*` address, then Netlify forwards it to the Supabase functions on the same address, and sign-in, billing, the members area and saved searches work
  - [ ] Given the new address, when the Supabase site origin, auth redirect addresses and the functions' cookie and origin settings are updated, then a user can sign in and stay signed in
  - [ ] Given a bad deploy, when the maintainer restores an earlier deploy in Netlify, then the site is rolled back
- **Notes:** Decided on 2026-12-14 instead of GitHub Pages, which cannot forward `/api/*` to Supabase. `dist/` is 237 MB in 1,870 files and the full build takes over 15 minutes, so it is built in Actions. The build makes no network calls and needs no AI. The domain (a Netlify subdomain or the maintainer's own) is still to decide, and `CNAME` names riksdagsmonitor.com. The maintainer sets the Netlify and Supabase secrets. The new workflow pins actions to commit SHAs and starts with `harden-runner`. Pull requests get no preview address: the approved design leaves them out, so that the Netlify token is never used for a pull request, and the criterion that asked for them was removed on 2026-12-16. Work started on 2026-12-14: `netlify.toml` builds like `deploy-s3.yml` (merging `js/` and `docs/` into `dist/`, baking the statistics, minifying) and sets security and cache headers. The Supabase project was created on 2026-12-14, with the migrations, functions and secrets except those of Stripe. Decided on 2026-12-15: every merge to `main` is published by itself once its checks pass, with no separate approval. The first deploy through the workflow succeeded on 2026-12-15. `/api/*` has been forwarded since 2026-12-16. Still to test: a real sign-in, the members area and saved searches when signed in, billing (needs the Stripe keys) and restoring an earlier deploy. Readers outside the Supabase organization cannot sign in until an email service is connected. The nightly alerts and members' content workflows were switched off in GitHub on 2026-12-16 until their secrets are set.
- **Dependencies:** US-0902.
