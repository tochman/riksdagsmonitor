<p align="center">
  <img src="https://hack23.com/icon-192.png" alt="Hack23 Logo" width="192" height="192">
</p>

<h1 align="center">🚀 Riksdagsmonitor — Release Process Guide</h1>

<p align="center">
  <strong>📦 Auditable Releases with Full Supply-Chain Provenance</strong><br>
  <em>🔐 SLSA Attestations · SBOM (SPDX) · SHA-256 · GitHub Pages Docs · Automatic Netlify Deploy</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Owner-CEO-0A66C2?style=for-the-badge" alt="Owner"/>
  <img src="https://img.shields.io/badge/Version-2.0-555?style=for-the-badge" alt="Version"/>
  <img src="https://img.shields.io/badge/Effective-2026--12--14-success?style=for-the-badge" alt="Effective Date"/>
  <img src="https://img.shields.io/badge/Review-Per_Release-orange?style=for-the-badge" alt="Review Cycle"/>
</p>

**📋 Document Owner:** CEO | **📄 Version:** 2.0 | **📅 Last Updated:** 2026-12-14 (UTC)  
**🔄 Review Cycle:** Per release | **🏢 Owner:** Hack23 AB (Org.nr 559534-7807) | **🏷️ Classification:** 🟢 Public

This guide describes how to create releases for Riksdagsmonitor with full attestations and documentation-as-code, and how the site is deployed to Netlify (US-0906). The earlier AWS S3/CloudFront process is kept in [RELEASE_PROCESS-aws.md](RELEASE_PROCESS-aws.md) for reference.

## Table of Contents

