## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T15:19:41Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | src/browser/members/access.ts > `readAccess` and `src/browser/dashboards/gate.ts` > `isReturnFromSignIn` / initDashboardGate | A `signed-out` result is cached for 5 minutes. After the visitor signs in and is sent back to `<path>?rm-gate=signed-in`, the frame's session check finds them signed in, which does not clear the cache (only `signedIn: false` does). The gate calls `readAccess`, reads the stale `signed-out` and shows the sign-in prompt again for up to 5 minutes. The same happens with a cached `no-subscription` or `ended` right after the visitor subscribes or renews, because `rm-gate=signed-in` only focuses the heading and does not bypass the cache. The tests cover cache expiry and sign-out, but no test covers the sign-in-then-return path with a warm cache. | Clear the access cache, or skip it, when the gate sees the `rm-gate=signed-in` return. Also consider not caching `signed-out`, or clearing the cache when the session check finds the visitor signed in. Add a test for sign-in-return with a cached `signed-out`. Alternatively, record the 5-minute lag as an accepted limit in the plan. | New |
| R-02 | Minor | src/browser/frame/session-state.ts > import of `../members/access.js` | The frame, which loads on every page, now imports `members/access.ts`, which imports `billing/api.js`. This adds the billing client to the shared bundle only to remove one storage key. | Move `ACCESS_CACHE_KEY` and `clearAccessCache` into a small module with no billing import, or confirm the bundle cost is acceptable. | New |
| R-03 | Minor | src/browser/dashboards/gate.ts > `initDashboardGate` and the six required `[data-rm-gate-*]` parts | The gate throws if any of the six parts is missing. U5 must produce this markup, and U5's contract lists only the fixtures. A mistake in U5 would show as a thrown error on a real dashboard page. | Record the six-part markup contract in U5's inputs or the shared contract summary. Check that the throw is caught or logged without leaving a blank dashboard. | New |
| R-04 | Minor | traceability.json (AC1.8.1 Deferred to U5); i18n/text-rules.json | The `dashboardGate.*` keys are not covered by the sentence-case, jargon and release-approval checks, and 13 translations are AI-drafted. AC1.8.1 is deferred. This is documented, but the checks do not yet guard the gate's user-facing text. | Add the keys to `text-rules.json` and record the copy approvals before release, as already noted by the builder. | New |
| R-05 | Minor | src/browser/members/access.ts > `accessFromStatus` | `subscribed` follows the server's `active` flag, which counts `past_due` inside the paid period. This differs from the plan's Sources line ("active and trialing"), but it matches the server's `isActive` rule and a test covers it. This is the right choice. | Update the plan or requirements wording so the documented rule matches the implementation. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Unit command from `unit-test-instructions.md` (9 files) | PASS: 9 files, 154 tests passed | Matches the builder's final count. The 3 regression files are green. |
| `npx vitest run tests/design-foundation tests/public-pages` | PASS: 45 files, 375 tests passed | The recorded Construction Verification Command is green. |

### Summary

The implementation is clean, the tests pass, and the claimed source paths all relate to the unit. The one issue the person should weigh is the stale-cache behaviour right after sign-in or subscribe, which can leave a just-signed-in visitor looking at the gate for up to 5 minutes. It is fixable in a few lines, or can be accepted as a known limit.
