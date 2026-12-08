## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T10:10:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | scripts/build-members-content/riksdag-votes.ts > fetchSession | Paging stops as soon as a page holds fewer rows than the requested page size (10,000). If data.riksdagen.se caps `sz` lower than that, the first page is shorter than the requested size, the loop ends, and a truncated history is uploaded as if it were complete. This breaks the "uploaded only when complete" rule. | Stop on an empty page, or compare against the page count the API reports, instead of comparing with the requested size. Add a test where the API returns fewer rows than asked for but more pages exist. | New |
| R-02 | Minor | scripts/build-members-content/index.ts > buildMembersContent | The member index lists every seated member, even one whose history failed on a first run. The picker then offers a member whose file answers 404. | Leave out of the index any member that has no uploaded history and no earlier file, or have the page show a clear "no history yet" message on 404. | New |
| R-03 | Minor | supabase/functions/_shared/privacy/delete.ts > deleteAccount | If Stripe is cancelled and the auth user delete then fails, the account stays but its subscription is gone. The retry works, since a 404 or resource_missing counts as cancelled. This is not stated to the reader. | Add one sentence to the 503 deletion notice or the runbook saying that a retry is safe. | New |
| R-04 | Minor | .github/workflows/nightly-members-content.yml > harden-runner allowed-endpoints | `*.supabase.co:443` allows egress to every Supabase project, not just this one. The summary already records that a custom domain would need adding. | Narrow it to the project's own host once the maintainer knows it. This is a maintainer setup item. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| vitest (migrations, members, privacy, billing, build-members-content, members, sign-in, billing, members-workflow) | PASS: 28 files, 254 tests | Targeted U8 and touched U6 suites are green. |
| tsc -p tsconfig.scripts.json --noEmit | PASS: no output | Types are clean. |

**Checks that held**

- **Access control:**
  - `checkMembersAccess` runs before the path check. The answers are: no cookies, 401 `signed_out`; unusable cookies, 401 `session_expired`; lapsed subscription, 403 `subscription_ended`; auth or database down, 503.
  - Every members answer carries `private, no-store` and `nosniff`.
  - The path allow-list is exact: `forecasts.json`, `voting-history/index.json`, and `voting-history/<digits>.json`. Traversal, backslashes, encoded dots and `accounts/` all fail the patterns.
  - The migration makes the bucket private, with a service-role-only policy and a JSON-only MIME type.
- **Pages:**
  - Members pages are static shells with the content `hidden`, and they carry `noindex, nofollow`.
  - `/members/` and `/sign-in/` are not in `sitemap.xml`.
- **Account deletion:**
  - The order is Stripe cancel, then user delete, then files, then cookies cleared.
  - A Stripe failure returns 503 before anything is deleted.
  - The Origin check, then the session, then the DELETE confirmation come first.
  - A replay gets 401.
  - All four account-keyed tables (subscriptions, saved_searches, alert_digests, email_deliveries) have `on delete cascade` to `auth.users`.
- **Export:**
  - Every table is read with an `account_id` filter, and the account id column is dropped.
  - A test compares `ACCOUNT_TABLES` against the migrations, so a new table cannot be left out.
  - The empty `signalEvents` list is a correct and documented deviation, because `signal_events` has no account id.
- **Sign-in page:** `safeReturnTo` accepts only a single-slash path. It rejects `//`, backslashes and control characters, and it checks that the origin is unchanged after resolving the URL.
- **Nightly job:**
  - Requests are paced at 250 ms, with one retry on 429, 5xx or a network error.
  - A failed member keeps yesterday's file, and the job exits 2.
  - The workflow has `contents: read`, harden-runner first, SHA-pinned actions and only the two secrets.

### Summary

No Critical or Major defects. The access gate, path allow-list, private bucket, deletion order and cascade, export completeness and return-path check all hold against the code and a clean targeted run (28 files, 254 tests, tsc clean). The four Minor items are a paging stop condition that could truncate a history, a picker entry that can lead to a 404, a missing retry note on partial deletion, and a broad egress wildcard.
