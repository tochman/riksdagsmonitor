# Test Results: 261204-persona-ui-redesign (run 1, 2026-12-06)

**Result: failed.** NFR2 (Lighthouse mobile performance at least 90) is Not Met on three dashboard pages. Every command passed. The failure ladder's rung 3 fired: Construction autonomy is granted, an impact-estimated fix exists, and this is loop-back 1 of 3.

## Build

| Command | Exit | Evidence |
|---|---|---|
| `npm run build` (prebuild, `vite build`, postbuild) | 0 | `builds/bt/build.log` |

## Unit and integration tests

| Command | Exit | Result | Evidence |
|---|---|---|---|
| `npm run test:coverage` (full suite, project coverage config) | 0 | 352 files passed and 1 skipped; 5,928 tests passed and 1 skipped | `builds/bt/coverage.log`, `builds/coverage/coverage-summary.json` |

- **Coverage (full suite):** statements 89.13%, branches 79.62%, functions 92.29%, lines 90.74%. The floor is 80 / 70 / 70 / 80, and Vitest enforced it.
- **Per-unit Vitest commands:** each unit's command in `unit-test-instructions.md` (U1–U8) selects a subset of the files in this full-suite run, and that run passed every file. To save time, as the person asked (run the full suite once near the end), they were not run again one by one. Each unit's commands also passed at its own sign-off check during Code Generation, recorded in the checkpoint proofs under `.aidlc-construction-checkpoints/`.

## Real-browser tests

| Command | Exit | Result | Evidence |
|---|---|---|---|
| `npx start-server-and-test 'npx vite preview --port 4173 --strictPort' http://localhost:4173 'npx cypress run --config video=false'` | 0 | 26 specs, 815 of 815 tests passed. Browser: Electron 146 (Chromium), headless | `builds/bt/cypress.log` |

This run includes every per-unit Cypress spec (`frame`, `click-paths`, `public-pages`, `homepage`, `news-page`, the dashboard specs, `subscribe`, `save-search`, `members`) and the axe checks in `accessibility.cy.js`.

## Other checks

| Command | Exit | Result |
|---|---|---|
| `npx tsc -p tsconfig.browser.json --noEmit` | 0 | clean |
| `npx tsc -p tsconfig.scripts.json --noEmit` | 0 | clean |
| `npx eslint .` | 0 | 0 errors, 1 warning (an unused `eslint-disable` directive) |
| `npm run htmlhint` | 0 | 1,053 files, no errors |
| `npx tsx scripts/check-interface-text.ts` | 0 | clean |

Evidence: `builds/bt/checks.txt`.

## Lighthouse (mobile, Lighthouse 12, headless Chromium against `vite preview`)

| Page | Performance | Accessibility |
|---|---|---|
| `/` | 95 | 100 |
| `/news/` | 94 | 100 |
| `/news/2026-04-19-deep-inspection-en.html` | 92 | 100 |
| `/learn/` | 98 | 100 |
| `/privacy.html` | 98 | 100 |
| `/dashboard/` (hub) | **78** | 100 |
| `/dashboards/parties.html` | 92 | 100 |
| `/dashboards/government-alignment.html` | 90 | 100 |
| `/dashboards/close-votes.html` | 90 | 100 |
| `/dashboards/attendance.html` | **82** | 100 |
| `/dashboards/committee-workload.html` | **53** | 100 |
| `/subscribe/` | 92 | 100 |
| `/account/` | 95 | 100 |
| `/sign-in/` | 97 | 100 |
| `/members/` | 96 | 100 |

Evidence: `builds/bt/lighthouse.txt` and `builds/bt/lh/*.json`.

