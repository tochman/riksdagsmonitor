# Code Summary: U6 u6-subscriber-gate

U6 builds the subscriber gate for the 10 subscriber dashboards (US1.8 gate part, ADR-002, ADR-006). It is built and tested against fixture pages. No dashboard page, no `scripts/build-dashboard-pages.py`, no server code and no `src/browser/members/gate.ts` changed. U5 wires the gate into the real pages.

## Files

**New**

- `src/browser/dashboards/access-policy.ts`: `DashboardTier`, `DashboardAccess`, the frozen `DASHBOARD_ACCESS` list (4 free, 10 subscribers), `NON_DASHBOARD_CONTRACT_SLUGS` (`cia-hub`), `accessOf`, `tierOf` (throws naming an unknown slug), `freeDashboards`.
- `src/browser/members/access.ts`: `AccessResult`, `accessFromStatus` (pure mapping), `readAccess` (5-minute `sessionStorage` cache under `rm.access.v1` in front of `fetchStatus`), `clearAccessCache`, `ACCESS_CACHE_KEY`, `ACCESS_CACHE_TTL_MS`.
- `src/browser/dashboards/gate.ts`: `GateState`, `GateOutcome`, `GATE_RETURN_QUERY`, `initDashboardGate(root, { access?, fetchFn?, mount, language?, location? })`.
- Tests: `tests/public-pages/dashboard-access-policy.test.ts` (6), `members-access.test.ts` (8), `dashboard-gate.test.ts` (8 `it`s, 9 cases), `dashboard-gate-texts.test.ts` (4), `dashboard-gate-page.test.ts` (5).
- Fixtures: `tests/fixtures/public-pages/gate/subscriber-dashboard.html`, `free-dashboard.html`.

**Changed**

- `src/browser/frame/session-state.ts`: `initSessionState` calls `clearAccessCache()` when the session check answers a plain `signedIn: false` (Step 6, as the person decided on 2026-12-07). A failed check keeps the cache.
- `tests/design-foundation/session-state.test.ts`: 2 new tests for that.
- `src/browser/i18n/locales/*.json` (14 files): a new top-level `dashboardGate` object only (14 keys: `checking`, `title`, `sentence`, `subscribe`, `signIn`, `whatYouGet`, `freeLead`, `freeNames.{attendance,closeVotes,governmentAlignment,committeeWorkload}`, `ended`, `renew`, `unavailable`). The texts other than English are AI-drafted.
- `styles/foundation/pages.css`: a new `.rm-gate*` block at the end, tokens only.

## Sign-out (Step 1 and Step 6)

The browser code has no sign-out handler. Sign-out exists only on the server: `POST /api/auth-sign-out` (`supabase/functions/auth-sign-out/index.ts`, with `handleSignOut` in `supabase/functions/_shared/accounts/handlers.ts`). No page has a sign-out control. The person chose option (b): the frame's session check runs on every page, and it clears the access cache when it finds the visitor signed out. This covers signing out in this tab and in another tab, from the next page load on.

## Key decisions

