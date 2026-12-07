# U1 · u1-foundation: code summary

Unit U1 of the US-0405 design overhaul. I followed the approved 18-step plan with TDD: a failing test, then the change, then a refactor. All 18 steps are ticked in `code-generation-plan.md`. Steps 1 to 10 were done in an earlier session; this summary covers the whole unit.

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
