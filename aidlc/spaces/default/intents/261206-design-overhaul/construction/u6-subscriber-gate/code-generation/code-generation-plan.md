# Code Generation Plan: U6 u6-subscriber-gate

U6 builds the subscriber gate for the 10 subscriber dashboards, as decided in ADR-002 and drawn in `A-Dashboard-Gated`:
- `DashboardAccessPolicy`: one typed list of which dashboards are free and which are for subscribers
- `accessFromStatus`: maps the existing subscription-status answer to a typed access result, with a 5-minute cache
- `DashboardGate`: the checking, subscribed, "For subscribers", "subscription ended" and "unavailable" states, mounting the dashboard only for subscribers
- the new gate texts in all 14 languages

It is built and tested against a fixture page. U5 (a later batch) wires it into the real dashboard pages, so U6 changes no dashboard page and not `scripts/build-dashboard-pages.py`. It implements the gate part of US1.8 and ADR-002, and keeps FR5 (behaviour unchanged elsewhere).

## Summary

- Builds: the dashboard access list, the subscription-status mapping with its 5-minute cache, and the dashboard gate with its five states and notices
- Touches: new `src/browser/dashboards/access-policy.ts`, `src/browser/members/access.ts`, `src/browser/dashboards/gate.ts`; the sign-out path; `dashboardGate.*` texts in the 14 locale files; notice styles in `styles/foundation/pages.css`
- Tests: about 25 Vitest tests in 4 new files under `tests/public-pages/`, including a fixture-page integration test of every gate state

## Sources

- `inception/units-generation/unit-of-work.md` (U6), `unit-of-work-dependency.md` (why U5 depends on U6), `inception/domain-design/components.md` (DashboardAccessPolicy, DashboardGate, MembersAccess), `decisions.md` (ADR-002, ADR-005, ADR-006)
- `inception/user-stories/stories.md` (US1.8), `inception/requirements-analysis/requirements.md` (FR5, NFR2, NFR3)
- `inception/refined-mockups/mockups.md` (the free and subscriber split), `interaction-spec.md` (gate states, notices), `accessibility-checklist.md` (notices, focus after sign-in), `canvas/A-Dashboard-Gated.dc.html`, `canvas/A-Account-States.dc.html`
- Checked in the repo on 2026-12-07:
  - `src/browser/billing/api.ts`: `fetchStatus(fetchFn): Promise<StatusView>` never throws. `StatusView` is `unavailable`, `signed_out` (a 200 with `signedIn: false`, not a 401), or `signed_in` with `status` (a Stripe status or null), `active` and `message`. The module also has `signInHref(returnTo)`, `SUBSCRIBE_PATH`, `showNotice` and `hideNotice`.
  - The server (`supabase/functions/_shared/billing/status.ts`) treats `active` and `trialing` as active. There is no status cache anywhere in the browser code today.
  - `src/browser/members/gate.ts` guards the members' area only (`requestMembers`, `[data-rm-members-*]`), with the `members.gate.*` texts. U6 does not change it.
  - `src/browser/cia/csv-contracts.ts` uses the dashboard slugs parties, coalitions, committees, election-cycle, seasonal-patterns, pre-election, anomaly-detection, ministers, risk and `cia-hub` (the hub's own data). No tier exists anywhere in code.
  - Dashboard sections carry `data-rm-dashboard="<slug>"`; the 14 slugs are parties, coalitions, committees, ministers, election-cycle, pre-election, seasonal-patterns, anomaly-detection, risk, politician, attendance, close-votes, government-alignment, committee-workload. `src/browser/main.ts` `LAZY_DASHBOARDS` loads each dashboard by container id.
  - Locales: one i18next namespace with top-level objects in `src/browser/i18n/locales/<lang>.json`; parity is checked by `scripts/check-interface-text.ts` and by per-feature key tests, as in `tests/members/gate.test.ts`.
  - Tests inject a `vi.fn<BillingFetch>` stub (`stubFetch` in `tests/members/gate.test.ts`); there is no global fetch mock. Notice styles exist: `.rm-billing-notice` and `.rm-members-notice` with `[data-rm-tone="error"]`.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "ui-redesign",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:8881cef9d907535b69d07e1244178735de65e8f7b5b5bdf50524c61df93b497f",
  "contract_sha256": "sha256:3b0594cd6fad421606d97048383c3514c1ee924cc2a09aed0c9f679da1259214"
}
```

Layers that do not apply to U6: data model and API (the server and `GET /api/subscription-status` are unchanged). U6's testable layers are data access (the status mapping and its cache in front of `fetchStatus`), business logic (the access list and the gate's state machine) and frontend behaviour (the gate on a fixture page).

## Steps

- [x] **Step 1. Structure.** Create the three module files with their `@module` headers and exported types only: `DashboardTier`, `DashboardAccess` and `DASHBOARD_ACCESS` in `src/browser/dashboards/access-policy.ts`; `AccessResult` (`subscribed`, `no-subscription`, `ended`, `signed-out`, `unavailable`) in `src/browser/members/access.ts`; `GateState` in `src/browser/dashboards/gate.ts`. Find the existing sign-out handler and note it in `code-summary.md`. Add the fixture page `tests/fixtures/public-pages/gate/subscriber-dashboard.html` (name, summary, "what you get", a gate mount point and a dashboard container) and `free-dashboard.html`.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/members/gate.test.ts tests/cia-csv-contracts.test.ts tests/billing/account.test.ts` runs green today, and record the unit-scoped command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: access list and parity (ADR-002).** New `tests/public-pages/dashboard-access-policy.test.ts`, 6 tests:
  - the list has exactly 14 dashboards: 4 free (attendance, close-votes, government-alignment, committee-workload) and 10 for subscribers (parties, coalitions, committees, ministers, politician, election-cycle, pre-election, seasonal-patterns, anomaly-detection, risk)
  - `tierOf(slug)` returns the tier, and throws naming the slug for an unknown one
  - parity: every dashboard slug in `csv-contracts.ts` exists in the list, except the slugs in the module's named `NON_DASHBOARD_CONTRACT_SLUGS` (`cia-hub`)
  - every slug in the list matches a `LAZY_DASHBOARDS` dashboard in `src/browser/main.ts`
  - the list names no data file and no CSV path
  - the list is frozen, so code cannot change a tier at runtime