1. [Overview](#overview)
2. [Release Workflow](#release-workflow)
3. [Triggering a Release](#triggering-a-release)
4. [Release Artifacts](#release-artifacts)
5. [Documentation as Code](#documentation-as-code)
6. [Security & Attestations](#security--attestations)
7. [Deployment](#deployment)
8. [One-time setup](#one-time-setup)
9. [Token renewal](#token-renewal)
10. [Rollback](#rollback)
11. [Verification](#verification)
12. [Troubleshooting](#troubleshooting)

## Overview

Riksdagsmonitor follows a comprehensive release process that includes:

- ✅ Automated testing (unit + E2E)
- ✅ Documentation generation (API, coverage, E2E reports)
- ✅ SLSA Build Provenance attestations
- ✅ SBOM (Software Bill of Materials) generation
- ✅ Documentation deployed to GitHub Pages (a release does **not** deploy production; see [Deployment](#deployment))
- ✅ npm package publishing with provenance
- ✅ Automated release notes

## Release Workflow

The release workflow consists of 3 jobs:

### 1. Prepare Job

**Purpose**: Build, test, and generate all documentation

**Steps**:
1. Set up test environment (Xvfb, Chrome, dependencies)
2. Install npm dependencies
3. Build application with Vite
4. Run unit tests with coverage
5. Run E2E tests with Cypress
6. Clean old documentation
7. Generate API documentation (JSDoc)
8. Generate dependency tree
9. Copy test reports to docs/
10. Create documentation index (docs/index.html)
11. Update sitemap.xml and regenerate localized sitemap HTML pages (`sitemap.html` + 13 `sitemap_<lang>.html` variants, all news articles date-sorted)
12. Deploy documentation to GitHub Pages

**Duration**: ~10-15 minutes

### 2. Build Job

**Purpose**: Create release artifacts with attestations

**Steps**:
1. Build production application
2. Create release zip file
3. Generate SHA-256 checksum
4. Generate SBOM (SPDX format)
5. Create build provenance attestation
6. Create SBOM attestation
7. Upload artifacts

**Duration**: ~5 minutes

### 3. Release Job

**Purpose**: Create GitHub release and publish npm package

**Steps**:
1. Download build and security artifacts
2. Generate release notes with Release Drafter
3. Create GitHub Release with all artifacts
4. Build and publish npm package with provenance
5. Display release summary

The release workflow does not deploy the site. Production is updated by the automatic Netlify deploy of `main` (see [Deployment](#deployment)).

**Duration**: ~5-10 minutes

**Total Workflow Duration**: ~20-30 minutes

## Triggering a Release

### Option 1: Manual Release (Recommended)

1. Go to Actions → Release with Attestations → Run workflow
2. Enter version (e.g., `v1.0.0`)
3. Select prerelease flag (if applicable)
4. Click "Run workflow"

This will:
- Update package.json version
- Create and push a git tag
- Trigger the full release workflow

### Option 2: Tag-based Release

1. Create and push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

This will automatically trigger the release workflow.

### Version Numbering

Follow [Semantic Versioning](https://semver.org/):

- **Major** (v2.0.0): Breaking changes
- **Minor** (v1.1.0): New features (backward compatible)
- **Patch** (v1.0.1): Bug fixes (backward compatible)

## Release Artifacts

Each release includes the following artifacts:

### Application Artifacts

- **`riksdagsmonitor-vX.Y.Z.zip`** - Production build
  - Minified and optimized for production
  - All HTML, CSS, JS, and assets
  - Ready for deployment

- **`riksdagsmonitor-vX.Y.Z.zip.sha256`** - Checksum
  - SHA-256 hash for integrity verification

### npm Package

- **`riksdagsmonitor@X.Y.Z`** - Shared types and utilities
  - Published to npm with provenance attestation
  - TypeScript type definitions for theme, chart, and dashboard types
  - Theme system (dark/light cyberpunk theme, party colors, chart palettes)
  - Chart.js factory and responsive utilities
  - Data loading with fallback, caching, and retry
  - DOM utilities, error boundaries, and fallback UI

  ```bash
  npm install riksdagsmonitor
  ```

  ```typescript
  import {
    DARK_THEME_COLORS,
    LIGHT_THEME_COLORS,
    getActiveThemeColors,
    getPartyColor,
    CHART_PALETTE,
    BREAKPOINTS,
  } from 'riksdagsmonitor';
  ```

### Security Artifacts

- **`riksdagsmonitor-vX.Y.Z.spdx.json`** - SBOM
  - Software Bill of Materials in SPDX format
  - Complete dependency inventory
  - License information

- **`riksdagsmonitor-vX.Y.Z.zip.intoto.jsonl`** - Build Provenance
  - SLSA Build Provenance attestation
  - Verifiable build metadata
  - Supply chain security

- **`riksdagsmonitor-vX.Y.Z.spdx.json.intoto.jsonl`** - SBOM Attestation
  - Attestation for the SBOM
  - Cryptographically signed

## Documentation as Code

All documentation is generated during the release and committed to the `docs/` directory:

### Generated Documentation

```
docs/
├── index.html                    # Documentation hub (landing page)
├── .nojekyll                     # Bypass Jekyll processing
├── api/                          # JSDoc API documentation
│   ├── index.html
│   ├── global.html
│   └── ...
├── coverage/                     # Vitest coverage reports
│   ├── index.html               # Interactive coverage viewer
│   ├── lcov.info
│   └── coverage-final.json
├── test-results/                 # Vitest test results
├── cypress/                      # Cypress E2E test reports
├── dependencies/                 # npm dependency tree
│   ├── dependency-tree.json
│   └── dependency-tree.txt
└── diagrams/                     # Architecture diagrams
```

### Accessing Documentation

- **Documentation Hub**: https://riksdagsmonitor.netlify.app/docs/
- **API Documentation**: https://riksdagsmonitor.netlify.app/docs/api/
- **Test Coverage**: https://riksdagsmonitor.netlify.app/docs/coverage/
- **E2E Reports**: https://riksdagsmonitor.netlify.app/docs/cypress/
- **Dependencies**: https://riksdagsmonitor.netlify.app/docs/dependencies/

## Security & Attestations

### SLSA Build Provenance

Every release includes [SLSA Build Provenance](https://slsa.dev/) attestations that:

- Prove the artifact was built by GitHub Actions
- Include build metadata (commit SHA, workflow, runner)
- Are cryptographically signed and verifiable

### SBOM (Software Bill of Materials)

Every release includes an SBOM in SPDX format that:

- Lists all dependencies (direct + transitive)
- Includes version information
- Provides license details
- Enables vulnerability tracking

### Verification

Verify attestations using the GitHub CLI:

```bash
# Install GitHub CLI
brew install gh

# Verify build provenance
gh attestation verify riksdagsmonitor-v1.0.0.zip -R Hack23/riksdagsmonitor

# View attestation details
gh attestation view riksdagsmonitor-v1.0.0.zip -R Hack23/riksdagsmonitor
```

### Checksum Verification

Verify artifact integrity:

```bash
# Download artifacts
wget https://github.com/Hack23/riksdagsmonitor/releases/download/v1.0.0/riksdagsmonitor-v1.0.0.zip
wget https://github.com/Hack23/riksdagsmonitor/releases/download/v1.0.0/riksdagsmonitor-v1.0.0.zip.sha256

# Verify checksum
sha256sum -c riksdagsmonitor-v1.0.0.zip.sha256
```

## Deployment

### A release does not deploy production

`release.yml` builds, tests, attests and publishes a release, and deploys the generated documentation (`docs/`) to GitHub Pages. It does **not** deploy the site.

### Production: Netlify, deployed on merge

- **URL**: https://riksdagsmonitor.netlify.app (the only deploy; AWS S3/CloudFront and `riksdagsmonitor.com` are no longer used by this project)
- **Workflow**: `.github/workflows/deploy-netlify.yml`
- **Plan**: Netlify Personal (1,000 credits a month; a production deploy costs 15 credits)

How a change reaches production:

1. The pull request is reviewed and squash-merged into `main`.
2. **Quality Checks** runs on the `main` commit. When it succeeds, `deploy-netlify.yml` starts.
3. **build** (no secrets) waits for **TypeScript & JavaScript Testing** on the same commit (up to 45 minutes; commits with no code change have no test run), builds the site with the same steps as the old `deploy-s3.yml`, verifies the output and keeps `dist/` for 3 days.
4. **deploy** starts by itself when the build has succeeded, in the GitHub environment `production` (`main` only). There is no separate approval since 2026-12-15: merging to `main` is the decision to publish.
5. The deploy job:
   - stops without publishing if a newer commit is already on `main` ("Superseded"; the newer run deploys instead);
   - uploads a **draft** deploy (`netlify deploy --no-build`) with the headers of `netlify.toml`, which has its own address;
   - probes the Mermaid runtime on the draft (10 tries, 15 seconds apart); a failure publishes nothing;
   - checks the security headers on the draft ([below](#security-headers)); a missing or wrong one publishes nothing;
   - records the deploy that is live now as the **restore target**, and keeps the live index of the article feed;
   - publishes the probed draft (`restoreSiteDeploy`, nothing uploaded again), checks that production serves it, and probes production;
   - notifies the article feed's subscribers, if there are any ([below](#article-feed-for-other-publications)).
6. The run summary shows the commit, deploy id, draft address, restore target and result.

Whatever is merged to `main` goes live, so review it before the merge. To bring the approval back, add a required reviewer to the environment `production`. Netlify never builds: builds are stopped in the site settings and every upload uses `--no-build`.

The maintainer can also start the workflow by hand on `main` (Actions → *Deploy to Netlify* → *Run workflow*); the same checks and probes apply.

#### Queued merges

Builds of later merges run in parallel; deploys queue in the group `netlify-production`. While one deploy runs, at most one newer deploy waits behind it, and a still newer one replaces that. A deploy whose commit is no longer the newest on `main` stops as "Superseded" without publishing.

#### Credits

Every merge to `main` that passes its checks is a production deploy, so check Netlify → Team → Usage when merging often. About 50 production deploys fit in a month on the Personal plan. Whether drafts also cost credits is to be confirmed on the account before the first deploy; if they do, about 25 fit. When credits run out, the site stops until the next month.

#### `/api/*` and Supabase

`netlify.toml` forwards `/api/*` to the Supabase Edge Functions (rollout step 3 below). Supabase is deployed by hand with the Supabase CLI, by the maintainer or by Claude when the maintainer asks; no workflow does it. A Netlify restore never touches Supabase, so Supabase changes are kept backward-compatible with the previous site deploy.

### Security headers

`netlify.toml` sets `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` for every page, and `Access-Control-Allow-Origin: *` for `/feed/` only. The deploy job fetches that file before it uploads, since the Netlify CLI reads the headers from it.

`scripts/probe-headers.ts` checks them on the draft (5 tries, 10 seconds apart) and names what is missing or wrong. To check an address by hand: `node scripts/probe-headers.ts https://riksdagsmonitor.netlify.app`. When a header changes in `netlify.toml`, change it in the script too; a test compares the two.

### Article feed for other publications

Every deploy publishes the articles as data (US-0210). The feed is public and needs no key.

- **Index**: `https://riksdagsmonitor.netlify.app/feed/v1/index.json` lists every article, the newest first, with `id`, `version`, `status`, `type`, dates, titles, `hasBody`, `hasEvidence`, `changes` (the number of recorded corrections and withdrawals) and `url`.
- **Article**: `https://riksdagsmonitor.netlify.app/feed/v1/articles/<id>.json` holds the title, summary and Markdown text in English and Swedish, the documents with their links, and the specialists' findings.
- **Reading it**: fetch the index, compare each `version` with the one you have, and fetch the files that differ. The version follows from the content, so it changes only when the content does. It says nothing about order.
- **Articles from before 15 December 2026** have titles, summaries, documents and page links. Their text is `null` and their evidence is `not-available`.
- **Evidence** is the specialists' working notes, in English. They are not reviewed, and the feed says so. If they differ from the article, the article goes first.
- **The format** is agreed with Torgny. Fields may be added; any other change must be agreed first.

#### Corrections and withdrawals

Record each one in `data/article-changes.json`, by article id and with the oldest first, in the same pull request as the change itself:

```json
{ "2026-12-15-motions": [{ "on": "2026-12-16", "kind": "corrected", "reason": "The date of the vote was wrong." }] }
```

- The reasons are public: the article's file in the feed shows all of them.
- With `"kind": "withdrawn"` the article keeps its file in the feed, without its text and evidence. Removing the page from the site is a separate change.
- If the id has only a month (`2026-02-week-ahead`) and its pages are removed, also add `"publishedOn": "2026-02-07"` to the entry.
- An entry that does not fit stops the site build and says why.
- The deploy shows a warning when an article with text changed and no new reason was recorded. It does not stop the deploy.

To correct a statement in the specialists' notes, change it in the article's `evidence.json`, and add it as it now stands to the list `corrections` in that file: `{ "role": "stakeholders", "statement": "…", "reason": "…" }`.

#### Subscribers

Notifications are off until the secret `FEED_SUBSCRIBERS` exists. To add a subscriber:

1. Make a secret of at least 32 characters (`openssl rand -hex 32`) and give it to the subscriber over a safe channel. Each subscriber has its own.
2. Set `FEED_SUBSCRIBERS` in the GitHub environment `production`, never as a repository secret: `[{ "name": "…", "url": "https://…", "secret": "…" }]`. The name is shown in the log and may hold letters, digits, spaces, `-` and `_`. The address and the secret are never logged.
3. Add the subscriber's host to `allowed-endpoints` of the deploy job, or the request is blocked. The workflow is public, so the host is too.

To stop, remove the subscriber from the secret and its host from the workflow.

A notification is a POST of `{ "event", "id", "version" }`, where the event is `published`, `changed` or `withdrawn`. It never holds the article. Its headers are `X-Feed-Source: riksdagsmonitor`, `X-Feed-Timestamp` (seconds) and `X-Feed-Signature: sha256=<hex>`, the HMAC SHA-256 of `<timestamp>.<body>` with the subscriber's secret. It is tried three times, and a failure is logged and never fails the deploy.

Notifications can be lost, so subscribers should also read the index now and then. None are sent for the first deploy with a feed, when more than 50 articles differ at once, when a deploy fails after publishing, or after a Netlify restore.

### Backup: GitHub Pages (documentation)

`release.yml` still deploys `docs/` to GitHub Pages.

### Cache Strategy

Set in `netlify.toml`:

- **Pages**: Netlify's default (revalidated on every visit)
- **Fingerprinted build assets (`/assets/*`)**: `public, max-age=31536000, immutable`
- **Service worker (`/sw.js`)**: `no-cache`

## One-time setup

Done once by the maintainer, in this order. Nothing here is automated.

### 1. Netlify site

1. In the Netlify site **riksdagsmonitor** (`riksdagsmonitor.netlify.app`): Site configuration → Build & deploy → **Stop builds** (the site is not linked to the repository for building).
2. Note the **Site ID** (Site configuration → General → Site details).
3. Confirm the plan is **Personal**, and check under Usage how drafts, failed deploys and restores are counted. Record the result here.
4. Confirm how long the deploy history is kept, since rollback restores from it.

### 2. Netlify access token

1. User settings → Applications → Personal access tokens → **New access token**, expiry **90 days**, named `github-actions-riksdagsmonitor`.
2. Write the expiry date in [Token renewal](#token-renewal) and set a calendar reminder 7 days before it.

### 3. GitHub environment `production`

Repository → Settings → Environments → `production`:

- **Required reviewers**: none since 2026-12-15; every merge to `main` deploys by itself.
- **Prevent self-review**: **off** (it only matters if a required reviewer is added again).
- **Deployment branches and tags**: selected branches, `main` only.
- **Wait timer**: none.
- **Environment secrets**: `NETLIFY_AUTH_TOKEN` (the token) and `NETLIFY_SITE_ID` (the Site ID), and `FEED_SUBSCRIBERS` only when the article feed has [subscribers](#subscribers). Never as repository secrets, never in `netlify.toml` or any file.

### 4. First deploy (rollout step 1)

1. Merge the US-0906 pull request.
2. Watch the deploy run: the harden-runner report lists any network host that was blocked and is needed; add it by name in the workflow.
3. If the publish step fails because the CLI cannot publish a draft, change the workflow to the fallback `netlify deploy --prod --no-build --dir dist --json` (the same `dist/`, no rebuild) in a follow-up pull request.

### 5. Supabase project (rollout step 2)

Migrations, functions and auth settings are deployed with the Supabase CLI by the maintainer, or by Claude when the maintainer asks; never by a workflow. Secrets are set only by the maintainer.

1. The project is `riksdagsmonitor` (ref `sgjqjmsrxdpoesejfqea`) in region **Ireland (`eu-west-1`, EU)**, created 2026-12-14 and used for riksdagsmonitor only. Link it with `supabase link --project-ref sgjqjmsrxdpoesejfqea`.
2. Apply `supabase/migrations/` and deploy the functions in `supabase/functions/` with the Supabase CLI.
3. Set the function secrets with the Supabase CLI, including `SITE_ORIGIN=https://riksdagsmonitor.netlify.app` and the Stripe **live** keys.
4. Auth: Site URL `https://riksdagsmonitor.netlify.app`, redirect `https://riksdagsmonitor.netlify.app/api/auth-callback`.
5. Stripe: webhook endpoint `https://riksdagsmonitor.netlify.app/api/stripe-webhook`.
6. Sign-in email: `supabase config push` uploads `supabase/templates/sign-in-link.html`. The callback accepts only the link in that template, so nobody can sign in with Supabase's default email.
7. Email to readers: set up custom SMTP in Supabase (Authentication → Emails). Supabase's built-in service sends only to the members of the Supabase organization, and only a few emails an hour.

### 6. Enable `/api/*` (rollout step 3)

1. The `[[redirects]]` rule in `netlify.toml` names the project ref.
2. The weekly OWASP ZAP scan (`zap-scan.yml`) leaves `/api/` and the sign-in page alone, and opens no browser that fills in forms, so it never creates accounts, sends emails or starts Stripe checkouts.
3. Merge, and follow the deploy. `https://riksdagsmonitor.netlify.app/api/session` then answers `{"signedIn":false}`.

To turn it off again, remove the rule in a pull request, or restore the previous deploy in Netlify. Visitors then see the signed-out site.

### 7. End-to-end check (rollout step 4, FR6)

Sign up, sign in, open the members area, start a Stripe checkout and cancel it before paying, sign out. Record the result.

## Token renewal

| Field | Value |
|---|---|
| Token name | `github-actions-riksdagsmonitor` |
| Created | (fill in at setup) |
| Expires | (fill in at setup, 90 days later) |
| Reminder | 7 days before expiry |

To renew: create a new 90-day token (step 2 above), replace `NETLIFY_AUTH_TOKEN` in the `production` environment, revoke the old token in Netlify, and update this table. An expired token fails the deploy at *Check the Netlify token* with a message saying so.

## Rollback

| Situation | Action | Rebuild | Credits |
|---|---|---|---|
| Production probe failed, or a bad deploy found later | Netlify → Deploys → the **restore target** from the run summary (or the previous deploy) → **Publish deploy** | No | None (to be confirmed) |
| Netlify UI unavailable | From the maintainer's machine: `netlify api restoreSiteDeploy --data '{"site_id":"<id>","deploy_id":"<restore target>"}'` | No | None |
| A bad commit must not be deployed again | Revert it on `main`; the next run deploys the revert | Yes | 15 |

Restoring is manual on purpose: an automatic restore would be a production change nobody decided on. A restore never changes Supabase.

## Verification

After a release, verify:

### 1. GitHub Release

- [ ] Release created at https://github.com/Hack23/riksdagsmonitor/releases
- [ ] All artifacts uploaded
- [ ] Release notes generated
- [ ] Attestations available

### 2. Production (Netlify, after the deploy of the release commit)

- [ ] The `deploy-netlify.yml` run for the commit succeeded, with both probes green
- [ ] Visit https://riksdagsmonitor.netlify.app
- [ ] Verify application loads
- [ ] Check version in footer or version.txt
- [ ] Test key functionality

### 3. Documentation

- [ ] Visit https://riksdagsmonitor.netlify.app/docs/
- [ ] Check API documentation
- [ ] Review coverage report
- [ ] Verify E2E test reports

### 4. Attestations

```bash
# Verify build provenance
gh attestation verify riksdagsmonitor-v1.0.0.zip -R Hack23/riksdagsmonitor

# Should output: ✓ Verification succeeded!
```

## Troubleshooting

### Build Failure

**Symptom**: Prepare job fails during build or tests

**Common Causes**:
- Test failures (unit or E2E)
- Build errors (Vite)
- Missing dependencies

**Solution**:
1. Review workflow logs
2. Fix failing tests or build errors
3. Test locally: `npm run build && npm test && npm run e2e`
4. Re-trigger release

### Attestation Generation Failure

**Symptom**: Build job fails during attestation generation

**Common Causes**:
- Missing OIDC permissions
- Artifact not found
- SBOM generation failure

**Solution**:
1. Verify `id-token: write` and `attestations: write` permissions
2. Check artifact was uploaded correctly
3. Review SBOM action logs

### Netlify Deploy Failure

**Symptom**: A `deploy-netlify.yml` run fails (GitHub emails the maintainer)

| Failed step | Meaning | What to do |
|---|---|---|
| Check the tests passed on this commit | The unit tests failed or ran over 45 minutes on that commit | Fix on `main`; the next merge deploys |
| Verify build artifacts / Mermaid runtime | The build output is incomplete | Fix the build; nothing was uploaded |
| Download site | The build expired (the deploy was run again later than 3 days after it) | Re-run the workflow |
| Check the Netlify token | The token expired or was revoked | [Token renewal](#token-renewal), then re-run |
| Upload a draft deploy | Netlify refused the upload (for example credits used up). "Project not found" can also mean that a host the CLI needs is blocked | Check Netlify → Usage and the log. Search the log for `domain not allowed`, and add the host by name if it is Netlify's own |
| Probe the draft | The draft does not serve the Mermaid runtime | Nothing was published; investigate the build |
| Publish the draft / Verify the published deploy | Publishing failed or production serves another deploy | Check Netlify → Deploys; restore the restore target if needed |
| Probe production | Production does not serve the Mermaid runtime | [Rollback](#rollback) to the restore target |

A run that ends as **Superseded** is not a failure: a newer commit is on `main`, and its own run deploys it.

### Documentation Not Generated

**Symptom**: docs/ directory empty or incomplete

**Common Causes**:
- JSDoc generation failed
- Coverage report not created
- Test reports missing

**Solution**:
1. Review prepare job logs
2. Check for errors in documentation generation steps
3. Verify all scripts in package.json are correct

### Release Notes Not Generated

**Symptom**: Release notes are empty or incorrect

**Common Causes**:
- .github/release-drafter.yml misconfigured
- Labels missing on PRs
- Release Drafter action failed

**Solution**:
1. Verify .github/release-drafter.yml exists
2. Check PR labels match release-drafter.yml categories
3. Review Release Drafter action logs

## Best Practices

### Before Release

1. ✅ Ensure all tests pass locally
2. ✅ Review CHANGELOG or recent PRs
3. ✅ Update version in package.json (if manual release)
4. ✅ Tag commit with descriptive message
5. ✅ Notify team of upcoming release

### After Release

1. ✅ Once the Netlify deploy of the release commit has succeeded, verify https://riksdagsmonitor.netlify.app
2. ✅ Test key functionality
3. ✅ Review documentation
4. ✅ Announce release to stakeholders
5. ✅ Monitor for issues

### Security Checklist

- [ ] All GitHub Actions pinned to SHA
- [ ] Harden-runner enabled
- [ ] Netlify token only in the `production` environment, 90-day expiry, renewal date recorded
- [ ] Least privilege permissions
- [ ] Attestations generated and verifiable
- [ ] SBOM included
- [ ] CodeQL scanning passed
- [ ] Dependency scanning passed
- [ ] Secret scanning passed

## References

- [SLSA Framework](https://slsa.dev/)
- [SPDX Specification](https://spdx.dev/)
- [GitHub Attestations](https://docs.github.com/en/actions/security-guides/using-artifact-attestations-to-establish-provenance-for-builds)
- [Release Drafter](https://github.com/release-drafter/release-drafter)
- [Semantic Versioning](https://semver.org/)

---

**Maintained by**: Hack23 AB  
**License**: Apache License 2.0  
**Support**: https://github.com/Hack23/riksdagsmonitor/issues

---

## 🔗 Hack23 Ecosystem

<table>
<tr>
  <th width="33%">🌐 Platforms</th>
  <th width="33%">📦 Open-Source Projects</th>
  <th width="33%">🛡️ Governance &amp; Standards</th>
</tr>
<tr>
<td valign="top">
🗳️ <a href="https://riksdagsmonitor.netlify.app">Riksdagsmonitor</a> — Swedish Parliament intelligence<br>
🇪🇺 <a href="https://www.euparliamentmonitor.com">EU Parliament Monitor</a> — European coverage<br>
🕵️ <a href="https://www.hack23.com/cia">Citizen Intelligence Agency</a> — political-data engine<br>
🌐 <a href="https://www.hack23.com">Hack23 AB</a> — corporate site<br>
📰 <a href="https://hack23.com/blog.html">Hack23 Blog</a> — engineering &amp; policy<br>
💼 <a href="https://www.linkedin.com/company/hack23/">Hack23 on LinkedIn</a>
</td>
<td valign="top">
🗳️ <a href="https://github.com/Hack23/riksdagsmonitor">Hack23/riksdagsmonitor</a><br>
🕵️ <a href="https://github.com/Hack23/cia">Hack23/cia</a><br>
🇪🇺 <a href="https://github.com/Hack23/euparliamentmonitor">Hack23/euparliamentmonitor</a><br>
🔌 <a href="https://github.com/Hack23/european-parliament-mcp">Hack23/european-parliament-mcp</a><br>
✅ <a href="https://github.com/Hack23/cia-compliance-manager">Hack23/cia-compliance-manager</a><br>
🥋 <a href="https://github.com/Hack23/black-trigram">Hack23/black-trigram</a><br>
🏠 <a href="https://github.com/Hack23/homepage">Hack23/homepage</a>
</td>
<td valign="top">
🛡️ <a href="https://github.com/Hack23/ISMS-PUBLIC">Hack23 ISMS-PUBLIC</a> — public ISMS<br>
🔒 <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/Information_Security_Policy.md">Information Security Policy</a><br>
🤖 <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/AI_Policy.md">AI Policy</a><br>
🧪 <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/Secure_Development_Policy.md">Secure Development Policy</a><br>
🎯 <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/Threat_Modeling.md">Threat Modeling Policy</a><br>
⚠️ <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/Vulnerability_Management.md">Vulnerability Management</a><br>
🏷️ <a href="https://github.com/Hack23/ISMS-PUBLIC/blob/main/CLASSIFICATION.md">Classification Framework</a>
</td>
</tr>
</table>

<p align="center">
<a href="https://www.bestpractices.dev/projects/12069"><img src="https://www.bestpractices.dev/projects/12069/badge" alt="OpenSSF Best Practices"/></a>
<a href="https://scorecard.dev/viewer/?uri=github.com/Hack23/riksdagsmonitor"><img src="https://api.securityscorecards.dev/projects/github.com/Hack23/riksdagsmonitor/badge" alt="OpenSSF Scorecard"/></a>
<a href="https://github.com/Hack23/ISMS-PUBLIC"><img src="https://img.shields.io/badge/ISO_27001-2022-blue?style=flat-square&logo=iso&logoColor=white" alt="ISO 27001:2022"/></a>
<a href="https://github.com/Hack23/ISMS-PUBLIC"><img src="https://img.shields.io/badge/NIST_CSF-2.0-green?style=flat-square&logo=nist&logoColor=white" alt="NIST CSF 2.0"/></a>
<a href="https://github.com/Hack23/ISMS-PUBLIC"><img src="https://img.shields.io/badge/CIS_Controls-v8.1-orange?style=flat-square&logo=cisecurity&logoColor=white" alt="CIS Controls v8.1"/></a>
<a href="https://www.apache.org/licenses/LICENSE-2.0"><img src="https://img.shields.io/badge/License-Apache_2.0-blue?style=flat-square" alt="Apache 2.0"/></a>
</p>

<p align="center"><em>🗳️ Empower citizens · 🔍 Strengthen democratic accountability · 🕵️ Illuminate the political process</em></p>

<p align="center"><sub>© 2008–2026 <a href="https://www.hack23.com">Hack23 AB</a> (Org.nr 559534-7807) · Maintainer: <a href="https://www.linkedin.com/in/jamessorling/">James Pether Sörling, CISSP CISM</a></sub></p>
