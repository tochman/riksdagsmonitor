# U1 · u1-foundation: code summary

Unit U1 of the US-0405 design overhaul. I followed the approved plan with TDD: a failing test, then the change, then a refactor. Steps 1 to 18 were built and committed in earlier attempts. Steps 19 to 21 repair Build and Test loop-back 2 (fonts moving the article when they load); see "Loop-back 2 repair" below. All 21 steps are ticked in `code-generation-plan.md`.

## What was built

- **Cascade layers (US1.1, ADR-001).** `styles.css` now contains only:
  - the layer statement `@layer legacy, foundation, components, pages;`;
  - the layered imports.

  The `legacy` layer is still declared but empty. The Vite build keeps this order (Step 17).
- **Theme decided by `data-theme` alone (US1.11, ADR-004).**
  - `js/theme-init.js` uses the saved choice. With no saved choice it uses the computer's `prefers-color-scheme`, and with neither it starts light. An invalid saved value is removed.
  - The fallback copy in `scripts/shared/theme-init.ts` matches.
  - `scripts/strip-legacy-chrome-script-tags.ts` re-inlines the script into older pages.
  - No rule reads `prefers-color-scheme` any more: 48 blocks were removed. The dark tokens follow `design-system-mapping.md`.
- **One card grid and ruled, stacked tables (US1.3).**
  - `.rm-card-grid` holds the shared columns (`repeat(auto-fill, minmax(min(100%, 16rem), 1fr))`) and gap. The older card groups share that one rule: hub tiles, homepage steps, dashboard grids, the political-intelligence and policy grids, and the reader-guide grid.
  - Cards shrink with the grid and wrap long words.
  - `.rm-table` has a 4 px ink top rule and a 1 px header rule. Below 600 px its rows stack as label and value pairs, using `data-label`.
- **Older rules deleted (US1.2, FR1.5, NFR6).**
  - About 13,400 lines of older rules are gone from `styles.css`.
  - What pages still needed was rebuilt from the `--rm-*` tokens in `styles/foundation/`:
    - element defaults (body, the heading serif with `hyphens: none`, links, images, tables);
    - states the scripts switch (`.hidden`, `html.rm-i18n-pending body`, `.back-to-top.visible`, `.error-message:not(:empty)`, `.dashboard-loader` and `.dashboard-error`, the news-list loading placeholders);
    - chart box heights, which Chart.js and D3 need;
    - article table scrolling and the reader-guide table;
    - heading anchors;
    - page edges for the article and news-list boxes;
    - a plain ruled look for every older card.
  - The older banner picture is hidden with `.hero-banner { display: none }` (AC1.2.2: no banner image is shown). The pages drop it from their markup in U4, U5 and U8.
  - The article components (`swot.css`, `dashboard.css`, `mindmap.css`, `article-scannability.css`) and the type theme (`article-types.css`) now use only `--rm-*` tokens. They have no glyph markers (the table-of-contents chevron is drawn with CSS borders), no tinted or rounded panels, no glow and no hover lift.
  - The dashboard scripts still read some older custom properties: `--text-color`, `--border-color`, `--card-bg`, `--text-secondary`, `--accent-color`, `--primary-color` and `--card-shadow`. These are now aliases of the tokens in `tokens.css`, so the charts follow the theme.
- **Shared edges (AC1.1.2).**
  - The header and footer use the page gutter (`--rm-space-5`) at every width.
  - The long-text and article boxes keep the page edges, and their text keeps the readable line length (`--rm-measure`).

## Files changed

The full list is in `source-manifest.json`. The main files:

- **Stylesheets:** `styles.css`, the six `styles/foundation/*.css` files, the four `styles/components/*.css` files and `styles/themes/article-types.css`.
- **Theme script:** `js/theme-init.js`, `scripts/shared/theme-init.ts`, `scripts/strip-legacy-chrome-script-tags.ts` and `scripts/render-lib/chrome/head.ts`.
- **Pages with the re-inlined theme script, committed:** `index.html`, `politician-dashboard.html`, `dashboard/index.html` and 13 `dashboards/*.html`. The demo-data notice on `politician-dashboard.html` also moved to tokens, because axe flagged its contrast once the dark ground was gone.