- [x] **Step 4. Business logic, Green: access list.** Implement `src/browser/dashboards/access-policy.ts`.
- [x] **Step 5. Data access, Red: `accessFromStatus` and the cache (ADR-002).** New `tests/public-pages/members-access.test.ts`, 8 tests with a stubbed `BillingFetch` and fake timers:
  - `active` and `trialing` map to `subscribed`
  - signed in with status `null` maps to `no-subscription`
  - signed in with any other status (`past_due` after the period, `canceled`, `unpaid`) maps to `ended`
  - `signed_out` maps to `signed-out`, and `unavailable` (network error or 503) maps to `unavailable`
  - a second call within 5 minutes reads `sessionStorage` key `rm.access.v1` and makes no request
  - after 5 minutes the cache is ignored and the status is fetched again
  - the cached value holds only the result and a timestamp, never a token or e-mail; a malformed cached value is discarded
  - `unavailable` is never cached, and signing out in this tab clears the key
- [x] **Step 6. Data access, Green: `accessFromStatus` and the cache.** Implement `src/browser/members/access.ts` on top of `fetchStatus`. The browser has no sign-out handler (Step 1 found sign-out only on the server), so, as the person decided on 2026-12-07, call `clearAccessCache()` from the frame's session check (`initSessionState` in `src/browser/frame/session-state.ts`) whenever it finds the visitor signed out, with a test for it. Errors surface as `unavailable`, never silently as `signed-out`.
- [x] **Step 7. Data access, Refactor.** Re-run Steps 3–6 tests.
- [x] **Step 8. Business logic, Red: gate states and notices (US1.8, interaction spec).** New `tests/public-pages/dashboard-gate.test.ts`, 8 tests on the fixture pages with happy-dom and an injected access function:
  - while checking, a `role="status"` line says "Checking your subscription…" and the dashboard container stays empty and hidden
  - `subscribed` mounts the dashboard (the injected mount function is called once) and removes the notice
  - `signed-out` and `no-subscription` show the "For subscribers" info notice with Subscribe (primary) and Sign in, then the links to the 4 free dashboards; Sign in goes to `signInHref` with this dashboard as the return path
  - `ended` shows the "subscription ended" notice with "Renew your subscription" linking to `/subscribe/`
  - `unavailable` shows the error notice (`role="alert"`), and the page's name, summary and "what you get" stay visible
  - on a free dashboard the gate does nothing and the access function is never called
  - the page's name, summary and "what you get" are in the HTML before the gate runs (ADR-006)
  - after returning from sign-in, focus moves to the dashboard heading once it mounts
