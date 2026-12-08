# Code Summary: U8 u8-static-pages

U8 brings the remaining static pages into Direction A. Privacy and open data follow their boards, and the politician dashboard, political-intelligence and site map pages, which have no board, get the foundations and the frame without the banner picture. It covers US1.10 AC1.10.1 and AC1.10.2, FR3.6, FR3.7 and the open data part of ADR-005. All 17 plan steps are done.

## Files

**Modified (generators):**
- `scripts/generate-content-pages/open-data.ts`:
  - `OpenDataEntry` (it replaces `OpenDataFile`) adds `format`, `builtAt`, `licenceUrl` and `sourceCredit`.
  - `listOpenDataFiles(dir, { hrefBase, buildDate })` needs a `YYYY-MM-DD` build date. It throws `OpenDataError` for a bad date, a missing folder, or a folder with no CSV.
  - The page follows `A-OpenData`: the lead, a contents list (Where the data comes from, The files, Using the data), the licence sentence linking to the Riksdag's open data terms, and the source credit linking to the CIA project.
  - The downloads table is a ruled `.rm-table` with a caption and the columns Dataset, Format, Size, Last updated (`<time datetime>`) and Download.
  - Every value cell has `data-label` plus `data-i18n-attr="data-label:openData.*"`.
  - Each download link names its file (visually hidden) and carries `data-testid="open-data-download"`.
  - New constants: `RIKSDAGEN_OPEN_DATA_TERMS_URL` and `CIA_SOURCE_CREDIT`.
- `scripts/generate-content-pages/privacy.ts`: the companies list in "Who handles it for us" is now a ruled `.rm-table` (a caption, Company / What it does headers, row headers and `data-label` cells) in English and Swedish. Read row by row, it gives the same sentences as before, so the recorded text hash matches. `GenerateContentPagesOptions` needs `buildDate`.
- `scripts/generate-content-pages/cli.ts`: `runGenerateContentPages(paths, buildDate)`. The build date comes from `buildDateFor(env)`: `SOURCE_DATE_EPOCH` when it is set, otherwise today in UTC. The prebuild's `npx tsx scripts/generate-content-pages.ts` therefore passes the build's date.
- `scripts/political-intelligence/render/page.ts`:
  - `heroBanner: false`, and no `extraStyle`.
  - The subtitle is `.rm-lead`.
  - The catalog cards sit in `.rm-card-grid`.
  - No emoji icons in the headings or in the older-days summary.
  - A new `sectionStart()` helper removes the three repeated section openings.
- `scripts/political-intelligence/render/grid.ts`: no decorative icon on a card.
- `scripts/political-intelligence/render/daily-day.ts`: no ▸ marker in the artifact summary.
- `scripts/sitemap-html/render/page.ts`:
  - `heroBanner: false`.
  - The inline stylesheet is removed.
  - The lead is `.rm-lead`.
  - The language lists use the class `sitemap-language-list`, so they no longer collide with the frame's `language-grid`.
- `scripts/political-intelligence/index.ts`: the `PI_EXTRA_STYLE` re-export is removed.

**Deleted:** `scripts/political-intelligence/render/style.ts`. Nothing used it once the page stopped using it. The deletion is staged with `git rm`.

**Modified (browser code, as the person decided on 2026-12-07):** `src/browser/i18n/index.ts`: `data-label` is an allowed translated attribute. The stacked phone-row labels on open data and privacy, and on U7's Subscribe table, now show in the reader's language.

**Modified (CSS):**
- `styles/foundation/pages.css`:
  - the open data block: the row header's name and path only, since the table rules come from `.rm-table` (the `.rm-open-data-table` rules are deleted)
  - a new `.pi-*` block
  - a new `.sitemap-*` block (the FAQs share rules)
  - all of it on tokens, logical properties and fine rules, with no gradient, shadow or radius
- `styles/foundation/layout.css`: the unused `.pi-grid` is removed from the card-grid list.

**Modified (pages):**
- `politician-dashboard.html`: the banner picture is removed. The old head rules that overrode the foundation are deleted from the inline `<style>`: `.dashboard-container`, `.dashboard-header`, `.dashboard-grid`, `.chart-card`, `.chart-card::before`, `.chart-card h2`, `.loading-spinner`, `.error-message`, the `.top10-list` item, rank, name, party and score rules, and the `.dashboard-grid` media rule. The functional `.chart-wrapper` heights, `.chart-card-spacing`, the token-based `.wip-banner` rules and the `.top10-list` list reset are kept. `<main>`, the dashboard section and the scripts are unchanged; the recorded hashes match.
- Regenerated: `privacy.html`, `privacy_sv.html`, `open-data/index.html`, `political-intelligence.html`, `political-intelligence_sv.html`, `sitemap.html`, `sitemap_sv.html`.

**Modified (texts):** `src/browser/i18n/locales/*.json` (14 files), `openData.*` only. Twelve new keys, AI-drafted in all 14 languages: `toc`, `sourceTitle`, `licence`, `licenceLink`, `credit`, `filesTitle`, `caption`, `dataset`, `format`, `lastUpdated`, `useTitle`, `use`. `openData.file` is removed because nothing uses it any more.

**Tests:**
- New:
  - `tests/public-pages/static-pages-hooks.json`, the Step 1 baseline
  - `tests/public-pages/long-text-direction-a.test.ts` (9 cases)
  - `tests/public-pages/no-board-pages.test.ts` (7)
  - `tests/public-pages/static-pages-styles.test.ts` (6)
  - `cypress/e2e/static-pages-direction-a.cy.js` (6 checks × 2 widths × 2 themes = 24)
