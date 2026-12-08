# U2 Site frame: code summary

Unit: `u2-site-frame` (US-0405 design overhaul). Method: TDD, as set out in the plan's Testing Contract. Branch `wip/persona-ui-redesign`. Nothing was pushed.

**Status: all 16 plan steps done, plus the Build and Test loop-back 1 repair (Steps 17–19, 2026-12-08).** Step 13 was widened on 2026-12-07 at the person's request, to allow a frame-only change in `src/browser/i18n/index.ts`.

## Loop-back 1 repair (Steps 17–19, 2026-12-08)

- **Cause.** On phone widths the header was first laid out with the static language label in `.rm-lang-picker-slot`. The i18n script then put the wider `<select>` in its place, the tools row wrapped onto another line, and `main` moved down (homepage CLS 0.283).
- **Fix, `styles/foundation/frame.css` only.** No markup, `switcher.ts` or other unit's file changed.
  - New frame-local `--rm-lang-picker-inline: calc(11ch + 2 * var(--rm-space-3) + 2 * var(--rm-rule-width) + 1.5rem)` on `:root .rm-frame-header`. That is the longest language name ("Nederlands"), plus padding, border and the arrow.
  - `.rm-lang-picker-slot` is `inline-flex`, with that minimum inline size, `min-block-size: var(--rm-touch)` and `font-size: var(--rm-font-size-sm)`, so `ch` means the same as on the select. The static label fills it (`flex: 1 1 auto`).
  - `.rm-language-select` has the same minimum inline size and `inline-size: 100%`, so it fills the slot.
- **Tests, Red then Green.**
  - New `tests/design-foundation/frame-styles.test.ts`, 3 tests. Red: 3 of 3 failed (no slot rule: `expected undefined`, `expected '' to match /\d(?:ch|rem)\b/`). Green: 3 of 3 pass.
  - `cypress/e2e/frame.cy.js`, 4 new checks: homepage and `/news/2026-04-19-deep-inspection-en.html` at 360 px and 412 px. The "before" state blocks the bundled scripts with `cy.intercept`. Red against the old build: 4 of 4 failed, 24 passed, with `header height: expected 220.890625 to be close to 168.890625 +/- 1` in all four. Green after the rebuild: 28 of 28 pass.
  - Unit-scoped command: 26 files, 384 tests, all pass.
  - `site-frame.cy.js` 31 of 31 and `design-foundation.cy.js` 211 of 211 pass.
- **Build.** `npx vite build` then `npm run postbuild`. The change is CSS only, and `npm run build`'s prebuild rewrites timestamps in about 760 tracked pages (open item 2).
- **Lighthouse sample** (`npm run lighthouse:batch -- --sample --port 4176`, mobile; "before" is the Build and Test run):

| Page | Baseline | Before repair | After repair (perf / a11y) |
|---|---|---|---|
| `/index.html` | 92 | 85 | 100 / 100 |
| `/news/index.html` | 87 | 85 | 98 / 100 |
| `/news/2026-06-13-realtime-monitor-en.html` | 97 | 87 | 100 / 100 |
| `/news/2026-02-10-biodiversity-citizenship-en.html` | 100 | 83 | **87** / 99 |
| `/dashboard/index.html` | 91 | 86 | 100 / 100 |
| `/dashboards/parties.html` | 90 | 87 | 99 / 100 |
| `/politician-dashboard.html` | 74 | 86 | 99 / 100 |
| `/political-intelligence.html` | 80 | 72 | **84** / 100 |
| `/sitemap.html` | 89 | 86 | 100 / 100 |
| `/learn/index.html` | – | 87 | 100 / 100 |
| `/subscribe/index.html` | – | 84 | 97 / 100 |
| `/sign-in/index.html` | – | 84 | 96 / 100 |
| `/account/index.html` | – | 83 | 94 / 100 |
| `/members/index.html` | – | 84 | 99 / 100 |
| `/privacy.html` | – | 87 | 100 / 100 |
| `/open-data/index.html` | – | 87 | 100 / 100 |

- **CLS** (single Lighthouse runs against `vite preview --port 4177`):
  - Homepage: **0.021**, down from 0.283. What is left is `section.rm-home-seats`; the header no longer shifts.
  - The plan's web-font step only applies if homepage CLS stays above 0.1, so it was not done.
