## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | tests/design-foundation/grid-tables.test.ts:15, legacy-removed.test.ts:16-17, theme-rule.test.ts:15, cascade-layers.test.ts:16; package.json (no postcss or lightningcss entry) | R-01. The new tests import `postcss` and `lightningcss`, which are only transitive dependencies of Vite. They are not in package.json, so Knip reports unlisted dependencies and a Vite upgrade can silently remove them. code-summary.md "Left open" records this and defers it. | Add `postcss` and `lightningcss` to `devDependencies` (the person approves the `npm install`) before merge. Knip already fails on `main` for three other unused devDependencies, so state whether this adds to a red job or is the only new failure. | New |
| R-02 | Major | code-summary.md "Left open", tests/theme-init-ssot.test.ts, tests/design-foundation/theme-init.test.ts:73 | R-02. The check that the inlined theme script is byte-identical on every page reads the HTML on disk. It fails in CI until the regenerated, uncommitted pages (news, learn, members, account, sitemap, and others) are committed. Those pages also carry the person's earlier edits, so they cannot simply be committed with U1. A red unit test is the only guard against the flash-of-wrong-theme drift the SSOT exists to prevent. | Before merge, agree with the person how those pages land: commit them in a separate change, or rebuild them after the person's edits are committed. Re-run `npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts` on the final tree and record the result. Do not weaken the check. | New |
| R-03 | Minor | dashboard/styles.css:753 | R-03. This file still has a `@media (prefers-color-scheme: dark)` block. No page links it that I could find, so it looks dead. If it is dead, it escapes the "no shipped CSS file reads the computer setting" intent only by not being shipped. If it is live, it breaks the data-theme-only rule (AC1.11.2). | Confirm that nothing loads it, then delete it or have `shippedCssFiles` in css-tokens.ts cover it. | New |
| R-04 | Minor | code-summary.md "Page markup that later units still own" | R-04. Hidden hero `<picture>`, older chrome on 556 news pages and inline `<style>` blocks with old variables and fallbacks remain until U2 to U8. This is accepted scope. U1 therefore passes the foundation-level checks only, and the `legacy` layer is empty, so the old variable fallbacks are what keep those pages rendering. | Keep this list as a tracked input to U2 to U8 so the old variables are not removed before their last user is migrated. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts` | PASS, 20 files, 152 tests, on the current working tree | The unit-scoped command is green now. R-02 concerns the committed tree, where the regenerated pages are absent. |
| Cypress `design-foundation.cy.js`, full suite with coverage, Knip | Not run | I did not re-run them in this advisory pass. The builder's results are in code-summary.md. Weigh them at the gate. |

### Summary

The design holds. The cascade-layer order is fixed in `styles.css`, the theme is decided by `data-theme` alone, and the inline single-source bootstrap keeps the person-approved deviation from ADR-004. The two things to settle before merge are the unlisted `postcss` and `lightningcss` dependencies (R-01) and getting the regenerated pages committed so the byte-identical bootstrap check passes (R-02).
