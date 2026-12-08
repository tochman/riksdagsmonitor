## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T09:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | supabase/functions/_shared/briefings/store.ts > listActiveSubscribers; supabase/functions/_shared/briefings/publish.ts > publishBriefing | On a re-run the recipients are chosen with the subscription state as it is now, checked against the original publish time (status in active/trialing/past_due and period end after publishedAt). Someone who subscribed after the issue was published passes that check and gets the old briefing on the re-run. AC8.5.2 and the plan say only subscribers active at publish time get it. The first run is correct. | Make a re-run retry only accounts that had a delivery row from the first run (failed), or accounts whose subscription row was created before publishedAt. Add a test where an account subscribes after publish and a re-run sends nothing to it. | New |
| R-02 | Minor | supabase/functions/_shared/notify/resend.ts > attempt | A 429 (Resend rate limit) is treated as a final rejection and is not retried. The 600 ms pause makes it unlikely, but a burst limit change or a shared key would turn a transient limit into failed deliveries. The briefing re-run recovers; the nightly alert waits a day. | Retry 429 once, honouring Retry-After if present, or document the choice. | New |
| R-03 | Minor | supabase/functions/_shared/alerts/handlers.ts > checkAccess | A lapsed owner gets 403 on DELETE, so cannot remove saved searches. They get no alerts, so there is no email risk, but U8's list page cannot offer removal to them. | Allow DELETE (and GET) for signed-in lapsed accounts, or state in U8's design that deletion needs an active subscription. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u7-email-and-alerts/code-generation/code-summary.md > Weekly briefing | The summary says the briefing is emailed "in their language". The code (publish.ts, templates/briefing.ts) and the plan send English with a link to the Swedish version. | Correct the sentence in the summary. | New |
| R-05 | Minor | .github/workflows/nightly-alerts.yml > Download the published search index | Deviation 6 is sound. The deployed index is the one whose URLs are live, and `curl --fail --retry 3` stops the job loudly on a 404 or outage before any send. A stale index is not detected, though: production only changes on a manual deploy, so the "within 24 hours" claim in the header and AC holds only as long as deploys keep up. Nothing is lost, because the window only moves on a sent digest. The egress rule allows only riksdagsmonitor.com, so a SITE_ORIGIN on another host (for example www) would be blocked. | Say in the workflow comment that alerts follow the last deploy, and note that SITE_ORIGIN must be the riksdagsmonitor.com host. | New |
| R-06 | Minor | supabase/functions/_shared/alerts/store.ts > createSavedSearchStore.save | The 25-search limit is checked by a count and then an insert, so two concurrent POSTs can exceed it by one. | Accept and note it, or enforce the limit with a database trigger. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| vitest (the 8 targeted paths) | PASS: 15 files, 105 tests | Matches the summary. |
| tsc -p tsconfig.scripts.json --noEmit | PASS: no output | Clean. |
| grep for `any` in the U7 code | none found | Meets the no-`any` rule. |
| `alerts` key in the locale files | present in all 14 files under src/browser/i18n/locales | 14 locales covered. |
| traceability.json paths | all repo paths exist | Targets are real files. |

**Checks that held**
- **saved-searches:** the Origin check runs on POST and DELETE; the session and the active check run first. A foreign or malformed id answers 404 through an owner-scoped delete.
- **Emails:** values are escaped (`escapeHtml`, https-only links, one-line subjects). Logs, deliveries and signals carry account ids only, and `safeReason` strips addresses.
- **Workflows:** the Actions are pinned by SHA, harden-runner comes first with egress block, permissions are `contents: read`, and the `briefing` environment is used.
- **Service role key:** it is read only by the jobs and the Edge Function. Reading it in the Edge Function follows U1 and U6 and is behind RLS with no grants.
- **Digests:** one per search per day, through the claim row, so a same-day re-run sends nothing. Lapsed owners are filtered with `isActive`. Deleted searches return the FK violation and are skipped. A failed send leaves the window where it was.
- **Retry rules:** one retry on a 5xx, a network error or a timeout, with an Idempotency-Key. 4xx is not retried. A 2xx without an id is not retried.
- **Exit codes:** 0, 2 and 1 are consistent in both jobs.

**Deviations 1 to 7**
1. The PostgREST client lives in alerts/store.ts. Fine.
2. `resolveSession` is exported from billing/handlers.ts. A small, justified reuse.
3. The parity check is now a prefix check. Fine.
4. `normaliseQuery` is mirrored for Deno. Acceptable, with a parity test.
5. The fixture and the test layout. Fine.
6. The nightly job downloads the live index. Sound; see the minor finding above.
7. The egress allowlist contains `*.supabase.co`. Fine.

### Summary

The unit is implementable and well tested: the targeted tests and tsc pass, and the security and workflow checks hold. One Major remains. A briefing re-run can email a subscriber who joined after publication, against AC8.5.2. Because Major findings number two or fewer and there is no Critical finding, the verdict is READY. Fix the Major before approval if possible.