- [x] **Step 9. Business logic, Red: gate texts (NFR3).** New `tests/public-pages/dashboard-gate-texts.test.ts`, 4 tests:
  - every `dashboardGate.*` key exists and is non-empty in all 14 locale files
  - the English texts match the board's wording
  - no gate text claims exclusive, private or subscriber-only data (ADR-002): a check for the words "exclusive", "private data" and "only subscribers can see the data" in English and Swedish
  - Arabic and Hebrew texts are present, and the notice sets `dir` from the interface language
- [x] **Step 10. Business logic, Green: gate and texts.** Implement `src/browser/dashboards/gate.ts` (`initDashboardGate(root, { access, mount })`), reusing `showNotice`/`hideNotice` and `signInHref`. Add the `dashboardGate.*` texts (checking, the "For subscribers" title and sentence, Subscribe, Sign in, what you get, free dashboards, ended, renew, unavailable) to the 14 locale files, AI-drafted. Add `data-testid` to the Subscribe, Sign in, Renew and free-dashboard links. Style the gate notice with the existing notice rules plus a small `.rm-gate*` block in `styles/foundation/pages.css`, tokens only.
- [x] **Step 11. Business logic, Refactor.** Remove duplication between the gate and the members' area notices only where it needs no change to `src/browser/members/gate.ts`. Re-run Steps 3–10 tests.
- [x] **Step 12. Frontend behaviour, Red then Green: fixture-page integration.** New `tests/public-pages/dashboard-gate-page.test.ts`, 5 tests, loading the fixture page into happy-dom with a stubbed `BillingFetch` (not an injected access function), so the whole path runs: `fetchStatus` → `accessFromStatus` → cache → gate:
  - an active subscriber sees the mounted dashboard
  - a signed-out visitor sees the "For subscribers" notice
  - a second gated page within 5 minutes makes no second request
  - a 503 shows the error notice and keeps the page usable
  - a free fixture page makes no request at all

  Record the failing run, then fix only what it finds in U6's modules. The rendered checks at 360 and 1600 px in both themes come with U5, which puts the gate on the real pages, and with U9's conformance suite (gate states at 360 and 1600 px).
- [x] **Step 13. Build configuration.** Confirm `npx tsx scripts/check-interface-text.ts` passes with the new texts, `npx tsc --noEmit -p tsconfig.browser.json` is clean, and `npx vite build` succeeds. The new modules are not yet imported by any page, so Knip may list them as unused until U5 wires them; record that in `code-summary.md`.
- [x] **Step 14. Documentation and traceability.** `@module` headers on the three new modules saying it is a product gate, not data protection. Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story or decision | Steps |
|---|---|
| US1.8 (gate part) | 1, 8, 10, 12 |
| ADR-002 access list and parity | 3, 4 |
| ADR-002 status mapping and cache | 5, 6, 12 |
| ADR-006 pages stay indexable | 8 |
| NFR3 texts in 14 languages | 9, 10, 13 |

## Files this unit changes

- **Changed:**
  - `src/browser/frame/session-state.ts` (one call to clear the access cache when the session check finds the visitor signed out)
  - `src/browser/i18n/locales/*.json` (14 files, new `dashboardGate.*` keys only)
  - `styles/foundation/pages.css` (a new `.rm-gate*` block only)
- **New:**
  - `src/browser/dashboards/access-policy.ts`, `src/browser/dashboards/gate.ts`, `src/browser/members/access.ts`
  - `tests/public-pages/dashboard-access-policy.test.ts`, `members-access.test.ts`, `dashboard-gate.test.ts`, `dashboard-gate-texts.test.ts`, `dashboard-gate-page.test.ts`
  - `tests/fixtures/public-pages/gate/subscriber-dashboard.html`, `free-dashboard.html`
- **No new Markdown files.** No dashboard page, no `scripts/build-dashboard-pages.py`, no server code and no `src/browser/members/gate.ts` change.

## Risks

- **Merge conflicts with the other units of the batch.** The 14 locale files and `pages.css` are shared with U3, U4, U7 and U8. U6 adds a new top-level `dashboardGate` key and a new `.rm-gate*` block, so the edits stay apart.
- **Unused modules until U5.** Nothing loads the gate until U5 wires it into the 10 pages. The tests cover it now; Knip's report is recorded, not silenced.
- **Staleness.** Up to 5 minutes of staleness after cancelling in another tab is accepted (ADR-002), because the gate guards no data.
- **Status values.** The mapping relies on the server's status names; the tests use the exact values from `status.ts`.