## Tests added and updated

New tests:

- `tests/design-foundation/css-baseline.json`: the CSS baseline per page kind (Step 1).
- `tests/design-foundation/cascade-layers.test.ts`: 6 checks on the source and 3 on the built CSS (Steps 3 and 17).
- `tests/design-foundation/theme-rule.test.ts`: 6 tests (Step 7).
- `tests/design-foundation/grid-tables.test.ts`: 6 tests (Step 9).
- `tests/design-foundation/legacy-removed.test.ts`: 7 tests (Step 11).
- `cypress/e2e/design-foundation.cy.js`: 40 tests. It covers 4 pages, each at 360 and 1600 px, with 5 checks each (Step 14).

Existing tests I updated on purpose:

- **`tests/design-foundation/theme-init.test.ts` and `tests/theme-init-ssot.test.ts`:** the old "light by default" tests now require the computer's setting when nothing is stored. I also added a fallback-copy check and a check that the inlined script bytes are identical on every page.
- **`tests/design-foundation/tokens.test.ts` and `contrast.test.ts`:**
  - the old dark values (`#8a94a3`, `#12161c`, `#e8ebf0`, `#b7bfcb`) are replaced by the mapping values;
  - the tests now cover the notice and error tokens;
  - the 3:1 check on the dark rule is removed, because the rule is now decorative.
- **`tests/chrome-harmonisation.test.js`:** it pinned the deleted "cross-family chrome harmonisation" block in `styles.css`. It now pins that the block is gone and that `styles/foundation/frame.css` styles the header and footer with tokens only, 44 px touch targets, a focus outline, motion only under `prefers-reduced-motion: no-preference`, and no `!important`.
- **`tests/render-lib.test.ts`:** reads the reader-guide table rules from `styles/foundation/pages.css` instead of `styles.css`.
- **`tests/design-foundation/legacy-removed.test.ts`, hero check:** after its Red run I narrowed this check so it allows exactly one banner rule, `.hero-banner { display: none }`, which hides the banner as AC1.2.2 requires. Any other declaration on a banner selector, and any hero gradient or `url()`, still fails.
- **`cypress/e2e/members.cy.js`, account deletion:** the test now waits for the account script to show the plan before it clicks. The older stylesheet's background images used to delay the page's load event. Without them, the click landed before the lazily loaded script had attached its handler. This was a race in the test, not a behaviour change.

## TDD record (Red results)

| Step | Red result |
|---|---|
| 3 | 5 failed, 1 passed |
| 5 | 7 failed, 7 passed |
| 7 | 10 failed, 126 passed |
| 9 | 6 of 6 failed |
| 11 | 6 failed, 1 passed |
| 14 | 5 failed, 35 passed: the edge check failed at 360 px on every page and at 1600 px on the long-text page |

Step 17 is a build check rather than a Red step: it passed on its first run, which confirms the order.

## Commands

- **Targeted unit tests:** `npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts`, plus `tests/chrome-harmonisation.test.js` and `tests/dashboard-framework`. Last run: 32 files, 248 tests, all passing.
- **Build:** `npx vite build`, then `npm run postbuild`, then `npx vite preview --port 4173`.
- **Cypress, per page kind:**
  - homepage: `homepage.cy.js`;
  - news list: `news-page.cy.js`;
  - article: `news-articles.cy.js`;
  - dashboard: `dashboard-page.cy.js`, `dashboards.cy.js`, `dashboard-framework.cy.js`, `dashboards-no-scroll.cy.js` and `politician-dashboard.cy.js`;
  - members: `members.cy.js`;
  - static pages: `public-pages.cy.js`, `sitemap.cy.js`, `subscribe.cy.js`, `frame.cy.js` and `accessibility.cy.js`;
  - the foundation itself: `design-foundation.cy.js`.

  All of these pass. In the final re-run (Step 16), all 314 tests across homepage, dashboards, dashboard page, news list, articles, frame, public pages and design foundation passed.
