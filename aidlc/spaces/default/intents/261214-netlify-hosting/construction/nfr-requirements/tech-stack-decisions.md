# Tech Stack Decisions: Netlify hosting (US-0906)

Decisions for the tools this work adds. Everything else stays as `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md` describes (Node 26, Vite 8.3.6, GitHub Actions on `ubuntu-26.04`, Supabase edge functions on Deno). The requirements are in `../../inception/requirements-analysis/requirements.md`.

| Area | Decision | Requirement |
|---|---|---|
| Hosting | Netlify, existing site `riksdagsmonitor.netlify.app`, Personal plan | FR1, Q1 |
| Build | GitHub Actions, the same steps as `deploy-s3.yml` | FR1.1, NFR8.1 |
| Upload | Netlify CLI `netlify deploy --no-build --dir dist --json`, pinned version | FR1.3, NFR1.3 |
| Publish | Netlify API "restore deploy" for the draft's id, called with the pinned CLI (`netlify api restoreSiteDeploy`) | FR1.5, NFR4.1 |
| Approval | GitHub environment `production` with the maintainer as required reviewer | FR1.2, NFR3.1 |
| Secrets | GitHub environment secrets, 90-day Netlify token | NFR2.3, NFR2.5 |
| `/api/*` | Netlify redirect rule with status 200 (proxy) to Supabase functions | FR3.2 |
| Monitoring | Run summary and GitHub's failure email only | NFR5.9 to NFR5.12, Q3 |

## Decision 1: Upload a draft, then publish the same deploy by id

**Context.** Production must serve exactly the files that were probed (NFR4), with one approval per merge (FR1), and nothing rebuilt.

**Decision.** Upload with `netlify deploy --no-build --dir dist --json` (a draft, because `--prod` is absent), read `deploy_id` and `deploy_url` from the JSON, probe `deploy_url`, then publish that deploy with the Netlify API's restore-deploy operation through the same pinned CLI (`netlify api restoreSiteDeploy --data '{"site_id":"…","deploy_id":"…"}'`), then read the site's published deploy id back and compare (NFR4.2). The exact operation name and arguments are confirmed against the pinned CLI version in the design stage; Netlify's documentation confirms that publishing an earlier deploy republishes that atomic deploy without a new one.

**Consequences.** Production gets the probed files. Restoring a deploy is also how rollback works, so one mechanism serves both. Publishing goes through an API call rather than a documented CLI flag, which is a small risk if Netlify renames the operation; the pinned CLI version contains it.

**Alternatives rejected.**
- *Upload twice, second time with `--prod`*: rebuilds nothing but uploads again, so production is not provably the probed deploy (violates NFR4).
- *`--prod` straight away, probe after*: no check before visitors see it (violates FR1.4).
- *A third-party Netlify deploy action*: one more supply-chain dependency holding the token; the CLI is Netlify's own.

## Decision 2: Build outside the approval, deploy inside it

**Context.** The approval may wait hours; the build takes over 15 minutes and must not hold the token (NFR2, NFR6).

**Decision.** A `build` job without an environment builds and uploads `dist/` as a workflow artifact (kept 1 day). A `deploy` job with `environment: production` downloads it and does upload, probe and publish.

**Consequences.** The token is never present during `npm ci` and the build, which run third-party code. The approval wait does not count toward the build timeout. A run approved after the artifact expires must be re-run.

**Alternatives rejected.**
- *One job in the environment*: the token sits in the job's environment during `npm ci` and the whole build (violates NFR2's intent).
- *Build after approval*: the maintainer waits 15+ minutes after approving to see the result.

## Decision 3: Netlify CLI installed with `npx`, exact version

**Decision.** `npx --yes netlify-cli@<exact version> …` in the deploy job (27.29.0 when written; pinned to the newest version at build time). No global install and no `package.json` dependency, so the site's own dependencies and Knip are unaffected.

**Alternatives rejected.** Adding `netlify-cli` to `devDependencies` (pulls a large tree into every install and every Dependabot cycle); an unpinned `npx netlify` (violates NFR1.3).

## Decision 4: The token lives only in the `production` environment

**Decision.** `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` are secrets of the environment `production` only (practices Q4, requirements Q3). Previews therefore also wait for approval.

**Consequences.** Every preview needs one approval; fork and Dependabot pull requests never run the deploy job.

**Alternatives rejected.** A separate `preview` environment without approval (declined in requirements Q3); repository secrets (available to every workflow and job).

## Decision 5: No new tests for the workflow and `netlify.toml`

**Decision.** A one-off exception for this piece of work (practices Q7, Q8; NFR9.1). The team's test-first rule and the workflow contract tests in `tests/workflows/` stay the practice for later work.

**Consequences.** Pinning, permissions and triggers are checked by review (NFR1, NFR2, NFR3 pass/fail checks) instead of by contract tests.

## Sources

- `../../inception/requirements-analysis/requirements.md`: FR1 to FR3, NFR1 to NFR9.
- `nfr-requirements-questions.md`: Q1, Q4.
- `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`: current stack.
- Netlify CLI deploy docs (cli.netlify.com/commands/deploy) and Netlify's "manage deploys" docs: draft deploys and publishing an earlier deploy.
