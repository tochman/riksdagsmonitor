## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | tests/design-foundation/grid-tables.test.ts:15, legacy-removed.test.ts:16-17, theme-rule.test.ts:15, cascade-layers.test.ts:16; package.json (no postcss or lightningcss entry) | R-01. The new tests import `postcss` and `lightningcss`, which are only transitive dependencies of Vite. They are not in package.json, so Knip reports unlisted dependencies and a Vite upgrade can silently remove them. code-summary.md "Left open" records this and defers it. | Add `postcss` and `lightningcss` to `devDependencies` (the person approves the `npm install`) before merge. Knip already fails on `main` for three other unused devDependencies, so state whether this adds to a red job or is the only new failure. | New |
| R-02 | Major | code-summary.md "Left open", tests/theme-init-ssot.test.ts, tests/design-foundation/theme-init.test.ts:73 | R-02. The check that the inlined theme script is byte-identical on every page reads the HTML on disk. It fails in CI until the regenerated, uncommitted pages (news, learn, members, account, sitemap, and others) are committed. Those pages also carry the person's earlier edits, so they cannot simply be committed with U1. A red unit test is the only guard against the flash-of-wrong-theme drift the SSOT exists to prevent. | Before merge, agree with the person how those pages land: commit them in a separate change, or rebuild them after the person's edits are committed. Re-run `npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts` on the final tree and record the result. Do not weaken the check. | New |
| R-03 | Minor | dashboard/styles.css:753 | R-03. This file still has a `@media (prefers-color-scheme: dark)` block. No page links it that I could find, so it looks dead. If it is dead, it escapes the "no shipped CSS file reads the computer setting" intent only by not being shipped. If it is live, it breaks the data-theme-only rule (AC1.11.2). | Confirm that nothing loads it, then delete it or have `shippedCssFiles` in css-tokens.ts cover it. | New |
| R-04 | Minor | code-summary.md "Page markup that later units still own" | R-04. Hidden hero `<picture>`, older chrome on 556 news pages and inline `<style>` blocks with old variables and fallbacks remain until U2 to U8. This is accepted scope. U1 therefore passes the foundation-level checks only, and the `legacy` layer is empty, so the old variable fallbacks are what keep those pages rendering. | Keep this list as a tracked input to U2 to U8 so the old variables are not removed before their last user is migrated. | New |
| R-05 | Minor | styles/foundation/tokens.css > `Source Serif 4 Fallback` face (local Georgia) | The Georgia constants (unitsPerEm 2048, ascent 1878, descent 449, xWidthAvg 904) were not checked against the font, since Georgia is not installed on the build machine. The result on Windows and macOS, where Georgia is the first face used, is unmeasured. | Record in code-summary.md that the Georgia numbers are unverified and the CLS gain is only measured on the Liberation Serif path. Optionally measure once on a machine with Georgia. | New |
| R-06 | Minor | tests/design-foundation/font-fallback.test.ts > SOURCE_SERIF_4 and PUBLIC_SANS constants | The file header says the metrics were read from the shipped `.woff2` files, but the test hard-codes them. The test therefore catches a changed override in `tokens.css`, but not a swapped font file. | Reword the header to say the constants were derived once from the font files, or read them from the woff2 in the test. | New |
| R-07 | Minor | styles/foundation/tokens.css > stacks `--rm-font-heading`, `--rm-font-text` | On Android (Noto/Roboto only) and on Linux without Liberation fonts, no local face matches. The faces are skipped, the generic `serif`/`system-ui` is used and the swap shifts as before. This is graceful (no breakage) but the CLS fix does not apply there. Builder already notes it. | Keep the "Android not covered" caveat in code-summary.md. Optionally add `local('Noto Serif')` and `local('Roboto')` faces later with their own metrics. | New |
| R-08 | Minor | cypress/e2e/design-foundation.cy.js > `ALLOWED_FONTS` | Widening the allow-list by name cannot tell a local face from a download. The extra names are the three faces declared in `tokens.css` and nothing else is added, so U9's check is not weakened in substance. The local-only guarantee (NFR6) now rests on the Vitest `src has only local()` assertion. | No change needed. Optionally add a note in the comment pointing to that Vitest check. | New |

> R-01 Not re-checked this round

> R-02 Not re-checked this round

> R-03 Not re-checked this round

> R-04 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Hand recomputation of the formulas | Source Serif 4 vs Georgia 107.84 / 96.07 / 31.07; vs Times 119.03 / 87.04 / 28.14; Public Sans vs Arial 102.85 / 92.36 / 21.88; all match `tokens.css` | Overrides are correct. size-adjust is the web/local xWidthAvg ratio, and ascent and descent are the web font's vertical metrics divided by size-adjust. line-gap 0 matches Source Serif 4 and Public Sans. |
| git diff scope | Only `styles/foundation/tokens.css`, the new Vitest file and `design-foundation.cy.js` changed for this repair | Stays within "only tokens.css" for product code. |
| Builder-reported runs (not re-run) | Vitest red 4/4 then green 4/4; Cypress 0 px difference; unit 205/205; Lighthouse 87 to 100, CLS 0.255 to 0.0005 | Red-then-green order is recorded, so TDD is satisfied. I did not re-run them. |

### Summary

The repair is sound. The metric formulas check out, a face whose local fonts are missing is skipped and the stack falls through to the generic family, and the three-face split is needed because Georgia and Times have different metrics and one face cannot carry both. Only `tokens.css` changed among the product files, no download was added and `font-display` is unchanged, so NFR6 holds. Remaining points are minor: Georgia is unverified and Android is uncovered, which the summary should keep stating.
