# Requirements Analysis Questions: Netlify hosting (US-0906)

The story (US-0906 in `docs/features/epic-09-release-and-deployment.md`) and the practices you approved settle most of this. These questions cover what is still open. Write the letter of your choice after `[Answer]:`, or `X` with your own words.

## Q1. [Maintainer] Is the Supabase side part of this piece of work?

The story's acceptance criteria include `/api/*` forwarding with working sign-in, billing, the members area and saved searches. Your Supabase account has no riksdagsmonitor project yet, and only you deploy to Supabase.

- A. Yes: you create the Supabase project (migrations, functions, secrets) during this work, and the `/api/*` criteria are completed and checked here
- B. No: this work delivers the Netlify site, the deploy workflow and a ready `/api/*` rule; the `/api/*` criteria are finished in a follow-up once the project exists
- C. Partly: the `/api/*` rule and the Supabase address/cookie settings are prepared here, and you switch them on yourself when the project exists, without a new piece of work
- X. Other (please specify)

[Answer]: A

## Q2. [Release engineer] Which Netlify plan and production address?

The site is 237 MB in 1,870 files. Netlify's CLI uploads only the files that changed, but every merge deploy and preview still counts against the plan's limits (bandwidth and deploy storage; build minutes do not apply, since nothing is built on Netlify). The practices say the site starts on a Netlify subdomain.

- A. Free plan, production at `riksdagsmonitor.netlify.app` (or the nearest free name)
- B. Pro plan, production at `riksdagsmonitor.netlify.app` (or the nearest free name)
- C. Free plan, and you will tell me the subdomain name
- X. Other (please specify)

[Answer]: X. we already use riksdagsmonitor.netlify.app

## Q3. [Release engineer] Merge deploys and previews would wait for your approval: how should they get the Netlify token?

The practices put the Netlify token in a GitHub `production` environment that needs your approval. Merge deploys to the test address and pull request previews need the same token, so as decided, every merge and every preview would stop and wait for you. (A Netlify access token works for the whole account, so splitting it does not limit what it can do; the approval is what protects production.)

- A. Two GitHub environments: `preview` with no approval, used by merge deploys and previews, and `production` with your approval, used only to promote a deploy to production; both hold the token
- B. Keep the token only in `production`: every merge deploy and preview waits for your approval
- C. Token as a plain repository secret for merge deploys and previews; only the promotion step runs in the approved `production` environment
- X. Other (please specify)

[Answer]: B

## Q4. [Release engineer] How is "promote the same deploy to production" done?

The practices say production gets the exact deploy that was on the test address, with no rebuild.

- A. Each merge uploads a draft deploy with its own address; promotion publishes that same Netlify deploy (by its deploy id) to production, so the files are identical byte for byte
- B. Each merge uploads to a fixed test address (a Netlify branch alias such as `test--<site>.netlify.app`); promotion uploads the same build output from the same workflow run again with `--prod`
- X. Other (please specify)

[Answer]: A

## Q5. [Developer] Should sign-in work on test and preview addresses?

The Supabase functions accept one site address (`SITE_ORIGIN`), and the auth redirect address is fixed in `supabase/config.toml`. Every Netlify preview and draft deploy has its own address, so as the code stands, sign-in, billing and the members area only work on the production address. Elsewhere the page shows the signed-out header (it fails safe).

- A. Only on the production address; test and preview addresses show the public site signed out, which is enough to check pages
- B. Also on the test address (one fixed test address with its own Supabase settings); previews stay signed out
- C. On every preview too (the functions would need to accept all of this site's Netlify addresses: a code change)
- X. Other (please specify)

[Answer]: A

## Q6. [Release engineer] What happens to `netlify.toml`'s build command and to Netlify's own builds?

The story says nothing is built on Netlify. `netlify.toml` still has a `[build]` command that copies the S3 build steps, and if the repository were linked to Netlify, Netlify would try to build on every push.

- A. Remove the build command (keep `publish`, headers and the `/api/*` rule), and the site is created without linking the repository, so Netlify never builds
- B. Keep the build command as documentation, and stop builds in the Netlify site settings
- X. Other (please specify)

[Answer]: B

## Q7. [Release engineer] With the token only in `production` (Q3) and promotion as a separate step (Q4), each merge would ask for your approval twice. Is that what you want?

The merge deploy job needs the token, so it waits for your approval before it uploads the draft deploy. Promoting that draft to production needs the token too, so it waits again.

- A. Yes: approve once to upload the draft to its test address, then again to publish it to production
- B. One approval: the merge job builds and stops before uploading; when you approve, it uploads the draft, runs the Mermaid probe on the draft address, and publishes it to production only if the probe passes
- C. One approval: the merge job builds and waits; when you approve, it uploads straight to production, with no draft step
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the requirements artifact?

- Q1: the Supabase side is part of this work; you create the Supabase project (migrations, functions, secrets) yourself, and the `/api/*` criteria (sign-in, billing, members area, saved searches) are completed and checked here
- Q2: production is the existing Netlify site, `riksdagsmonitor.netlify.app`
- Q3: the Netlify token stays only in the approved GitHub `production` environment, so every deploy, pull request previews included, waits for your approval
- Q4: production gets the exact draft deploy that was checked: the draft is published by its Netlify deploy id, with no rebuild and no second upload
- Q5: sign-in, billing and the members area work only on the production address; drafts and previews show the public site signed out
- Q6: `netlify.toml` keeps its build command as documentation, and builds are stopped in the Netlify site settings
- Q7: one approval per merge: the job builds, waits for you, uploads the draft, runs the Mermaid probe on the draft address, and publishes the draft to production only if the probe passes

- Looks correct
- Request changes

[Answer]: Looks correct
