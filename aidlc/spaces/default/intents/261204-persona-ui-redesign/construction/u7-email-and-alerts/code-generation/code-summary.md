# Code Summary: U7 u7-email-and-alerts

U7 adds email for subscribers through Resend.

- **Saved searches:** a "Save this search" button under the homepage search. Signed in and active, it saves the query with the alert language (`sv` from a Swedish page, `en` from any other) and confirms with a link to the saved searches in the members' area. Signed out, a "Subscribers can get alerts for this search" link to Subscribe shows instead; lapsed, a renew message. The limit is 25 searches per account.
- **Nightly alerts:** a GitHub Actions job at 05:00 UTC matches every saved search against the deployed search index and sends at most one digest email per saved search per day, naming up to 20 new items. Lapsed accounts and deleted searches get nothing.
- **Weekly briefing:** the maintainer dispatches a job with a bilingual Markdown file and an ISO week. Behind the `briefing` environment's approval, it stores the issue once, records the subscribers active at publication as recipients, and emails each of them the briefing in English, with a link to the Swedish version on the site.
- **Delivery log:** every send attempt goes into `email_deliveries` with the account, status, error code and a reason scrubbed of email addresses. Failed briefing sends exit with code 2. A re-run sends only to recorded recipients whose delivery is still `failed` or `pending`, never to someone who subscribed after publication.

Plan Steps 1–19 are done.

## Files

New:
- **Migration:** `supabase/migrations/20261206000001_email_alerts.sql`. It creates `saved_searches`, `alert_digests` (one per search per UTC day), `briefing_issues` (one per week, with `recipients_recorded_at`) and `email_deliveries` (one per issue and account, `pending` until sent). All have row-level security, no grants to `anon` or `authenticated`, and a cascade from `auth.users`. The `signal_events.kind` check gains `email` and `alert`.
- **Notifier:** `supabase/functions/_shared/notify/`:
  - `resend.ts`: Resend over `fetch` with a 10 s timeout, one retry on a 5xx, network error or timeout, one retry on a 429 after its `Retry-After` (at most 10 s), an `Idempotency-Key`, and `safeReason` scrubbing addresses;
  - `notifier.ts`: looks up the recipient through Supabase Auth admin, sends, logs the delivery and records the signal;
  - `escape.ts` and `templates/alert-digest.ts`, `templates/briefing.ts`: HTML and text emails in English and Swedish, every value escaped, links only to `https:` addresses, a small Markdown subset for the briefing body.
- **Alerts:** `supabase/functions/_shared/alerts/`:
  - `store.ts`: a PostgREST client over `fetch`, plus the saved-search and alert stores;
  - `digest.ts`: matching with U3's `matchQuery` and planning digests;
  - `handlers.ts`: the `saved-searches` GET, POST and DELETE handler.
- **Briefings:** `supabase/functions/_shared/briefings/` with `parse.ts` (front matter `title_en`/`title_sv`, `<!-- en -->`/`<!-- sv -->` sections, ISO week check), `store.ts` and `publish.ts`.
- **Edge Function:** `supabase/functions/saved-searches/index.ts` (Deno glue).
- **Jobs:** `scripts/send-alerts.ts` with `scripts/send-alerts/` (`index.ts`, `cli.ts`), and `scripts/publish-briefing.ts` with `scripts/publish-briefing/` (`index.ts`, `cli.ts`), following the shim-to-folder pattern.
- **Workflows:** `.github/workflows/nightly-alerts.yml` and `.github/workflows/publish-briefing.yml`. Actions are pinned to the SHAs already used in the repo, `step-security/harden-runner` runs first with egress blocked except for Supabase, Resend and the site, `permissions: contents: read`, and only five secrets are used.
- **Browser:** `src/browser/home/save-search.ts`.
- **Tests:** `tests/supabase/migrations/email-alerts.test.ts`, `tests/supabase/notify/`, `tests/supabase/alerts/`, `tests/supabase/briefings/`, `tests/scripts/send-alerts.test.ts`, `tests/scripts/publish-briefing.test.ts`, `tests/home/save-search.test.ts`, `tests/workflows/email-workflows.test.ts`, `tests/fixtures/email-alerts/search-index.json` and `cypress/e2e/save-search.cy.js`.

Changed:
- `supabase/functions/_shared/ops/signals.ts` (`email`, `alert` kinds) and `supabase/config.toml` (the `saved-searches` entry and the secret names, without values).
- `supabase/functions/_shared/billing/handlers.ts`: `resolveSession` and `SessionState` exported for reuse.
- `src/browser/home/search.ts`: a `saveSearch` option and one `initSaveSearch` call.
- The 14 locale files (`alerts.*`) and `i18n/text-rules.json`.
- `tests/supabase/migrations/billing.test.ts`: the signal-kind parity check is now a prefix check.
- `ARCHITECTURE.md` ("Email Pattern") and `TRANSLATION_GUIDE.md` ("Alert texts").

## Key decisions

