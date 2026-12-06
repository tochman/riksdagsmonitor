## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T14:30:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u5-dashboards/code-generation/traceability.json > AC1.7.1 | AC1.7.1 is Deferred: closest votes 89, attendance 83 and the hub 74 are below the target of 90. The record states this openly in code-summary.md (Open points) and no target or budget was lowered. This is an unmet acceptance criterion, not a met one. | Accept the carry-forward at the gate as an explicit decision, and keep AC1.7.1 open on US1.7 and in docs/FEATURES.md. Plan the fixes the summary names: a members summary or lazy member list for attendance, a preload for the closest-votes CSV, and decoupling the old CIA charts on the hub. | New |
| R-02 | Minor | .github/workflows/lighthouse-ci.yml > hub_url, parties_url and view_url audits | The hub (74) is now in the CI audit list while it is below target. The review did not confirm whether the workflow fails on a performance score. If it does, the hub URL breaks CI on the next run. | Confirm that the CI assertion for the hub does not fail the build. Otherwise drop the hub from the list until it passes. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u5-dashboards/code-generation/code-summary.md > Test results | The full suite was last run before Step 17a. A later run had one failure, which was fixed and passes in the targeted run only. | Run the full suite once at the end of the intent, as planned. The result must be green before merge. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u5-dashboards/code-generation/code-summary.md > Open points (Text) | The 12 non-English locales carry AI-drafted text for the new keys, with no native check. All 14 locale files do carry the keys. | Record native review as follow-up work. Not blocking. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u5-dashboards/code-generation/code-summary.md > Step 17b, Lighthouse 12 mobile table (attendance row) | Attendance reaches 90/100 and the summary itself reports 88-90 over six runs. That is exactly the NFR2 floor, with no margin, and its LCP element is still the data-dependent figure text. The scores come from local runs and I did not re-run them, because builds were out of scope for this review. | Re-check attendance in the Build and Test Lighthouse run and the lighthouse-ci URL list (Step 18). If it fails there, make the lead line or heading the largest element, or lower the figure's paint cost. | New |
| R-06 | Minor | src/browser/dashboard-framework/render.ts > adoptHeading | The static h1 loses its `data-i18n` key once the framework adopts it. If the language changes at runtime, the heading will not retranslate, and the framework's own text handling has to cover it. Initial load is covered by tests. | Add a render or Cypress test that switches language after load and checks that the finding and the lead follow it. If that is out of scope, note it as a known limitation in code-summary.md. | New |
| R-07 | Minor | src/browser/i18n/locales/*.json > dashboardViews.*.lead (12 non-en/sv locales) | The new lead texts are AI drafts. The summary records them as remaining on the native-check list, and `keysVersion` includes them. This is acceptable for the 14-locale rule, but still open. | Keep the native-check follow-up tracked. No code change needed. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261204-persona-ui-redesign/construction/u5-dashboards/code-generation/code-generation-plan.md > Step 17b | The plan says "per committee and session". The implementation summarises per committee and year, which matches the view's year periods. The summary records the deviation, but the plan text was not amended. | Amend the plan line to say "year". | New |

> R-01 Not re-checked this round

> R-02 Not re-checked this round

> R-03 Not re-checked this round

> R-04 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run` on the dashboard-summaries, dashboard-views, dashboard-framework, dashboard-pages, cia-dashboard-entry-contract, dashboard-bundle-integrity and tests/cia paths | 29 files, 654 tests passed | The touched suites are green. This includes the lazy-view, hub loading and render tests for `chartReady`. |
| Cross-check of `attendance-members.csv` against `view_riksdagen_politician_sample.csv` | 412 active rows in the source, 412 rows in the summary | The member summary equals the source's active members, which is the same filter the view applied before (`m.active`). |
| `committee-workload.csv` size and header | 6.7 KB, `year,committee,received,reported` | This is under the 200 KB limit. Its totals are held by the `workloadSummary` fixture tests. The view tests build their input with the same builder, so the expected values are unchanged. |
| grep for `any` in the new modules (`hub-loader`, `hub-charts`, `lazy-view`, `register-papa-global`) | none | The no-`any` rule holds. |
| Diff review of the tests | Tests were rewritten to the new contract and none were deleted. The assertions now check that views read the small summary and not the full export. | No assertion was weakened. The coverage thresholds are untouched. |

### Summary

Step 17b is sound. The summaries match their sources, and the download is the CSV the view reads, with the full export linked under "What this shows". A Chart.js load failure is handled: the chart is left out and the table stays complete. In `render.ts`, stale draws are guarded by a token and an `isConnected` check. The hub no longer imports chart code before first paint, and the 14 locales carry the new lead keys. The remaining items are minor: attendance has no Lighthouse margin, runtime language switching of the adopted heading is untested, and 12 lead translations are unreviewed drafts.

**READY**
