## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T17:33:45Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | scripts/generate-content-pages/open-data.ts > RIKSDAGEN_OPEN_DATA_TERMS_URL and licenceAndCredit | Every published CSV on the open data page is stamped with a licence link whose URL the builder says the maintainer has not confirmed. A wrong licence statement on a public data page is a legal claim, not a styling detail. | Get the maintainer's confirmation of the licence URL and wording before this merges, or record the decision as a named open item with an owner. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u8-static-pages/code-generation/source-manifest.json > writes (`scripts/political-intelligence/render/style.ts`) | The manifest lists `style.ts` as a written file, but it is now deleted (`D` in git status, staged). Its re-export was removed from `scripts/political-intelligence/index.ts`. A grep of `scripts`, `tests` and `src` finds no remaining import. Only generated `docs/api` and `docs/coverage` HTML still mention it. The same file was added to the plan after approval. | Mark it as a deletion in the manifest or code summary. Regenerate or ignore the stale `docs/` output. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u8-static-pages/code-generation/source-manifest.json > writes | Eight other units' pages were rewritten by the shared regeneration (only `og:updated_time` changed) and are not in the manifest. The manifest therefore understates what the unit's commit touches. `git status` also shows modified `.thadeus/*` and `aidlc` audit and state files. | Commit the regenerated pages deliberately and say so in the commit message, or revert them. Stage only the manifest paths and the declared extras. | New |
| R-04 | Minor | src/browser/i18n/index.ts > ALLOWED_TRANSLATED_ATTRS and src/browser/i18n/locales/*.json > openData.* | `data-label` is now a translated attribute for every page, not only ruled tables. The 12 new `openData.*` keys are AI-drafted in 13 languages and are not in `i18n/text-rules.json` `checkedKeys`. The text-rule validator does not guard them, so wording, length and tone problems in the non-English locales will not be caught. | Add the keys to `checkedKeys`, or have a native speaker review them before release. Keep the `data-label` test in `tests/browser-i18n.test.ts`. | New |
| R-05 | Minor | tests/generate-sitemap-html.test.ts > hreflang tags | The test already failed before U8 because of U2's footer, and was narrowed to `<link rel="alternate">`. That is a reasonable fix, but it weakens the assertion. The `.sitemap-language-list` rename is a markup change that external selectors, such as Cypress specs of other units, could still use. | Confirm that no other spec or style references `language-grid`. The sitemap Cypress run passed 28/28 per the summary, but I did not re-run it. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Unit command from `unit-test-instructions.md` (11 files, `npx vitest run ...`) | PASS: 11 files, 392 tests passed | The unit's tests are green on the current tree, including the sitemap "hreflang" test after the narrowing. |
| `npx vitest run tests/design-foundation tests/public-pages` (Construction Verification Command) | PASS: 52 files, 430 tests passed | The recorded verification holds. |
| Step 14 additions, read in the diff | `data-label` added to `ALLOWED_TRANSLATED_ATTRS`; the `.pi-grid` rules removed from `layout.css`, with the grid class carried on the cards; the `PI_EXTRA_STYLE` re-export removed | These are consistent with the person's approved additions and the conductor's request. No dangling references in source or tests. |
| Cypress and the full suite | Not run (out of scope for this pass) | The Cypress results (32/32, 28/28, 34/34) are the builder's claim, unverified by me. |

### Summary

The implementation matches the plan and its approved Step 14 additions, and both recorded test runs pass. The one point to weigh before approving is the unconfirmed licence URL shown on the public open data page. The remaining points are bookkeeping and coverage gaps on the AI-drafted locale keys.
