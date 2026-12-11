## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | tests/dashboards/no-invented-values.test.ts > codeOf and the five checks | The guard reads source text with regexes. It can be bypassed without effort: `Math['random']()`, a renamed generator, or a literal stand-in such as `\|\| 50` all pass. It also strips only whole-line `//` comments, so a trailing comment can hide code. It catches the removed patterns and regressions of them, not invented values in general. | Record in the guard's header that it is a regression tripwire. Leave the invented-value check on rendered output to the later units' tests, or add a pattern for `Math[` and `crypto.getRandomValues`. | New |
| R-02 | Minor | cypress/e2e/all-dashboards.cy.js, cypress/e2e/dashboards-per-chart/_helpers.js; src/browser/shared/fallback-ui.ts | These two Cypress specs and `fallback-ui.ts` are outside the plan's file list. The Cypress edits follow directly from hiding the three removed Risk charts, and `renderChartFailure` is the shared helper that AC2.1.2 needs. Both stay inside U3's boundary (remove invented values, show the failed state, no redesign). The Cypress specs were not run. | Run the two edited specs in Build and Test before merge. Keep the deviation recorded in code-summary.md. | New |
| R-03 | Minor | src/browser/shared/dom-utils.ts > DataSourceType | The type is narrowed to `'live'`. The type now cannot express a synthetic source, which locks the removal in at compile time. The disclaimer is now a constant label and no longer reports the data state, so later units may need to widen it again. | None needed now. Note it for U8, U9 and U17 so they don't add a stand-in value in order to widen the type. | New |
| R-04 | Minor | src/browser/dashboards/*.ts > the four modules; code-summary.md "Left for the later units" | Stand-ins remain, and they are handed on explicitly: heatmap and network cells painted at 50% for missing party pairs (U9), a fixed date for voting anomalies (U9), docs_per_member ×10 (U8), and a risk tier that rates every member CRITICAL (U17). Under FR2.1 these still display values that are not real. | Confirm that the later units' acceptance criteria cover each item. The 50% painting for missing party pairs is the clearest invented value left. | New |
| R-05 | Minor | vitest.config.js; code-summary.md "Coverage" | No threshold changed (`git diff` on `vitest.config.js` is empty). All four modules stay below 80/80/70/70 and so stay excluded, with the gaps handed to U17, U9, U16 and U8. Excluding `src/browser/dashboards/**` as one glob means that taking one module out later requires splitting the entry. | None needed now. Make sure the handed-over gaps are tracked in the later units' plans. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/dashboards/no-invented-values.test.ts tests/risk-dashboard.test.js tests/coalition-dashboard.test.js tests/anomaly-detection.test.ts tests/party-dashboard.test.js tests/data-source-disclaimer.test.ts` | PASS: 6 files, 187 tests passed | Matches code-summary.md. |
| `git diff -U0` on `src`, `cypress` and `dashboards`, filtered for `innerHTML` and `any` | No hits on added lines | The changed lines use neither `innerHTML` with data nor the `any` type. |
| grep of the four modules for `Math[`, `\|\| 50`, `?? 50`, `synthetic`, `mock` and `fallback` | No code hits | No stand-in value is left that this grep can see. |
| `dashboards/risk.html` diff | The four removed cards and the "Last Updated" span carry `hidden`; each card's heading is inside the card | The hidden parts take their heading with them (AC2.1.3). |
| `fallback-ui.ts` `renderChartFailure` | Hides the chart, shows the error card with a Try again button, and draws nothing in its place | Matches AC2.1.2. |

### Summary

U3 meets its boundary. The invented values are removed, hidden parts take their headings with them, and a failed load shows a failed state with Try again instead of fallback data. Targeted tests pass (187), and the changed lines use neither `innerHTML` with data nor the `any` type. No coverage threshold was changed. The source-text guard is a regression tripwire and can be bypassed trivially. The remaining stand-ins are explicitly handed to U8, U9 and U17. Two edited Cypress specs have not been run.
