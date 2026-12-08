## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T23:07:53Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-design-overhaul/construction/u9-conformance/code-generation/code-summary.md > Lighthouse sample (CLS 0.283); tests/design-foundation/lighthouse-baseline.json | The sampled branch pages sit below 90 on mobile performance (82 to 87 per the summary), which fails AC2.3.2. The recorded cause is a layout shift of 0.283, mostly from the frame header tools row reflowing after load. The unit's own purpose is conformance, so approving it ships a known regression on every page kind. The committed baseline file is the main-branch sample (it still shows 90 to 92 for the dashboard hub, dashboard and homepage), so it does not record this regression. Only a sample of one page per kind was run, so the 1,090-page picture is unknown. | Decide before approval: either fix the header reflow (reserve the tools row height or lay it out before first paint, in the frame code) or accept the miss explicitly. If accepted, record it as an open item with an owner and keep the branch measurement beside the baseline. Dispatch the full batch before merge. | New |
| R-02 | Minor | cypress/e2e/design-foundation.cy.js > KNOWN_GAPS (lines 55 to 66) | Three differences are allowed through the width and card checks while `side-by-side.json` marks them `open` (news-list kept sections width, article sources grid, dashboard hub key-figures grid). The matching is by selector with `closest` and `querySelector`, so any element containing or inside those selectors is also exempt. That is wider than the one element each gap names, and the conformance run stays green while the gaps exist. | Narrow each exemption to the exact element, or print the exempted gap IDs in the run output so a green run is not read as full conformance. Give each open gap an owner and a closing unit. | New |
| R-03 | Minor | .github/workflows/test-homepage.yml > e2e job timeout-minutes (5 to 30); aidlc/spaces/default/intents/261206-design-overhaul/construction/u9-conformance/code-generation/code-summary.md | The job timeout rose sixfold, and design-foundation.cy.js now runs on every push and PR that touches `styles/**` or `src/browser/**`. There is no measured duration for the new spec. The workflow files do pin Actions to full SHAs, with harden-runner first in the job (checked in lighthouse-batch.yml and the release.yml matrix). | Record the actual run time of design-foundation.cy.js and size the timeout to it. The new `conformance` matrix entry in release.yml has the same unmeasured cost. | New |
| R-04 | Minor | scripts/generate-news-indexes/constants/languages.ts > en and sv aiNewsroomText | The unit rewrote copy in two languages only, in a file the plan did not list, and states "Ten automated workflows (nine on a schedule, one on demand)". Team memory records 14 scheduled newsroom workflows, paused on purpose. The other 12 languages in this file were not touched, which sits badly with the rule to keep all 14 language variants in step. The workflow count is also unverified against the repo. | Check the workflow count against `.github/workflows` and either update the other languages or record why only EN and SV changed. Add this file and the related test edits to the plan's list of files, since the code summary says these edits went beyond the plan. | New |
| R-05 | Minor | cypress/e2e/politician-dashboard.cy.js; cypress/e2e/static-pages-direction-a.cy.js | The politician-dashboard spec was updated with no honest Red, so nothing proves it would have failed on the old behaviour. The one-line U8 spec fix (`cy.stubSubscriber()` plus the heading selector) edits another unit's deliverable, and both specs were not run here, so no passing run of either is shown for this review. | Note the missing Red openly in the summary, and run both specs once before merge. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/conformance tests/design-foundation tests/public-pages tests/chrome-decomposition.test.ts tests/render-lib.test.ts` (unit command from unit-test-instructions.md) | PASS: 62 files, 757 tests | Unit tests are green. |
| `npx vitest run tests/design-foundation tests/public-pages` (Construction Verification Command) | PASS: 56 files, 548 tests | Green. This command does not cover tests/conformance or any Cypress or Lighthouse result, so it says nothing about AC2.3.2. |
| Cypress and Lighthouse batch | Not run (excluded by the brief) | Lighthouse figures come from the builder's summary and the baseline file only. |

### Summary

The unit's code and unit tests are sound and green, and the workflow files meet the SHA-pinning and harden-runner rules. The main thing to weigh is that the branch fails the mobile performance goal (AC2.3.2) on every sampled page kind, from a layout shift in the shared frame header, and this unit records the miss without fixing it. The remaining points are minor: the broad known-gap exemptions, the unmeasured job timeout, and the edits outside the plan list.