- **`subscribed` follows the server's `active` flag.** The server's `isActive` (`supabase/functions/_shared/billing/status.ts`) counts `active`, `trialing` and `past_due` while the paid period runs. The plan's Sources line said "active and trialing", which leaves out `past_due` inside its period. The mapping is: signed in and `active: true` gives `subscribed`; status `null` gives `no-subscription`; any other status gives `ended`. The gate and the members' area therefore agree. A test covers `past_due` inside the period. The coordinator accepted this.
- **The cache holds `{ result, at }` only.** A malformed value, an unknown result, a non-number timestamp, a future timestamp or an entry 5 minutes old or older is discarded. `unavailable` is never cached. Storage errors (blocked or full) fall back to asking the server.
- **The gate parts are named data attributes.** The page provides, inside `[data-rm-gate="<slug>"]` (class `rm-gate`): `[data-rm-gate-heading]` (`h1`, `tabindex="-1"`), `[data-rm-gate-status]`, `[data-rm-gate-notice]`, `[data-rm-gate-sign-in]`, `[data-rm-gate-dashboard]` and `[data-rm-gate-free]`. Only the heading, the summary and the "what you get" block are visible in the HTML (ADR-006). A missing part throws, naming it, so a page built wrong fails loudly. U5 must produce this markup. The fixture shows it.
- **Returning from sign-in.** Sign in goes to `signInHref('<path>?rm-gate=signed-in')`. The server's `safeReturnPath` and the sign-in page's `safeReturnTo` both keep the query. When the gate sees that query and mounts the dashboard, it focuses the heading (accessibility checklist).
- **Notices.** They reuse `showNotice`/`hideNotice` from `billing/api.ts`. The gate adds the live-region role (`status` for info, `alert` for errors), a decorative icon (`aria-hidden`) and, for "For subscribers", the bold title and the primary Subscribe button (`rm-button`). `lang` and `dir` on the status line, the notice, the Sign in line and the free-dashboards line follow the interface language. The free dashboard names are joined with `Intl.ListFormat` in that language.
- **`data-testid`s.** `dashboard-gate-subscribe-link`, `dashboard-gate-sign-in-link`, `dashboard-gate-renew-link`, `dashboard-gate-free-link` (the last on all four links).
- **Each access entry carries its `containerId`.** It is the id `main.ts` mounts the dashboard into, and the parity test against `LAZY_DASHBOARDS` uses it.
- **Error notice style.** It uses `--rm-color-error` for the rule and icon and `--rm-color-error-ground` for the background, as the interaction spec asks (red rule on a pale red ground). The text stays `--rm-color-ink`.
- **Step 11.** The TS duplication with the members' area was already handled: the gate reuses the shared `showNotice`/`hideNotice` helpers, and gate-internal duplication was folded into `clearGateNotice` and `isReturnFromSignIn`. The CSS is kept separate from `.rm-members-notice`: merging the selectors would edit U8's block, and the gate notice differs (grid with an icon, error ground).

## Test results

Unit-scoped command (in `unit-test-instructions.md`, now including `tests/design-foundation/session-state.test.ts`).

| Step | Run | Result |
|---|---|---|
| 2 | baseline, 3 regression files | 108 passed |
| 3 Red | access list | 6 failed, 108 passed (114). On the first run 2 tests passed because the list was still empty, so both now also check that the list is not empty |
| 4 Green | | 114 passed |
| 5 Red | access and cache | 8 failed, 114 passed (122) |
| 6 Green (access.ts) | | 122 passed |
| 6 Red (frame clears cache) | with session-state tests | 1 failed, 135 passed (136). The "keeps the cache" test already passed, as expected |
| 6 Green, 7 Refactor | | 136 passed |
| 8 Red | gate states | 8 failed, 137 passed (145). The ADR-006 HTML check passed, because it checks the fixture from Step 1 |
| 9 Red | gate texts | 12 failed, 137 passed (149). The banned-words test first passed with no texts, so it now also checks that the texts exist |
| 10 Green, 11 Refactor | | 149 passed |
| 12 Red | fixture-page integration | 3 failed, 151 passed (154). Finding: the gate had no way to take a `BillingFetch` and used the global `fetch`. The 503 and free-page tests passed by accident, because the global mock answers as "unavailable" |
| 12 Green | `fetchFn` option added to the gate | 154 passed |
| final | 9 files | 154 passed (154) |

`tests/setup.ts` replaces `sessionStorage` with a no-op mock for every test. The cache tests put in an in-memory `Storage` with `vi.stubGlobal` and remove it after each test.

**Step 13:**
- `npx tsx scripts/check-interface-text.ts`: "Interface texts: build checks passed".
- `npx tsc --noEmit -p tsconfig.browser.json`: clean.
- ESLint on every new and changed TS file: clean.
- `npx vite build`: succeeded.
- `npx knip`: lists none of U6's modules. `members/access.ts` is now imported by the frame, and Knip did not flag `gate.ts` or `access-policy.ts`. Its other findings are not U6's.

**Not run, as the brief says:** the full suite, coverage and Cypress. The rendered gate states at 360 and 1600 px in both themes come with U5 and U9.

## Deviations

- Step 6 now also changes `src/browser/frame/session-state.ts` and its test file, by the person's decision (option b). Both are in the plan's file list.
- `initDashboardGate` takes an optional `fetchFn`, as well as `access`, `mount`, `language` and `location`. Step 12 needed it so the integration test could run the whole path with a stubbed `BillingFetch`.
- `dashboard-gate.test.ts` has 9 cases from 8 `it`s, because signed-out and no-subscription share one `it.each`.
- `dashboardGate.*` keys are not added to `i18n/text-rules.json`, so the sentence-case, jargon and release approval checks do not cover them yet. Parity is checked. Adding them, and recording copy approvals, is the maintainer's release step.