- **Two pages still below 90. Neither is the header shift.**
  - `/news/2026-02-10-biodiversity-citizenship-en.html`: perf 87, CLS 0.255 on `div.article-content`.
    - With `*.woff2` blocked it scores 100 with CLS 0.000, so the cause is the web-font swap: the long serif `h1` rewraps.
    - The fix would be fallback font metrics (`size-adjust`) in `styles/foundation/base.css`, a U1 file. It is outside this repair and waits for a decision.
  - `/political-intelligence.html`: perf 84 (baseline 80), CLS 0.000, TBT 562 ms. The cause is the page's script weight, not U2.

## What was built

- **Tagline (US1.4).** The frame header shows "Sweden's parliament, explained. Open source." under the site name, inside the name link, with `data-i18n="frame.tagline"`. It is written in the page language. All 14 locale files have `frame.tagline`. The check that every tagline ends with a full stop also accepts `。` for Japanese and Chinese.
- **Footer language row (US1.5, FR2.3).** After the footer links there is now a `nav.rm-frame-languages`, labelled by `frame.footer.languages`.
  - It lists the 14 languages by their own names, each with `lang` and `hreflang`, and `dir="rtl"` for Arabic and Hebrew. The page language has `aria-current="true"`.
  - English and Swedish link to the page's own file where one exists (`alternates`, passed through from `hreflangAlternates`). Every other language links to the English page with `?lang=<code>`.
- **Subscribe colours (AC1.4.2).** New tokens `--rm-color-subscribe` and `--rm-color-on-subscribe`. In dark mode they are `#8fb0ff` and `#15191f` (8.2:1). Tagline and language-row styles are in `frame.css` and use tokens only.
- **Older news pages (FR2.5, ADR-003, AC1.7.3 frame part).** In pass 2 of the normaliser, `news/older-frame.ts` handles the 560 older pages:
  - It removes the old banner header, language switcher, skip link, `article-top-nav` and generic site footer, and puts the frame header and footer in their place.
  - The skip link points at the page's `main`. Where the `main` has no id, `id="main"` is added. Where there is no `main`, the body is wrapped in `<main id="main" class="rm-older-main" tabindex="-1">`.
  - It adds the `i18n-entry` script after the footer, so the head stays unchanged.
  - Head, body tag, article body and closing scripts are byte-identical.
  - A page that already has the frame comes back unchanged, so a second run changes nothing.
  - It stops with an error if a page has no `<body>`, has no body content, or has a file name that names no language.
- **Frame in the interface language on content pages (Step 13; AC1.4.1, AC1.4.3, AC1.5.2).** Articles and static pages are content pages and keep their own language.
  - `src/browser/i18n/index.ts` now picks the interface language from `?lang=` (saving it), else the saved choice, else the page language. An unknown value is ignored.
  - It translates only the frame (`[data-rm-frame]` and the skip link) and sets the frame's `lang` and `dir`. `<html lang>` and the article stay in the content language.
  - Switching back to the page language restores the frame. Nothing extra loads when the frame is already in the page language.
  - On every page kind, the footer language row moves `aria-current="true"` to the active language at runtime.
- **Refactor.** One `frameListLink` helper builds the header menu, the footer links and the language row.
  - Deleted `legacyNewsHeader` (`news/legacy-header.ts`) and `news/quick-links.ts`. Knip reported both as unused.
  - The normaliser's old `footer()` is still used by pass 1, so it stays, but it is no longer exported.
  - The `chrome-i18n` strings are still used by pass 1 and by the backfill, so they stay.

## Older news count and body hashes

- **Before:** 560 of the 1,047 news pages had no frame. The plan said 558 of 1,045; the 560 matches FR2.5.
  - Four of these pages have no `-xx` language suffix: `2026-05-04-realtime-pulse.html`, `..._sv.html`, `2026-05-08-realtime-pulse/index.html` and `index_sv.html`.
  - Their language is taken from `_sv.html`, otherwise English. This is a deviation from "language from `langFromNewsFile`".
- **After:** 0 news pages lack the frame.
- **Body hashes:** all 560 match the Step 1 baseline. The test `normalize-older-news.test.ts`, under "the real older news pages against the Step 1 baseline", checks this on every run.
- **Known exceptions:**
  - 6 pages keep an `article-top-nav` nested inside their authored content: mp-defection, parliament-agenda and 2026-02-government-propositions, each in en and sv.
  - 8 pages keep an authored byline `<footer role="contentinfo">`, which now sits inside `main`.
  - 14 pages had a `main` without an id and got `id="main"`.
  - 542 pages got the `main` wrapper.

## Tests