- **Ports and fakes:** the shared code is runtime-neutral and talks to Resend, Supabase Auth and PostgREST through ports, so it runs on Deno in the Edge Function and on Node in the jobs, and the tests use fakes.
- **No new dependency:** `@supabase/supabase-js` is not installed, so the jobs use a small PostgREST client over `fetch`.
- **New-item rule:** an item is new when it was published on or after the UTC day of the search's last match and was not already sent. The window moves on only when a digest is sent, so a failed send is retried the next night.
- **Claim, then send:** a digest row is claimed before the send (unique per search per day), so a re-run on the same day never sends twice. The Resend idempotency key is `alert/<digest id>` or `briefing/<issue id>/<account id>`.
- **Sending pace:** sends pause 600 ms apart to stay inside Resend's rate limit.
- **Only active subscribers:** saving, alerts and the briefing all use U6's `isActive`.
- **Briefing recipients are fixed at the first run:** before any send, the first run writes a `pending` delivery for every subscriber active at publication (one insert statement), then sets the issue's `recipients_recorded_at`. Re-runs email only those rows that are `failed` or `pending`. The `subscriptions` table knows when a subscription ends but not when it began, so checking "active at publication" again on a re-run would wrongly include people who subscribed afterwards. If a run stops between creating the issue and recording the recipients, the next run records them and logs `briefing_recipients_recorded_late`.
- **No address in logs:** deliveries, signals and job logs carry account ids only.

## Test results (targeted, as the person asked)

TDD Red, then Green, for each layer:

| Step | Red | Green |
|---|---|---|
| 3–4 Migration and signals | 6 of 6 failed (tables missing) | 37 passed (with U1 and U6 migration and signal tests) |
| 6–7 Notifier | 21 of 21 failed (exports missing) | 21 passed |
| 9–10 Templates, digest, stores | 25 of 25 failed | 46 passed |
| 12–13 Handlers, briefings, jobs | 29 new failed (5 earlier store tests still passed) | 115 passed (with U6 billing handlers) |
| 15–16 Front end | 8 of 12 failed (`save-search.test.ts`); the 4 workflow contract tests passed at once, because Step 13 had already written the workflows | 19 passed (with U4's `home-search.test.ts`) |
| Review fixes (briefing re-run recipients, Resend 429) | 11 failed, among them "a new subscriber after publish gets nothing on a re-run" | 30 passed (`publish.test.ts`, `resend.test.ts`, `email-alerts.test.ts`) |

- **Unit command:** `npx vitest run tests/supabase/migrations tests/supabase/notify tests/supabase/alerts tests/supabase/briefings tests/scripts/send-alerts.test.ts tests/scripts/publish-briefing.test.ts tests/home/save-search.test.ts tests/workflows/email-workflows.test.ts`: 15 files, 112 tests pass after the review fixes (100 of them U7's, 12 the earlier migration tests).
- **Touched existing tests:** `tests/supabase/ops`, `tests/supabase/billing` and `tests/public-pages/home-search.test.ts`: 8 files, 100 tests pass.
- **Type checks:** tsc is clean for browser and scripts.
- **Lint:** eslint is clean on all touched paths.
- **Text check:** `check-interface-text` passes.
- **Cypress:** `save-search.cy.js` passes 3 of 3, including axe (after a bundle-only `npx vite build`).
- **Full suite:** not run. It runs once near the end of the intent.

## Deviations from the plan

- **PostgREST client:** it lives in `alerts/store.ts`; the plan named no file for it.
- **`resolveSession`:** exported from U6's `billing/handlers.ts` so `saved-searches` reuses it. This is a small edit to a file outside the plan's list.
- **Parity check:** `billing.test.ts` now checks that the migration's kinds start with U6's list, since U7 adds two.
- **`normaliseQuery`:** Deno cannot import the browser `search.ts`, so the handler mirrors U3's `normaliseText`, with a parity test.
- **Test layout:** the test fixture `tests/fixtures/email-alerts/search-index.json` was added, and the briefing store tests live in `publish.test.ts`.
- **Search index:** it is not committed, so the nightly job downloads `${SITE_ORIGIN}/data/search-index.json` from the deployed site.
- **Egress allowlist:** it includes `*.supabase.co:443`. A custom Supabase domain would need adding.

## Maintainer setup before launch (outside the repo)

1. **Resend domain:** add and verify the sending domain in Resend. Publish its DNS records: the SPF `TXT` record, the DKIM `CNAME`/`TXT` records Resend gives, and a DMARC record (at least `p=none` to start).
2. **Sender address:** choose the `EMAIL_FROM` address on that verified domain, for example `Riksdagsmonitor <briefings@your-domain>`, and make sure replies go somewhere read.
3. **GitHub secrets** (repository or environment): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM` and `SITE_ORIGIN`. No other secrets are used.
4. **Environment protection:** create the `briefing` environment in the repository settings with the maintainer as required reviewer, and put the secrets that `publish-briefing.yml` needs in it (or keep them at repository level).
5. **Deploy:** apply the migration, deploy the `saved-searches` function (its secrets are U1's and U6's, already set) and route `/api/saved-searches` like the other `/api/*` functions.
6. **First runs:** dispatch `nightly-alerts.yml` by hand once and check the job log and `email_deliveries`. Publish a first briefing to a test account before announcing it.

## Open points

- **Members' area (U8):** AC8.5.1 ("appears in the members' area"), AC8.12.1 ("appears in my saved searches") and AC8.12.2 ("marked as new") need U8's pages to display them. U7 stores the issues, the saved searches and their new-item ids, and the `saved-searches` GET returns them; the confirmation link points to `/members/saved-searches/`.
- **Late index entries:** an item that reaches the search index more than a day after its own publication date is not alerted.
- **Translations:** the 12 `alerts.*` translations other than English and Swedish are AI drafts awaiting a native check (`TRANSLATION_GUIDE.md`).
- **Unrelated change in the tree:** `cypress/fixtures/csv-contracts.json` has a new `generatedAt` from 2026-12-05. It predates this unit and was left as it was.
