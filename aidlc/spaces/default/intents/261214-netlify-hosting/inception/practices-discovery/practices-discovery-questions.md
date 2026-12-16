# Practices Discovery Questions: Netlify hosting (US-0906)

The practices you affirmed on 2026-12-04 still hold. These questions cover only what the move to Netlify leaves open. Each question has suggested options; write the letter of your choice after `[Answer]:`, or `X` with your own words.

## Q1. [Release engineer] Where does the live site run when this is done, and what happens to the AWS setup?

The site runs on `riksdagsmonitor.com` through Hack23's AWS account today, and `CNAME` still names that domain.

- A. Netlify becomes production on riksdagsmonitor.com (DNS moved to Netlify); `deploy-s3.yml` is retired, and the GitHub Pages mirror stays as the backup
- B. Netlify first on a Netlify subdomain (for example `riksdagsmonitor.netlify.app`); AWS stays production until the domain moves in a later story
- C. Netlify production on a new domain of the maintainer's; AWS and riksdagsmonitor.com are left to Hack23
- X. Other (please specify)

[Answer]: B

## Q2. [Release engineer] How should a merge to `main` reach the site, and how is production approved?

The team wants each merge on a test address first, with production only after the maintainer approves (affirmed 2026-12-04). A Netlify deploy can serve as that test address. Each automatic deploy costs a build of more than 15 minutes.

- A. Each merge to `main` deploys to a Netlify test address automatically; the maintainer promotes that same deploy to production through a GitHub environment that needs the maintainer's approval
- B. No automatic deploy yet: the maintainer dispatches the Netlify production deploy by hand, as with `deploy-s3.yml` today; staging stays with US-0905
- C. Each merge to `main` deploys straight to production
- X. Other (please specify)

[Answer]: A

## Q3. [Release engineer] Which pull requests get a preview address?

A preview needs the full build and the Netlify token; pull requests from bots (Dependabot) or forks get no secrets.

- A. Every pull request from a branch in this repository; none for Dependabot or forks
- B. Only when the maintainer adds a label (for example `preview`)
- C. No previews for now; the merge deploy (Q2) is enough
- X. Other (please specify)

[Answer]: A

## Q4. [Release engineer] Where are the Netlify and Supabase credentials kept, and who deploys the Supabase side?

Netlify's command-line tool uses an access token (the OIDC rule covers AWS only). No workflow deploys the Supabase functions or migrations today, and the Supabase project does not exist yet.

- A. Netlify token and site id as secrets of a GitHub `production` environment that needs the maintainer's approval; Supabase functions, migrations and secrets deployed by the maintainer with the Supabase CLI, never by a workflow or an agent
- B. Netlify token and site id as plain repository secrets; Supabase deployed by the maintainer by hand
- C. Netlify secrets in an approved environment, and a separate maintainer-dispatched workflow deploys the Supabase functions and migrations (Supabase secrets still set by the maintainer)
- X. Other (please specify)

[Answer]: A

## Q5. [Release engineer] After a deploy, what proves the site works, and how do we roll back?

Today a failed Mermaid probe fails the deploy, and rollback is a redeploy from a good commit. Netlify can restore an earlier deploy instantly, but that does not undo Supabase changes.

- A. Probe the deploy address for the Mermaid runtime and the start page, plus `/api/ops-health` once Supabase is live; a failed probe fails the job. Rollback: restore the previous Netlify deploy; Supabase changes are kept backward-compatible so the site can roll back on its own
- B. Same probes; rollback by re-running the deploy workflow from a known-good commit (as today), with a Netlify restore only as the fast path
- C. Mermaid probe only, as today; rollback by a Netlify restore
- X. Other (please specify)

[Answer]: C

## Q6. [Maintainer] Do the Hack23 change rules still apply now that the repository and hosting are on your own accounts?

They are hard rules today: change classes (Normal, Standard, Emergency), the CEO's approval for agent and MCP configuration, and human review with DCO sign-off for AI-assisted code.

- A. Yes, unchanged; this Netlify work is a Normal change that the maintainer approves
- B. Human review and DCO stay; the Hack23 change classes and the CEO's approval no longer apply to this repository
- C. Yes, unchanged, and adding a deploy workflow also needs the CEO's approval
- X. Other (please specify)

[Answer]: A

## Q7. [Quality engineer] How do we test the new deploy workflow and `netlify.toml` test-first?

Workflows are already tested as YAML contracts (`tests/workflows/`).

- A. Write failing contract tests first for the deploy workflow (SHA pins, harden-runner first, least-privilege permissions, exact secret set, triggers, the upload command with no build on Netlify) and for `netlify.toml` (headers, publish directory, `/api/*` rule), then write the files
- B. Contract tests for the workflow only; `netlify.toml` is checked by the post-deploy probe
- C. No new tests; the first real deploy is the test
- X. Other (please specify)

[Answer]: C

## Q8. [Quality engineer] No new tests for the deploy files: an exception to test-first, or a change to it?

Your team practice (affirmed 2026-12-04) is to write a failing test first for every change. In Q7 you chose no new tests for the deploy workflow and `netlify.toml`. Which do you mean?

- A. An exception for deploy and hosting configuration only (workflows, `netlify.toml`); test-first stays for code
- B. An exception for this piece of work only; test-first stays the rule
- C. Test-first no longer applies in general
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Q1: Netlify starts on a Netlify subdomain; AWS stays production on riksdagsmonitor.com until the domain moves in a later story
- Q2: each merge to `main` deploys to a Netlify test address; the maintainer promotes that same deploy to production through a GitHub environment that needs the maintainer's approval
- Q3: every pull request from a branch in this repository gets a preview address; none for Dependabot or forks
- Q4: the Netlify token and site id are secrets of a GitHub `production` environment that needs the maintainer's approval; the maintainer deploys the Supabase functions, migrations and secrets with the Supabase CLI, never a workflow or an agent
- Q5: smoke check is the Mermaid probe only, as today; rollback is restoring an earlier Netlify deploy
- Q6: the Hack23 change rules apply unchanged; this Netlify work is a Normal change that the maintainer approves
- Q7 and Q8: no new tests for the deploy workflow and `netlify.toml`, as an exception for this piece of work only; test-first (TDD) stays the team rule

- Looks correct
- Request changes

[Answer]: Looks correct