- **Step 2** (before any change): 22 files, 333 tests, all passing.
- **Steps 3–4:** Red 6 failed, then Green. Updated `frame-locales.test.ts` (+5 tests) and `interface-text-checks.test.ts` (+1).
- **Steps 5–6:** Red 6 failed of 20, then 2 contrast failures for the new tokens, then Green. Updated `header.test.ts` (+2), `footer.test.ts` (+5) and `contrast.test.ts` (Subscribe pair).
- **Steps 8–9:** Red because the module was missing, then Green. New `normalize-older-news.test.ts`: 22 tests over 3 fixtures (English, Swedish, no header), the real-page baseline check and two error cases.
- **Step 11:** new `frame-page-set.test.ts`. It failed on 487 render-lib articles and the static pages, then passed after regeneration.
- **Step 13:** new `frame-runtime.test.ts` with 6 tests. Red: 4 failed (the two that passed are guards for `<html lang>` and the unknown value). Green: 6 pass.
- **Final unit-scoped run (Step 14):** 25 files, 377 tests, all passing; with `tests/browser-i18n.test.ts` added, 26 files and 397 tests. Command: `npx vitest run tests/design-foundation tests/chrome-harmonisation.test.js tests/render-lib.test.ts tests/chrome-decomposition.test.ts`.
- **Other targeted runs:** hreflang, public-pages, dashboard pages, i18n-static-pages, vite-plugin-static-pages, no-external-cdn, structured data and backfill. All pass.
- **Existing tests updated on purpose:**
  - `footer.test.ts` "is the same on the homepage, news list, an article, a dashboard and the sitemap": it now compares only the footer-nav links, because the language row differs from page to page. It also checks that each page has 14 language links.
  - `chrome-decomposition.test.ts` "keeps explicit hreflangAlternates in the head only (no footer language row)" was renamed. It now expects the footer language row to link the Swedish file.
  - The Step 10 removals needed no test changes: no test imported the deleted modules.
- **Cypress, new `site-frame.cy.js`:** Step 12 Red was 23 pass and 8 fail. After Step 13, 31 of 31 pass.
- **Cypress regression after Step 13, specs run one at a time:** homepage 13, news-page 54, news-articles 42, frame 24, public-pages 32, accessibility 28, design-foundation 40, and multi-language-sanity 22 (added because the i18n runtime changed). All pass.
  - Run together, Cypress itself crashed in news-page ("* is not a valid URL"). That is a runner error, not a failing test.
- **Step 15:**
  - With `frame.tagline` removed from a temporary copy of `de.json` (ignored under `builds/`, deleted afterwards), `check-interface-text --locales <copy>` exited 1 with "[parity] frame.tagline is missing in de". The real locales pass.
  - `npm run build` succeeded.
- **Full suite not run.** By the person's instruction, the full suite (`npm run test:coverage`, a full Cypress run) was not run in U2. It runs once, just before merge. So no coverage numbers are recorded here.

## Commands

- `npx tsx scripts/normalize-static-html-chrome.ts`. It was run twice; the second run reported 0 changes.
- The page generators: `render-articles --all --lang all`, `generate-news-indexes`, `generate-sitemap-html`, `generate-political-intelligence`, `generate-content-pages`, `generate-learn` and `generate-homepage`. Then the normaliser, `backfill-translated-chrome`, `strip-legacy-chrome-script-tags`, `i18n-static-pages`, `check-interface-text` and `fix-hreflang --write`.
- `npx vite build`, `npx vite preview --port 4173`, and `npx cypress run --spec …`.
- `npm run build`.
- `npx knip`, `npx tsc --noEmit -p tsconfig.scripts.json` and `npx eslint`.

## Open items

1. **Step 13 was blocked at first.** The fix needed browser code that the original plan did not allow. The person widened the step, and it is now done (see above).
2. **`npm run build` timestamps.** The Step 15 `npm run build` rewrote build timestamps in 761 generated files. The coordinator discarded them; they were never committed.
3. **The Step 11 regeneration also changed timestamps.** It updated `og:updated_time` and `article:modified_time`, and the U1 theme-init comment, in the 487 articles. Those changes were committed with Step 11.
4. **The stale comment in `cypress/e2e/frame.cy.js`** about older articles without the frame has been fixed.
5. **Content-page picker.** On an article, picking a language from the header picker still goes to the article's own English or Swedish file, or to the news list with `?lang=` for other languages. This is the switcher's existing behaviour, which U2 did not change. The footer language row is the path that keeps the article.
6. **Traceability gaps left for later units:** AC1.7.1, AC1.7.2 and AC2.4.2.
