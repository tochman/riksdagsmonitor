# Code Summary: U8 u8-members-area

U8 adds the members' area and the reader's personal-data requests.

- **Private members' files:** voting histories, the member index and the committee forecasts live in a private Supabase Storage bucket, `members`. Only the service role can read or write it, and none of it is ever on S3 or CloudFront.
- **Access check on every request:** the `members-file` and `members-briefings` Edge Functions read U1's session cookies and U6's `isActive` before anything else. The answers are:
  - no session: 401 `signed_out`;
  - an ended session: 401 `session_expired`;
  - a lapsed subscription: 403 `subscription_ended`;
  - an active subscriber: 200, `private, no-store`, with `nosniff`.
- **Nightly members' files:** a GitHub Actions job runs at 04:30 UTC.
  - For each member seated now, it reads every vote of the term from the Riksdag open-data `voteringlista` API and builds the voting history.
  - It also builds the member index and the committee forecasts (U3's `forecastReportWeek`).
  - Each file is uploaded only when it is complete. A member whose votes cannot be read keeps yesterday's file, and the job exits 2 and names them.
- **Members' pages:** `/members/` (the hub), `/members/voting-history/`, `/members/forecasts/`, `/members/briefings/`, `/members/saved-searches/` and `/sign-in/`.
  - They are static shells, `noindex` and kept out of the sitemap.
  - The content area stays hidden until the API answers 200. Otherwise the page shows the sign-in, session-ended or renew notice.
  - The voting history search is an ARIA combobox with a list.
- **Your data:** the account page gets two controls.
  - "Download my data" saves `riksdagsmonitor-data.json`.
  - "Delete my account" opens a native dialog where the reader types DELETE. The server cancels Stripe first, then deletes the account and its members' files, and clears the session cookies.

Plan Steps 1–19 are done.

## Files

New:
- **Migration:** `supabase/migrations/20261206000002_members_store.sql`. It creates the private bucket with one policy, `members_service_role_only`.
- **Shared code, runtime-neutral, under `supabase/functions/_shared/`:**
  - `members/gate.ts`: the session and subscription check, the error codes, and the private, no-store headers.
  - `members/paths.ts`: the path allow-list.
  - `members/storage.ts`: the Storage adapter (`download`, `upload`, `removeAccountFiles`) and the briefing reader on U7's PostgREST client.
  - `members/handlers.ts`: the `members-file` and `members-briefings` handlers.
  - `privacy/store.ts`: one read per account table, plus the auth admin delete.
  - `privacy/export.ts`: `buildExport` and `handleAccountExport`.
  - `privacy/delete.ts`: `deleteAccount` and `handleAccountDelete`.
- **Edge Functions (Deno glue):** `supabase/functions/{members-file,members-briefings,account-export,account-delete}/index.ts`.
- **Job:** `scripts/build-members-content.ts` (shim) with `scripts/build-members-content/`:
  - `riksdag-votes.ts`: paced, one retry, paged;
  - `histories.ts`, `forecasts.ts`, `upload.ts`, `index.ts` and `cli.ts`.
- **Workflow:** `.github/workflows/nightly-members-content.yml`.
  - Actions are pinned to SHAs already used in the repo.
  - `step-security/harden-runner` runs first with egress blocked except GitHub, npm, Node.js, `data.riksdagen.se` and `*.supabase.co`.
  - It has `contents: read` and uses only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- **Browser:** `src/browser/members/{gate,hub,voting-history,forecasts,briefings,saved-searches}.ts` and `src/browser/sign-in/sign-in.ts`.
- **Page generators:** `scripts/generate-content-pages/{members,sign-in}.ts`. Generated pages: `members/index.html`, `members/{voting-history,forecasts,briefings,saved-searches}/index.html` and `sign-in/index.html`.
- **Tests:**
  - `tests/supabase/migrations/members-store.test.ts`;
  - `tests/supabase/members/{gate,paths,handlers}.test.ts` and `tests/supabase/privacy/{export,delete}.test.ts`;
  - `tests/scripts/build-members-content/{riksdag-votes,histories,forecasts,upload}.test.ts`;
  - `tests/members/{gate,voting-history,forecasts,saved-searches}.test.ts`, `tests/sign-in/sign-in.test.ts` and `tests/billing/account-privacy.test.ts`;
  - `tests/workflows/members-workflow.test.ts`;
  - `tests/fixtures/members/` and `cypress/e2e/members.cy.js`.

Changed:
- **Shared billing code:** `supabase/functions/_shared/billing/stripe.ts` gains `cancelSubscription` on `StripePort` (`DELETE /v1/subscriptions/:id`). A 404 or a 400 `resource_missing` counts as already canceled.
- **Supabase config:** `supabase/config.toml` gets the four function entries and the secret names, without values.
- **Account page:** `src/browser/billing/account.ts` gains `initAccountPrivacy`, and `scripts/generate-content-pages/account.ts` gains the "Your data" section. `account/index.html` is regenerated.
- **Lazy loaders:** `src/browser/main.ts` gets six new entries.
- **Generator wiring:** `scripts/generate-content-pages/{cli,index}.ts`.
- **Build config:** `vite.config.js` adds `members` and `sign-in` to the `public-pages` set. The `scripts/sitemap-xml/render/sitemap.ts` comment notes that both stay out of the sitemap.
- **Styles:** `.rm-members-*`, `.rm-billing-dialog`, `.rm-billing-privacy` and `.rm-button--secondary` in `styles/foundation/pages.css`, using tokens only.
- **Texts:** the 14 locale files (`members.*`, `signIn.*`, `privacy.account.*`) and `i18n/text-rules.json`, which gets the new sentence-case keys, the checked namespaces, and `DELETE` as an allowed capitalised word.
- **Existing tests:** a `cancelSubscription` fake in `tests/supabase/billing/handlers.test.ts`, plus additions to `tests/supabase/billing/stripe.test.ts`, `tests/vite-config-page-sets.test.ts` and `tests/generate-sitemap.test.ts`.
- **Docs:** `ARCHITECTURE.md` gets "Members' Area Pattern", `SECURITY_ARCHITECTURE.md` gets "2.5.2 Members' Area Access Gate and Personal Data Requests" (added, nothing removed) and `TRANSLATION_GUIDE.md` gets a section on the members' area, sign-in and your-data texts.

## Key decisions

- **Supabase Storage, not a CloudFront edge function:** this settles the open assumption in `unit-of-work.md` and needs no new AWS resources or infrastructure as code.
- **Reuse, not copies:** the code reuses U1's cookies and `clearSessionCookies`, U6's `resolveSession`, `isActive`, `StripePort` and `hasAllowedOrigin`, and U7's PostgREST client and `briefing_issues`. The browser reuses U6's `showNotice`, `signInHref`, `requestSignInLink` and `formatDate`.
- **Whole files:** members' files are read whole, not streamed, because `HttpResult` carries a string body. The largest file, one member's term of votes, is small.
- **Delete order:** deletion cancels Stripe first and stops with 503 if Stripe fails, so a reader is never left paying for a deleted account. The cascade on `auth.users` removes the subscription, saved searches, digests and deliveries.
- **Saved-searches gate:** U7's API answers every refusal with the same 401, so that page runs the check through `members-briefings` first to get the right notice.
- **No plurals:** counts are written as "label: {{count}}", so none of the 14 languages needs plural forms.
- **Forecast mapping:** `receivedOn` is `public_date`. A matter counts as reported on `created_date` when `decision_type` is `acklamation` or `röstning`, and open otherwise. Open matters are listed only for the current term.
- **Seat date:** it is `first_assignment_date` when that falls after the term start.

## Test results (targeted, as the person asked)

TDD Red, then Green, for each layer:

| Step | Red | Green |
|---|---|---|
| 3–4 Migration | 4 of 4 failed (migration missing) | 22 passed (all migration tests) |
| 6–7 Storage, privacy store, Stripe cancel | 29 failed (exports missing); the 8 existing Stripe tests passed | 99 passed (with U6 billing) |
| 9–10 Gate, paths, votes client, histories, forecasts, export, delete | 32 failed, and `forecasts.test.ts` failed to load; 8 store tests passed | 65 passed |
| 12–13 Handlers, Edge Functions, job, CLI | 30 new failed (`handleMembersFile`, `handleMembersBriefings`, `handleAccountExport`, `handleAccountDelete`, `buildMembersContent`, `toFile`, `runBuildMembersContentCli` missing) | 95 passed; 167 with U6 billing |
| 15–16 Front end | 38 failed (exports missing; the generated pages missing). The 4 workflow contract tests and the sitemap test passed at once, because Step 13 had already written the workflow and the pages were not in the sitemap | 121 passed (with `browser-i18n`, `interface-text-records`, the page-set and sitemap tests) |

- **Unit command:** `npx vitest run tests/members tests/sign-in tests/billing tests/workflows tests/supabase tests/scripts/build-members-content tests/vite-config-page-sets.test.ts tests/generate-sitemap.test.ts tests/browser-i18n.test.ts tests/design-foundation`. 59 files and 552 tests pass, U8's and the touched existing suites together.
- **Type checks:** tsc is clean for `tsconfig.browser.json` and `tsconfig.scripts.json`.
- **Lint:** eslint is clean on all touched paths. The refactor step removed three `no-useless-assignment` findings and an `eslint-disable`.
- **Text check:** `check-interface-text` passes.
- **HTMLHint:** clean on the six new pages and the account page.
- **Cypress:** `members.cy.js` passes 5 of 5, including axe, after a bundle-only `npx vite build`.
- **Full suite:** not run. It runs once near the end of the intent.

## Deviations from the plan

- **Edits outside the plan's file list:**
  - `src/browser/main.ts` gets lazy-loader entries for the six new pages;
  - `tests/supabase/billing/handlers.test.ts` gets a `cancelSubscription` fake for the widened `StripePort`.
- **Briefing reader:** it lives in `members/storage.ts`, next to the Storage adapter.
- **Security header:** U1 has no shared security-header set, so members' answers add `X-Content-Type-Options: nosniff` themselves.
- **After deletion:** the "Your account has been deleted" notice shows on the account page itself, with a link to the homepage, instead of a redirect to a notice on the homepage. That would have meant changing homepage code outside this unit.
- **Briefings tests:** the hub and briefings page tests live in `tests/members/gate.test.ts`; the plan listed no separate files for them.
- **Signal events:** `signal_events` has no account id, so the data download always holds an empty `signalEvents` list, with a note saying why.
- **Generator side effects:** running `scripts/generate-content-pages.ts` also rewrote `privacy.html`, `privacy_sv.html`, `subscribe/index.html` (timestamps only) and `open-data/index.html` (it is post-processed later in the prebuild). Those four files were restored by hand to their committed content. Only `account/index.html` and the new pages remain changed.
- **Egress allowlist:** it includes `*.supabase.co:443`. A custom Supabase domain would need adding.

## Maintainer setup before launch (outside the repo)

1. **Storage bucket check:** apply the migration (`supabase db push` or the dashboard). In Supabase, open Storage and confirm the bucket `members` exists, is marked **private** (not public), and has only the `members_service_role_only` policy. Try `https://<project>.supabase.co/storage/v1/object/public/members/forecasts.json` in a browser: it must not return the file.
2. **Edge Functions:** deploy `members-file`, `members-briefings`, `account-export` and `account-delete`. Their secrets are already set for U1 and U6: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_ORIGIN`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`. Route `/api/members-file`, `/api/members-briefings`, `/api/account-export` and `/api/account-delete` like the other `/api/*` functions.
3. **GitHub secrets** (repository level): `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, if U7 has not added them already. The nightly job uses no other secret.
4. **First manual run:** dispatch `nightly-members-content.yml` from the Actions tab.
   - The run should exit 0. Its log lists the members it handled; exit 2 names any members that failed.
   - In Storage, check that `members/forecasts.json`, `members/voting-history/index.json` and one `voting-history/<id>.json` exist.
   - Signed in with an active test subscription, open `/members/voting-history/` and `/members/forecasts/`. Signed out, the same pages must show only the sign-in notice.
5. **Deletion check:** with a test account and a Stripe test-mode subscription, use "Delete my account". Then confirm that the subscription is canceled in Stripe, the user is gone from Supabase Auth, and its saved searches are gone.

## Open points

- **Translations:** the 12 `members.*`, `signIn.*` and `privacy.account.*` translations other than English and Swedish are AI drafts awaiting a native check (`TRANSLATION_GUIDE.md`).
- **Riksdag API load:** the first run makes one or more requests for each of the 349 members, at most four a second, so it takes a few minutes. Later runs fetch the same amount; there is no incremental fetch.
- **Committee names:** the forecasts show committee codes (for example `FIU`). Translated committee names would be a later improvement.
- **Unrelated changes in the tree:** `cypress/fixtures/csv-contracts.json` and the `news/` and `analysis/` files were already modified before this unit and were left as they were.