- **Full suite:** `npm run test:coverage` gave 358 files passed and 1 skipped, and 6,027 tests passed and 1 skipped. Coverage: statements 89.16 %, branches 79.68 %, functions 92.31 %, lines 90.77 %. All four are above the 80/80/70/70 floor.
- **Type checks:** `npx tsc --noEmit -p tsconfig.browser.json` and `-p tsconfig.scripts.json` are clean.

## CSS bytes per page kind

"Before" is the CSS each page kind loaded before U1. "After" is the built shared sheet plus the page's own CSS. The built `dist/assets/styles.css` went from 307,148 to 60,096 bytes. The Lightning CSS source bundle went from 307,755 to 59,862 bytes.

| Page kind | Page measured | Before | After |
|---|---|---|---|
| Homepage | `index.html` | 307,148 | 60,096 |
| News list | `news/index.html` | 307,148 | 60,096 |
| Article | `news/2026-06-13-realtime-monitor-en.html` | 307,148 | 60,096 |
| Dashboard | `dashboard/index.html` (hub) | 321,210 | 74,158 |
| Dashboard | `politician-dashboard.html` | 309,380 | 62,369 |
| Members | `members/index.html` | 307,148 | 60,096 |
| Static | `political-intelligence.html` | 317,342 | 70,290 |
| Static | `sitemap.html` | 310,192 | 63,140 |

## Loop-back 2 repair: fonts swap in without moving the page (Steps 19–21)

Build and Test run 2 measured `/news/2026-02-10-biodiversity-citizenship-en.html` at 87 on mobile Lighthouse performance, with CLS 0.255 on `div.article-content`. The web fonts use `font-display: swap`; Source Serif 4 is wider than the fallback the browser drew first, so the long `h1` went from 6 to 7 lines when the font arrived and pushed the article down by one line (39.6 px).

### What changed

Only `styles/foundation/tokens.css` in product code:

- Three local-only fallback faces, each scaled with `size-adjust` and given the web font's vertical metrics with `ascent-override`, `descent-override` and `line-gap-override`:
  - `'Source Serif 4 Fallback'`: `local('Georgia')`, overrides for Georgia.
  - `'Source Serif 4 Fallback Times'`: `local('Times New Roman')`, `local('TimesNewRomanPSMT')`, `local('Liberation Serif')`, `local('Tinos')`, overrides for Times New Roman. The last two fonts are metric-compatible with Times New Roman.
  - `'Public Sans Fallback'`: `local('Arial')`, `local('ArialMT')`, `local('Helvetica')`, `local('Liberation Sans')`, `local('Arimo')`, overrides for Arial. Liberation Sans and Arimo are metric-compatible with Arial, and Helvetica has the same widths.
- The stacks:
  - `--rm-font-heading: 'Source Serif 4', 'Source Serif 4 Fallback', 'Source Serif 4 Fallback Times', Georgia, serif;`
  - `--rm-font-text: 'Public Sans', 'Public Sans Fallback', system-ui, sans-serif;`
- Nothing else changed: no new download, `font-display` is still `swap`, and the four web-font faces are untouched.

**Deviation from the plan: three faces instead of two.** One face cannot carry correct overrides for both Georgia and Times New Roman, because Times is about 9 % narrower. If a face's local fonts are all missing, the browser skips that face and moves to the next family in the stack. So Georgia is used where it exists (iOS, macOS, Windows), and a Times clone with its own numbers is used elsewhere (Linux, ChromeOS, and this test machine). The Georgia-first order from the plan is kept.

### How the numbers were worked out

Formulas (the method Capsize and Next.js use):
- `size-adjust = (webAvg / webUPM) / (localAvg / localUPM)`
- `ascent-override = webAscent / webUPM / size-adjust`
- The descent and line-gap overrides are worked out the same way from the web font's descender and line gap.