- Changed:
  - `tests/public-pages/open-data.test.ts`: 6 new, and the existing tests pass a build date
  - `tests/public-pages/privacy.test.ts`: passes the build date
  - `tests/generate-sitemap-html.test.ts`: see Deviations 1
  - `tests/browser-i18n.test.ts`: 1 new, for `data-label`

## Key decisions

- **"Last updated" is the build date** (Refined Mockups Q2). It is ISO `YYYY-MM-DD` inside `<time>`, written left to right, which reads the same in all 14 languages. Tests inject a fixed date.
- **Open data is not `.rm-page--long-text`.** The board has the text at the reading measure and the table across the page width. The table is not wrapped in `.rm-table-scroll`, because its rows stack below 600 px.
- **Licence and credit are page-level paragraphs, not a table column.** This follows the plan's five columns. Each entry still carries `licenceUrl` and `sourceCredit` (ADR-005).
- **Text hashes ignore decoration and the new labels.** They cover the visible text of `<main>` without `aria-hidden` elements, captions and `thead`. Removing decorative icons and adding the table labels therefore leaves them unchanged.

## Test results

| Step | Run | Result |
|---|---|---|
| 2 baseline | unit-scoped (8 files) | 1 failed, 363 passed: a failure that was there before U8 (Deviations 1). After the fix, 364 passed |
| 3 Red | + open-data | 5 failed, 365 passed (the ADR-005 test already passed, as a guard) |
| 4 Green | + cli-runners | 376 passed |
| 5 Red | + long-text-direction-a | 7 failed, 372 passed (the text hash and no-style tests passed already) |
| 6 Green | same | 379 passed; check-interface-text passes |
| 7 Red | + no-board-pages | 4 failed, 382 passed |
| 8 Green | same | 386 passed |
| 9 Red | + static-pages-styles | 1 failed (the sitemap's inline style), 391 passed. The PI rules were already written on tokens in Step 8 |
| 10 Green | unit-scoped | 392 passed |
| 11 Refactor | + cli-runners; tsc (scripts); eslint | 398 passed; clean |
| 13 Red | static-pages-direction-a.cy.js against a build from before the Step 12 regeneration | 16 failed, 8 passed of 24 (the politician checks passed already, because Step 8 had removed its banner) |
| 14 first Green | same, after regeneration | 22 passed, 2 failed (axe contrast on the politician page's old `.error-message` at 360 px); stopped and reported |
| 14 label Red | tests/browser-i18n.test.ts | 1 failed, 20 passed |
| 14 label Green | same | 21 passed |
| 14 Green | static-pages-direction-a.cy.js | 24 passed |
| 15 | unit-scoped + browser-i18n + cli-runners (13 files) | 419 passed; tsc (scripts, browser) and eslint clean |
| 15 | public-pages.cy.js / sitemap.cy.js / politician-dashboard.cy.js, one at a time | 32/32, 28/28, 34/34 passed |
| 16 | check-interface-text; htmlhint on the U8 pages; vite build | passed; no errors; built (22/22 public pages get the stylesheet rewrite) |

**Not run:**
- the full Vitest suite, coverage and the full Cypress suite, as the brief says
- other units' style tests (`tests/design-foundation`, `homepage-styles`, `news-styles`), although they read `pages.css` and `layout.css`. Removing `.pi-grid` from `layout.css` doesn't affect `homepage-layout.test.ts`, which only checks that the homepage markup has no such class.

The 80/80/70/70 coverage floor and a full run are left to Build and Test. The minified CSS bundle is far below the recorded baseline: about 70 kB against 307,755 bytes. The political-intelligence page's own inline CSS, about 10 kB, is gone.

## Deviations

1. **The baseline had a failure from before U8.** `tests/generate-sitemap-html.test.ts` ("should include hreflang tags") failed because of U2's footer language row, whose links carry `hreflang="nb"` and others. The assertion now checks only the `<link rel="alternate">` tags.
2. **The sitemap's inline stylesheet was moved too** (into `.sitemap-*` in `pages.css`, under the long-text area). This was driven by the Step 9 test. Its `language-grid` class was renamed.
3. **Decorative icons were removed** from the PI headings, the cards and the older-days summary, along with the ▸ marker.
4. **Two changes the person decided on 2026-12-07:** the politician page's old head rules (Step 14), and `data-label` in `src/browser/i18n/index.ts` (Step 14, test first).
5. **Cleanup the plan intends:** `render/style.ts` and its re-export are deleted, and `.pi-grid` is gone from `layout.css`.
6. **`openData.*` is still not in `i18n/text-rules.json` `checkedKeys`,** which no file in this unit may change. So the jargon, approval and native checks don't cover these texts yet.
7. **Step 12 rewrote other units' pages.** The shared regeneration also rewrote these pages, with only the `og:updated_time` changing. They are not U8's, and they are left as they are for the coordinator: `account/index.html`, `sign-in/index.html`, `subscribe/index.html`, `members/index.html`, `members/briefings/index.html`, `members/forecasts/index.html`, `members/saved-searches/index.html`, `members/voting-history/index.html`.
8. **Licence URL still to confirm:** `https://www.riksdagen.se/sv/dokument-och-lagar/riksdagens-oppna-data/`, taken from the board. The maintainer confirms the exact terms before release.
