## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T20:06:45Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u5-dashboards/code-generation/code-summary.md > Modified (texts) | The summary says the old `dashboards.*` locale keys are "left in place, unused". They are not unused: `dashboards/*.html` still carry them (for example 14 `data-i18n="dashboards.…"` attributes in `dashboards/parties.html`, and `dashboards.risk.*` in `risk.html` for titles, descriptions and chart headings). Only the banner and hero keys became unused. | Reword the claim to say only the banner and hero keys are unused, so nobody deletes keys the pages still need. | New |
| R-02 | Minor | src/browser/dashboards/stats-loader.ts; scripts/bake-stats-html.ts (header comments, about lines 29 and 46) | `initStats` is gone from `main.ts` and no page carries `data-stat-id`, so `stats-loader.ts` has no runtime caller. It survives only through tests and comments. The `bake-stats-html.ts` comments still say un-baked pages such as `dashboards/*` use it. Knip will not flag it, because every file under `src/browser` is an entry. | Record in the summary that `stats-loader.ts` is dead at runtime, and fix the stale comments or add a follow-up. | New |
| R-03 | Minor | tests/public-pages/no-board-pages.test.ts > politician page check | The `<main>` hash freeze from U8 was removed and replaced with a comment. This is disclosed and is a deliberate weakening of a guard owned by another unit. U5's container hash does not cover the new back link, gate, name or related list on that page. | Accept knowingly. Optionally re-freeze the new `<main>` hash, or cover those parts in `dashboard-pages-direction-a.test.ts`. | New |
| R-04 | Minor | cypress/support/commands.js > `cy.visitDashboard` and `cy.stubSubscriber` | The shared helper now stubs an active subscriber for every caller. The plan expected the specs that open a subscriber page to do this themselves. The gate's signed-out and fresh-after-sign-in behaviour is therefore covered only by the new `dashboards-direction-a.cy.js` and by the unit tests, not by the older specs. This is the disclosed, unplanned shared change, and it is reasonable. | Accept, or record the helper in the plan's file list so the next unit knows every `visitDashboard` caller is subscribed. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u5-dashboards/code-generation/code-summary.md > Test results, Deviations 4, 5 and 6 | These evidence gaps affect confidence in the rendered behaviour. (a) `dashboard-framework` and `all-dashboards` passed only with a scratch support file serving the repository CSVs, because `dist/cia-data` is missing (already broken before U5). (b) The Cypress spec had no honest Red, so TDD ordering was not met for the rendered layer. (c) The two normaliser scripts that Step 17 requires were not run. An in-memory check found nothing to change, but that is not the run the plan asks for. (d) `unit-test-instructions.md` says 8 tests for the dashboard pages file and 6×4×2×2 Cypress checks, while the summary says 95 tests and 6×2×2=24. | Before merge, run the data-dependent Cypress specs once after a full `npm run build`. Run the two normalisers when the working tree can take their changes. Correct the test counts in `unit-test-instructions.md`. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u5-dashboards/code-generation/traceability.json | Only AC1.8.1 and AC1.8.2 are listed. ADR-002, ADR-006, FR5.1 and the U6 fresh-check finding, which the code summary and plan map to steps, have no entries. | Add coverage entries for those IDs, pointing at the wiring, gate, members-access and pages tests. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Unit command from `unit-test-instructions.md` (13 test files) | 12 files passed, 1 failed. 464 tests passed, 1 failed: `dashboard-bundle-integrity` "dist/cia-data/ directory exists". | The single failure matches the builder's recorded baseline (a bare `vite build` leaves no `dist/cia-data`) and is not caused by U5. No U5 test fails. |
| `npx vitest run tests/design-foundation tests/public-pages` (Construction Verification Command) | 56 files passed, 548 tests passed, 0 failed. | Green. |
| Builder claims checked against the diff | Confirmed: `startDashboards` hands gated containers to the lazy loader only from the gate's `mount`, and the framework containers sit inside `[data-rm-gate-dashboard]`. `readAccess` has `fresh`. The gate passes `fresh` on `rm-gate=signed-in` and strips only that parameter, keeping the rest of the query and the hash. `initStats` and its import are removed from `main.ts`. No HTML page carries `data-stat-id`. `build-dashboard-pages` is no longer referenced outside generated coverage reports. | The wiring matches ADR-002. The 13 non-English texts could not be verified. Cypress and the full suite were not run, as the brief says. |

### Summary

The gate wiring, the fresh check after sign-in, the h1/h2 change and the generator retirement are sound and match the approved plan and the contracts. Both validation commands are green apart from the `dist/cia-data` failure that was already there. The remaining points are minor: an inaccurate "unused keys" claim, the orphaned stats loader, a weakened U8 hash guard, and evidence gaps (no honest Cypress Red, normalisers not run, data-dependent specs only checked with the CSVs served by a scratch support file).
