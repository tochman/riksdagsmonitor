## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u2-site-frame/code-generation/source-manifest.json > writes; tests/design-foundation/older-news-body.ts | R-01: The body-hash oracle copies the normaliser's own TOP_CHROME, comment and footer regexes, so a mistake in those patterns would be shared by both. The doc comment calls it independent. The recorded Step 1 baseline hashes (taken from the pre-change pages) are the real independent check, and the real-corpus test passes. | Reword the oracle comment to say the independence comes from the recorded baseline, not from the code, or add a short note that the patterns are deliberately duplicated. | New |
| R-02 | Minor | scripts/normalize-static-html-chrome/news/older-frame.ts > withMain | R-02: The wrapper `<main id="main" class="rm-older-main" tabindex="-1">` uses a class that no stylesheet under styles/foundation defines. `tabindex="-1"` on a wrapper can show a focus ring after the skip link is used. | Add a small `.rm-older-main` rule using tokens, for example `:focus { outline: none; }` plus the wrapper spacing, or drop the class if it is not needed. | New |
| R-03 | Minor | src/browser/i18n/index.ts > contentPageInterfaceLanguage / applyFrameLanguage | R-03: A stored interface language, or `?lang=` on an article, translates the frame regions and marks `lang` and `dir` on them. `<html lang>` and the article stay in the content language, which is correct. The `lang`/`dir` marking is tested only through frame-runtime.test.ts with happy-dom, and the Cypress specs were not rerun here. | Keep the Cypress site-frame and frame specs in the pre-merge full run. Nothing else to change. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/design-foundation tests/chrome-harmonisation.test.js tests/render-lib.test.ts tests/chrome-decomposition.test.ts tests/browser-i18n.test.ts | PASS: 26 files, 397 tests | The targeted tests pass: normaliser, hash baseline, idempotency, frame page set, runtime, header, footer, locales. The full suite and Cypress were not run, as instructed. |
| tsc --noEmit -p tsconfig.browser.json and tsconfig.scripts.json | PASS: no errors | The types are sound. |
| eslint on scripts/normalize-static-html-chrome, scripts/render-lib, src/browser/i18n | PASS: no output | No `any` and no lint errors. |
| grep for deleted helpers (quick-links, legacy-header, addNewsHeaderLinks, addNewsQuickLinks, normalizeLegacyNewsChrome) in scripts, src, tests, cypress | No hits | quick-links.ts and legacy-header.ts were deleted and left no dangling imports. `footer()` in chrome/footer.ts was made module-private. |
| Frame check on the real news pages | PASS: all 1045 `news/*.html` carry both `data-rm-frame="header"` and `data-rm-frame="footer"` | The frame is applied across the whole older corpus. |
| grep for `style=` and `any` in the changed sources | No hits (the one `any` match is a comment in head.ts) | No inline styles and no TypeScript `any`. |

### Summary

The older-news normaliser changes only the chrome around the body, keeps the head, `<body>` tag, article body and closing scripts unchanged, and is idempotent through `hasFrame`. It fails loudly on a page with no body or a file name with no content language. The runtime change is limited to the frame regions, keeps `<html lang>` and the article in the content language, and the footer language row has `lang`, `hreflang`, `dir` and `aria-current` and covers all 14 languages. The three findings are minor, so the verdict is READY.