**Failure details:**
- **Committee workload (53):** LCP 18.3 s, TBT 840 ms. The page downloads `cia-data/view_riksdagen_committee_decisions.csv` (2,999 KB) in the browser.
- **Attendance (82):** LCP 3.9 s. The page downloads `view_riksdagen_politician_sample.csv` (128 KB), and the LCP element (the finding heading) is drawn only after the data loads.
- **Hub (78):** FCP 3.2 s, LCP 3.3 s, TBT 350 ms. The LCP element is the hero banner image, which is loaded lazily, and d3 (94 KB) and the chart bundle (70 KB) load before the first view.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-COV-FLOOR | `vitest.config.js`, team rule | lines 80, statements 80, functions 70, branches 70 | 90.74 / 89.13 / 92.29 / 79.62 | `npm run test:coverage`, exit 0 | build-and-test | Met |
| T-COV-U1 | U1 `unit-test-instructions.md` | at least 90% lines and 80% branches on `supabase/functions/_shared/**` | 97.8% / 86.1% (29 files) | coverage summary filtered to the unit's paths | build-and-test | Met |
| T-COV-U2 | U2 instructions | at least 90 / 80 on frame, interface-text, chrome | 98.6% / 89.7% | as above | build-and-test | Met |
| T-COV-U3 | U3 instructions | at least 90 / 80 on analytics, search index | 99.1% / 91.0% | as above | build-and-test | Met |
| T-COV-U4 | U4 instructions | at least 90 / 80 on generators, home, news | 98.4% / 83.6% | as above | build-and-test | Met |
| T-COV-U5 | U5 instructions | at least 90 / 80 on dashboard framework and views | 97.0% / 83.8% | as above | build-and-test | Met |
| T-COV-U6 | U6 instructions | at least 90 / 80 on billing | 93.6% / 84.6% | as above | build-and-test | Met |
| T-COV-U7 | U7 instructions | at least 90 / 80 on notify, alerts, briefings, jobs | 94.3% / 81.2% | as above | build-and-test | Met |
| T-COV-U8 | U8 instructions | at least 90 / 80 on members, privacy, job, pages | 95.8% / 82.6% | as above | build-and-test | Met |
| T-CI | Testing Contract, "CI execution before merge" | tests run in CI before merge | — | the plan skips `ci-pipeline` (3.7) | — | N/A: the plan runs no CI Pipeline |
| NFR1 | `requirements.md` | WCAG 2.1 AA; automated accessibility tests pass | axe in Cypress passes; Lighthouse accessibility 100 on all 15 pages | `cypress.log`, `lh/*.json` (real browser) | build-and-test | Met |
| NFR2 | `requirements.md` | Lighthouse mobile performance at least 90 and accessibility at least 90 on every redesigned page; within `budget.json` | accessibility 100 everywhere; performance 78, 82 and 53 on three dashboard pages | `lighthouse.txt` | build-and-test | **Not Met** |
| NFR3 | `requirements.md` | 360–1440 px, no sideways scroll | `dashboards-no-scroll.cy.js` and frame specs pass | `cypress.log` (real browser) | build-and-test | Met |
| NFR4 | `requirements.md` | 14 languages, RTL, long labels wrap | `multi-language-sanity.cy.js`, `frame.cy.js` and the key-parity check pass | `cypress.log`, `check-interface-text` | build-and-test | Met |
| NFR5 | `requirements.md` | members' content is safe against direct requests; sessions expire; sign-out ends them | `tests/supabase/members/*`, U1 session tests and `members.cy.js` pass | full suite, `cypress.log` | build-and-test | Met |
| NFR6 | `requirements.md` | card data only at Stripe; minimal stored data; privacy page | migration tests (no card, email or body columns), export and delete tests, privacy page | full suite | build-and-test | Met |
| NFR7 | `requirements.md` | taxes correct worldwide, through the provider | checkout sends `automatic_tax` (tested); amounts per country not checkable here | `tests/supabase/billing/handlers.test.ts` | manual Stripe test-mode check by the maintainer (AC8.2.2); no later stage in this plan owns it | Unverified |
| NFR8 | `requirements.md` | free site works when the services are down; Subscribe says so | unavailable states tested in U6 and U2; `public-pages.cy.js` | full suite, `cypress.log` | build-and-test | Met |
| NFR9 | `requirements.md` | health and error-rate signals; failed payments and emails logged | `signal_events` and `ops-health` (U1), payment signals (U6), email signals (U7), all tested | full suite | build-and-test | Met |
| NFR10 | `requirements.md` | TDD, Vitest and Cypress, floor holds, three-click paths in Cypress | Red-then-Green records in every unit's `code-summary.md`; floor met; `click-paths.cy.js` passes | full suite, `cypress.log` | build-and-test | Met |
| NFR11 | `requirements.md` | Hack23 classification; maintainer review; DCO | every commit is classified Normal with `Signed-off-by`; maintainer review happens at the pull request | `git log` | maintainer review at merge (outside this plan) | Unverified |

## Loop-Back Log

### Loop-back 1 — 2026-12-06T11:45:00Z

- **Diagnosis:** NFR2 is Not Met on three U5 dashboard pages:
  - committee workload scores 53, because the browser downloads the 3 MB committee-decisions CSV;
  - attendance scores 82, because its LCP heading waits for the 128 KB politician CSV;
  - the hub scores 78, because the hero banner (its LCP image) loads lazily and d3 plus the chart bundle load before the first view.
- **Root-cause stage:** code-generation, unit `u5-dashboards`. The data-loading approach of these views and the hub's loading order were chosen in its Step 17a. The other units' pages all score at least 90.
- **Planned fix:**
  1. Extend `scripts/build-dashboard-summaries/` with a `committee-workload.csv` summary (per committee and session counts only) and an attendance summary with only the columns the view needs. Point the two views and their download links at them.
  2. Render each dashboard's finding heading as static text in the page HTML, so LCP doesn't wait for the data.
  3. On the hub, load the banner image eagerly with `fetchpriority="high"`, and lazy-load d3 and the chart bundle after the first view.
  4. Re-run Lighthouse on the three pages.
  - Targeted tests only (summaries, views, hub), test first.
- **Estimated impact:** effort about 1–2 hours of builder time plus a 15-minute rebuild. No cost, and no new dependency. Low risk: it is the same summary-CSV pattern U5 already uses for three views, and the download links keep serving the full data as CSV.
