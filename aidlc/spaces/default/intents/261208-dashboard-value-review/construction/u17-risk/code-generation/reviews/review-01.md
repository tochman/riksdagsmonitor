## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | src/browser/i18n/locales/en.json and sv.json > home-page `heroTagline` and `real_time_parliamentary_monitoring_coalition` strings | The text "45 risk rules" still exists in the home-page locale strings. This is outside the Risk page and its head, which are clean, so it is not a Risk dashboard defect. | Track the cleanup in the home-page or i18n unit. No change needed in U17. | New |
| R-02 | Minor | src/browser/dashboards/access-policy.ts line 49; src/browser/main.ts line 113 | The id `risk-dashboard` is still used as the container id. It is only an HTML container id, and the deleted module `risk-dashboard.ts` has no remaining import. | None. This is noted so nobody mistakes it for a dangling reference. | New |
| R-03 | Minor | git working tree (sitemap.xml, learn/, news/, members/, profiles/, analysis/ and others) | The working tree has many modified files beyond the plan's source manifest, such as a 35k-line `sitemap.xml` diff. They look like regenerated or newsroom output. They are not named in the manifest. | Before the merge, check that these were not committed as part of U17. Stage only manifest paths. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Unit tests (the prescribed targeted vitest command) | PASS: 13 files, 494 tests | The risk module, views, page entry, public-page, CSV integrity, no-invented-values and absolute-path tests are green. |
| Locale parity check | PASS: `dashboardViews.risk`, `riskKinds` and `riskLevels` have 76 keys in each of the 14 locale files, with 0 missing. Spot checks of sv, de, ja and ar show translated text, not English copies. | AC for locale keys is met. |
| Data check | PASS: `risk-members.csv` has 410 rows and the party counts add up (S 134, M 69, SD 81, V 23, MP 26, C 29, KD 21, L 18, none 9 = 410). Every row with `profile=yes` has a file under `profiles/members/`. | Profile links go only to members who have profile pages. |
| Static checks (grep) | No `any`, `innerHTML`, `Math.random`, `Date.now` or `new Date()` in the Risk summary, view or page-entry modules. | Strict TypeScript and no invented values (AC16.1.3) hold. |
| Builder module review | The builder checks the export columns, then fails the build naming the person id for a bad id, a score outside 0–100, an unknown level or a duplicate. The file date comes from the newest record. | Matches the plan. |
| Page head and gate | `dashboards/risk.html` has the new title, description, keywords, og/twitter tags and JSON-LD, with no "45 rules". The view stays under the `subscribers` access policy, and the explainer is inside the gate. | AC16.1.4 holds. |
| Removed code | No import of `risk-dashboard.ts`, `risk-by-party.csv` or `tests/risk-dashboard.test.js` remains. | No dangling references. |
| Cypress and build | Not run, as instructed. | Not verified here. |

### Summary

U17 builds the approved Risk dashboard correctly from the real export. Scores come from the prepared file, profile links exist only for serving members who have a profile page, the locked view and page head are clean, and locale parity holds across all 14 files. The only open items are minor: a stray "45 risk rules" string on the home page, and a reminder to keep unrelated regenerated files out of the unit's commit.
