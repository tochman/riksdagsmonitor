## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u2-site-frame/code-generation/source-manifest.json > writes; tests/design-foundation/older-news-body.ts | R-01: The body-hash oracle copies the normaliser's own TOP_CHROME, comment and footer regexes, so a mistake in those patterns would be shared by both. The doc comment calls it independent. The recorded Step 1 baseline hashes (taken from the pre-change pages) are the real independent check, and the real-corpus test passes. | Reword the oracle comment to say the independence comes from the recorded baseline, not from the code, or add a short note that the patterns are deliberately duplicated. | New |
| R-02 | Minor | scripts/normalize-static-html-chrome/news/older-frame.ts > withMain | R-02: The wrapper `<main id="main" class="rm-older-main" tabindex="-1">` uses a class that no stylesheet under styles/foundation defines. `tabindex="-1"` on a wrapper can show a focus ring after the skip link is used. | Add a small `.rm-older-main` rule using tokens, for example `:focus { outline: none; }` plus the wrapper spacing, or drop the class if it is not needed. | New |
| R-03 | Minor | src/browser/i18n/index.ts > contentPageInterfaceLanguage / applyFrameLanguage | R-03: A stored interface language, or `?lang=` on an article, translates the frame regions and marks `lang` and `dir` on them. `<html lang>` and the article stay in the content language, which is correct. The `lang`/`dir` marking is tested only through frame-runtime.test.ts with happy-dom, and the Cypress specs were not rerun here. | Keep the Cypress site-frame and frame specs in the pre-merge full run. Nothing else to change. | New |
| R-04 | Minor | cypress/e2e/frame.cy.js > loop-back 1 checks (360/412 px) | The before/after check runs only on the English homepage and one English article. Width reserved with `11ch` is only exercised for the Latin label "English". The RTL (ar/he) and CJK (ja/ko/zh) names are narrower than "Nederlands" by reading, but nothing measures them. | Optionally add one RTL and one CJK page to the loop. Not blocking. | New |
| R-05 | Minor | styles/foundation/frame.css > `--rm-lang-picker-inline` | The 1.5rem arrow allowance is a guess. A native select arrow can be wider on some platforms, and an intrinsic select wider than the reserved size would reintroduce a small shift. Cypress passed in one browser only. | Record the allowance as an assumption in code-summary.md, or let the slot size follow the select (e.g. `min-inline-size` with a slightly larger arrow allowance). | New |
| R-06 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u2-site-frame/code-generation/code-generation-plan.md > Step 19 | After the fix, 2 of 16 sampled pages remain below 90 (biodiversity article 87, political-intelligence 84). The 87 is a font-rewrap CLS issue that Step 19 deliberately defers (homepage CLS 0.021 is under the 0.1 trigger); the 84 is TBT/script weight, which is a different cause outside this repair. NFR1 is therefore not fully met by this repair. | Make sure both residual pages are carried to the Build and Test re-run as open items with owners (U1 base.css `size-adjust`; the script weight in the owning unit). | New |
| R-07 | Minor | tests/design-foundation/frame-styles.test.ts | The Vitest tests parse CSS text, so they pin the declarations rather than the rendered result. They would catch removing or detaching the reserved size. They would not catch a wrong width value. The Cypress before/after height and `main` top check covers that, so together they are meaningful. | None required. | New |

> R-01 Not re-checked this round

> R-02 Not re-checked this round

> R-03 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Static read of the `git diff` for frame.css and frame.cy.js, and of frame-styles.test.ts | Consistent with the plan, Steps 17–18 | The change is CSS only. The slot markup in header.ts (`[data-rm-language-slot]` > `.rm-lang-picker-current`) and the `slot.innerHTML` swap in switcher.ts are untouched. The longest native name is "Nederlands" (10 chars), and the 14 names are in languages.ts. |
| Builder-reported runs (not re-run by me) | frame-styles red 3/3 then green 3/3; Cypress red 4 then 28/28; unit command 384/384 | Red-then-green evidence gives TDD order. I did not re-execute these, so I take them as reported. |

### Summary

The fix targets the diagnosed cause (the slot width changing when the label is swapped for the select). It uses only `--rm-*` tokens and ch/rem units, with no markup, behaviour or `any` change and no new Markdown. The reserved width covers the longest name, and the same font-size is on slot and select, so `ch` means the same on both. The residual items are minor, and the two Lighthouse pages still below 90 are knowingly deferred.