"Avg" is the average width of a letter, weighted by English letter frequency over a to z and the space (Capsize's `xWidthAvg`). Vertical metrics are the hhea values. Both web fonts set `USE_TYPO_METRICS`, and their typo values equal their hhea values.

| Font | unitsPerEm | ascent | descent | line gap | xWidthAvg | Source |
|---|---|---|---|---|---|---|
| Source Serif 4 | 1000 | 1036 | −335 | 0 | 476 | Read from `public/fonts/source-serif-4-latin-wght-normal.woff2` (head, hhea, OS/2, cmap, hmtx), default instance (wght 400) |
| Public Sans | 2000 | 1900 | −450 | 0 | 908 | Read from `public/fonts/public-sans-latin-wght-normal.woff2`, default instance |
| Georgia | 2048 | 1878 | −449 | 0 | 904 | Published constants as given in the repair brief (Capsize metrics). Not checked here: Georgia is not installed on this machine |
| Times New Roman | 2048 | 1825 | −443 | 87 | 819 | Read from `/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf`, which is metric-compatible with Times New Roman |
| Arial | 2048 | 1854 | −434 | 67 | 904 | Published constants from the brief. Confirmed by reading `LiberationSans-Regular.ttf` (Arial-compatible), which gave the same values, xWidthAvg 904 included |

The fonts were read with a scratch WOFF2/TTF table reader I wrote under the gitignored `builds/font-metrics/`, which uses Node's built-in Brotli. No font-metric package is installed, and none was added.

| Fallback face | size-adjust | ascent-override | descent-override | line-gap-override |
|---|---|---|---|---|
| Source Serif 4 Fallback (Georgia) | 107.84 % | 96.07 % | 31.07 % | 0 % |
| Source Serif 4 Fallback Times | 119.03 % | 87.04 % | 28.14 % | 0 % |
| Public Sans Fallback (Arial) | 102.85 % | 92.36 % | 21.88 % | 0 % |

`tests/design-foundation/font-fallback.test.ts` works these numbers out again from the metric table and fails if `tokens.css` drifts from them by more than 0.05 percentage points.

### Which local font the measurements used, and how representative they are

- **On this test machine (Linux),** the only candidates installed are Liberation Serif and Liberation Sans. Georgia, Times New Roman, Arial, Helvetica, Tinos and Arimo are all missing (`fc-list`). So the Cypress check and the Lighthouse runs drew headings in `'Source Serif 4 Fallback Times'` (Liberation Serif) and text in `'Public Sans Fallback'` (Liberation Sans). The measured `h1` font was `600 36px "Source Serif 4", "Source Serif 4 Fallback", …`.
- **iOS, macOS and Windows** have Georgia and Arial (Helvetica on Apple), so they use the Georgia and Arial faces. Their numbers rest on the same formulas. They were not measured here, because those fonts are not on this machine. The Georgia constants come from the brief and are not checked here.
- **Android** has none of these fonts or their clones. It falls through to its own serif and sans (Noto Serif and Roboto) without overrides. Android visitors therefore still see some shift when the fonts swap in, smaller than before only where the fonts happen to be close. A Noto Serif or Roboto face would need its own metrics; that is left open.
- **The overrides are computed for weight 400.** Headings are weight 600, and the fallback draws them with synthetic bold. At 412 px the measured heading shift was still 0 px on both articles, so no faces per weight were added.
- **Text further down the page.** The document height still changes a little after the swap (older article 8,490 → 8,595 px; newer article 107,686 → 108,842 px), because body text far below the fold rewraps slightly. That content is outside the first screen, so it does not count towards CLS while it is off screen.

### Tests: red, then green

| Test | Red (before the CSS change) | Green |
|---|---|---|
| `tests/design-foundation/font-fallback.test.ts` (new, 4 tests) | 4 of 4 failed: no `Source Serif 4 Fallback` or `Public Sans Fallback` face; the stack was `'Source Serif 4', Georgia, serif`; no fallback faces | 4 of 4 pass |
| `cypress/e2e/design-foundation.cy.js`, new block "Web fonts swap in without moving the article", 2 tests at 412 px | Both failed. Older article: `h1` 237.6 → 277.2 px, body top 580.1 → 619.7 px. Newer article (`2026-06-13-realtime-monitor-en`): `h1` 118.8 → 158.4 px, body top 1,545.6 → 1,585.2 px. Fonts blocked → fonts loaded in each case | Both pass. Height and body top are the same with fonts blocked and loaded: older article 277.16 px and 619.73 px, newer article 158.38 px and 1,585.16 px (0 px difference) |
| Unit-scoped command `npx vitest run tests/design-foundation tests/theme-init-ssot.test.ts` | — | 25 files, 205 tests pass |
| Full `cypress/e2e/design-foundation.cy.js` | — | 213 of 213 pass (6 min 11 s) |

The Red runs and the iterations on the new Cypress check used a gitignored copy of the new block (`builds/font-metrics/font-swap-scratch.cy.js`). The repo has no Cypress grep plugin, and the full spec covers 16 pages at 2 widths. After the fix, the full spec ran once.

Existing test updated on purpose: in `cypress/e2e/design-foundation.cy.js`, `ALLOWED_FONTS` now also lists the three fallback families. The U9 check "only the two font families" reads `document.fonts`, which now holds the local fallback faces. They download nothing: `font-fallback.test.ts` checks that every fallback `src` is `local()` only.

### Lighthouse after the repair (Step 21)

Build: `npx vite build`, then `npm run postbuild`. Then `npm run lighthouse:batch -- --sample --port 4176` (mobile, Lighthouse 13.7.0, commit `8f20674981`-dirty):

| Page | Performance | Accessibility |
|---|---|---|
| `/index.html` | 100 | 100 |
| `/news/index.html` | 99 | 100 |
| `/news/2026-06-13-realtime-monitor-en.html` | 100 | 100 |
| `/news/2026-02-10-biodiversity-citizenship-en.html` | **100** (was 87) | 99 |
| `/dashboard/index.html` | 100 | 100 |
| `/dashboards/parties.html` | 98 | 100 |
| `/politician-dashboard.html` | 100 | 100 |
| `/political-intelligence.html` | 87 (baseline 80; accepted as an existing problem in the Run 2 decision) | 100 |
| `/sitemap.html` | 99 | 100 |
| `/learn/index.html` | 100 | 100 |
| `/subscribe/index.html` | 97 | 100 |
| `/sign-in/index.html` | 97 | 100 |
| `/account/index.html` | 93 | 100 |
| `/members/index.html` | 98 | 100 |
| `/privacy.html` | 100 | 100 |
| `/open-data/index.html` | 100 | 100 |

The batch reported 16 pages measured, none failed, and none dropped from the baseline. The one page below 90 is `/political-intelligence.html`.

Biodiversity article, single run (`npx lighthouse … --form-factor=mobile`, against `npx vite preview --port 4177`; report in `builds/lighthouse/biodiversity-loopback2.json`): performance 100, **CLS 0.0005** (was 0.255), LCP 1.3 s, TBT 0 ms.

## Left open

- **Knip, unlisted dependencies.** The new tests import `postcss` and `lightningcss`. Both are installed only as transitive dependencies of Vite, so Knip's blocking job reports them as unlisted dependencies. Fixing this means adding them to `devDependencies`, which needs an `npm install` that the plan does not name, so I did not do it. Knip's blocking job already fails on `main` for three unused devDependencies (`@fontsource-variable/public-sans`, `@fontsource-variable/source-serif-4`, `axe-core`).
- **Regenerated pages left uncommitted.** Re-inlining the theme script also changed pages that already had the person's uncommitted changes when U1 started:
  - the news pages, through the normaliser;
  - learn, members, account, sign-in, subscribe, open-data, privacy, sitemap and political-intelligence, through their generators and the remaining prebuild steps.

  I left these uncommitted. Their only change from U1 is the theme script line. The check that the inlined script bytes are identical on every page reads the HTML on disk, so CI fails until these pages are committed or rebuilt.
- **Page markup that later units still own.** Pages now render on the foundation, but their own markup is unchanged until U2 to U8:
  - the hero banner `<picture>`, which is hidden;
  - the older chrome on 556 older news pages;
  - inline `<style>` blocks in some pages, such as the politician page and the hub, which still use older variables with fallbacks.
- **US-0405 status.** US-0405 was already 🚧 In progress in its status marker, the epic's **Status** line and its `docs/FEATURES.md` row, so I changed nothing there.
