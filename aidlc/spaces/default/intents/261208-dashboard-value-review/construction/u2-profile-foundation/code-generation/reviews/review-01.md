## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09T12:59:26Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | src/browser/dashboards/gate.ts (showLocked, textKey, showForSubscribers, showResult) | The gate change is written so the 14 existing dashboards behave as before: `locked` is `null` on their pages, so `showLocked` does nothing, and `textKey` falls back to `dashboardGate.ended` and `dashboardGate.unavailable`. I confirmed this by reading the diff. The tests that guard the old behaviour (`tests/public-pages/dashboard-gate-offer.test.ts`, listed in the unit test instructions) were not edited, so the recorded verification command, which runs only edited or new test files, did not run them. | Run `tests/public-pages/dashboard-gate-offer.test.ts` once before the unit is merged, and record the result. | New |
| R-02 | Minor | src/browser/profiles/profile-view.ts > personFilePath (`/cia-data/summaries/people/<members\|ministers>/<id>.json`) | ProfileView reads the key-figure file from a static public path. Only the voting record has a server check, through `/api/members-file`. The gate alone decides whether the figure file is shown. This matches the existing dashboards and the NFR7 wording ("according to the existing dashboard gate"). The directory `cia-data/summaries/people` does not exist yet, so this unit ships only the free basics and the Votes tab. | Confirm that subscriber figures in a public static file is the accepted split for NFR7. Make sure the unit that writes these files does not put subscriber-only content in them without a server check. | New |
| R-03 | Minor | sitemap.xml and the other modified pages (`account/`, `learn/`, `news/`, `members/`, `analysis/daily/`, `cypress/fixtures/csv-contracts.json`) | The working tree has many modified files outside the source manifest. `sitemap.xml` shows 27984 insertions and 7332 deletions, far more than 373 new profile entries explain. The manifest claims only `sitemap.xml` and `profiles/`. The profile counts match: 349 member pages plus 24 minister pages gives 373 entries under `profiles/` in the sitemap. | Before committing, check that the sitemap churn and the unclaimed regenerated pages come from the prebuild and not from the unit. Commit only the paths the manifest lists, so the diff stays reviewable. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Recorded verification command (vitest on edited or new test files) | PASS: "Test Files  11 passed (11)", "Tests  107 passed (107)" | Covers the builder module, the profile-index and roles CSVs, the access policy, the vite page sets and the CLI runners. The profile-gate and profile-view tests were not in the 11 files. |
| `npx tsc --noEmit -p tsconfig.browser.json` | PASS (no output) | Browser types are clean. |
| `npx tsc --noEmit -p tsconfig.scripts.json` | PASS (no output) | Script types are clean. |
| Security spot checks | PASS | There is no `innerHTML`, `insertAdjacent` or `outerHTML` in `src/browser/profiles/*.ts`. The voting record is read only through `membersFileUrl` and `requestMembers` (`/api/members-file`). Person ids are validated with `isPersonId` and kept as strings, and the builder test covers the leading zero (FR6.7). A sampled generated member page has an empty `#profile-view` and generic locked-panel text only. |
| Failure reporting (NFR6) | PASS | The builder throws `DashboardSummaryBuildError` with the person id and the problem. The generator throws with the person id and the problem. A builder test covers this. |
| Coverage floor | Not run | Build and Test checks the floor at the end of the intent. No claim of coverage is made here. |

### Summary

I found no Critical or Major problems. The gate extension leaves the existing dashboards unchanged by construction, the voting record stays behind the server API, and the build fails naming the person id. Before approving, weigh the three Minor points: the existing gate tests were not run, the figure files sit on a public static path, and the working tree holds changes the manifest does not list.
