# Developer Code Scan: design overhaul (US-0405)

Focused scan for intent `design-overhaul`, Standard depth, at snapshot commit `418d96093858c2b8689ea61f419ffc44a1be436b` (2026-12-06). The scan read files as they are on disk. The working tree holds an uncommitted prebuild run: about 1,043 `news/*.html` files and the generated pages' `og:updated_time` stamps differ from `HEAD`. No tests, builds or programs were run.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `styles.css` (cascade order, `@import` block, root tokens, element rules for `html`, `body`, headings, `ul li`, `section`, `footer`, `.card`/`.cards`, hero banner, dark-mode blocks, article section counter, content-width rules)
  - `styles/foundation/` (tokens.css, base.css, layout.css, frame.css, pages.css, dashboard.css)
  - `i18n/` (copy-approvals.json, native-checks.json, jargon-terms.json, text-rules.json)
  - `index.html`
  - `privacy.html`
  - `dashboard/index.html`
  - `dashboards/attendance.html`
  - `learn/index.html`
  - `subscribe/index.html`
  - `account/index.html`
  - `sign-in/index.html`
  - `members/index.html`
  - `members/voting-history/index.html`
  - `src/browser/frame/`
  - `src/browser/i18n/` (runtime, head script, languages, switcher; the 14 locale files by key structure)
  - `src/browser/home/`
  - `src/browser/main.ts`
  - `src/browser/i18n-entry.ts`
  - `src/browser/shared/theme.ts`
  - `scripts/render-lib/chrome.ts`
  - `scripts/render-lib/chrome/header.ts`
  - `scripts/render-lib/chrome/footer.ts`
  - `scripts/render-lib/chrome/frame-text.ts`
  - `scripts/generate-homepage/render.ts`
  - `scripts/generate-learn/render-index.ts`
  - `scripts/i18n-static-pages.ts`
  - `scripts/normalize-static-html-chrome/modern/migrate.ts`
  - `scripts/normalize-static-html-chrome/targets.ts`
  - `scripts/copy-vendor-fonts.ts`
- **Skimmed only**:
  - `styles/components/`, `styles/themes/` (headers and token use only)
  - `dashboard/styles.css`
  - `dashboards/` (body class, stylesheet, main and card classes of all 13 pages; one read in full)
  - `news/` (body classes, frame presence per file, `news/index.html` layout; generated output)
  - `learn/` lesson pages, `members/` sub-pages other than voting history, `open-data/index.html` (structure only)
  - `privacy_sv.html` (same template as `privacy.html`)
  - `src/browser/billing/`, `src/browser/members/`, `src/browser/sign-in/`, `src/browser/news/`, `src/browser/dashboard-framework/`, `src/browser/dashboard-views/`, `src/browser/shared/analytics/`, `src/browser/cia/`, `src/browser/dashboards/` (module headers and imports only)
  - `scripts/generate-homepage/` (other files), `scripts/generate-learn/` (other files), `scripts/generate-content-pages/`, `scripts/normalize-static-html-chrome/` (other files), `scripts/render-lib/chrome/head.ts`, `scripts/interface-text/`, `scripts/shared/theme-init.ts`, `scripts/backfill-translated-chrome.ts`, `scripts/strip-legacy-chrome-script-tags.ts`, `scripts/fix-hreflang.ts`, `scripts/generate-news-indexes/template/`
  - Outside the snapshot paths, noted for context only: `package.json` scripts and versions, `vite.config.js` page inputs, `supabase/functions/` (folder names), `politician-dashboard.html`, `political-intelligence.html`, `sitemap.html` (body class and frame only)
  - Tests (names, a few assertions): `tests/design-foundation/`, `tests/public-pages/`, `tests/dashboard-framework/styles.test.ts`, `tests/i18n-static-pages.test.ts`, `tests/no-external-cdn.test.ts`, `cypress/e2e/frame.cy.js`, `cypress/e2e/homepage.cy.js`, `cypress/e2e/public-pages.cy.js`
- **Left out**:
  - `node_modules/`
  - `dist/`
  - `builds/`
  - `public/fonts/` (gitignored copies made by `scripts/copy-vendor-fonts.ts`)
  - `docs/api/`, `docs/coverage/`, `docs/test-results/` (generated reports)
  - AI-DLC's own install and workspace (`.claude/`, `aidlc/`)

### Packages Found
- `riksdagsmonitor` (root `package.json`) — static site plus published browser library — TypeScript, HTML, CSS — one package; no workspaces.
- `src/browser/frame/` — browser module — TypeScript — wires the shared page frame: skip link, theme switch, signed-in state.
- `src/browser/i18n/` — browser module — TypeScript plus 14 JSON locales (1,175 lines each, 19 namespaces) — i18next interface translation and language picker.
- `src/browser/home/` — browser module — TypeScript — homepage "This week" language switch, search, save search.
- `styles/foundation/` — stylesheet layer — CSS — Direction A tokens, element defaults, page shells, frame, public pages, dashboard section.
- `scripts/render-lib/chrome/` — build module — TypeScript — writes `<head>`, frame header and frame footer for every generated page.
- `scripts/generate-homepage/`, `scripts/generate-learn/`, `scripts/generate-content-pages/` — build modules — TypeScript — write the homepage `<main>`, Learn pages, privacy, open data, Subscribe, account, sign-in and members pages.
- `scripts/normalize-static-html-chrome/` — build module — TypeScript — puts the frame on the hand-maintained homepage, dashboard hub, politician dashboard and 13 dashboard pages.
- `scripts/i18n-static-pages.ts` — build script — TypeScript — adds the language head script and `?lang=` alternates to the 19 pages translated in the browser.

### Build System
- **Type**: npm scripts with Vite 8.3.6; TypeScript CLIs run through `tsx`.
- **Config Files**: `package.json`, `vite.config.js`, `tsconfig.browser.json`, `tsconfig.scripts.json`, `.gitignore` (ignores `/public/fonts/`).
- **Build Dependencies**: `prebuild` runs, in order and among others: `copy-vendor-fonts.ts` → … → `render-articles.ts` → `generate-news-indexes` → `generate-sitemap-html.ts` → `generate-political-intelligence.ts` → `generate-content-pages.ts` → `generate-learn.ts` → `generate-homepage.ts` → … → `normalize-static-html-chrome.ts` → `backfill-translated-chrome.ts` → `strip-legacy-chrome-script-tags.ts` → `i18n-static-pages.ts` → `check-interface-text.ts` → `fix-hreflang.ts --write`. Every generator imports `scripts/render-lib/chrome/` for the frame, and the header builder imports `src/browser/frame/current-section.ts` and reads the locale files through `frame-text.ts`.

### APIs Discovered
- Browser-to-account HTTP API (served by `supabase/functions/`, not analyzed) — called from `src/browser/frame/session-state.ts`, `src/browser/billing/`, `src/browser/members/`, `src/browser/sign-in/`, `src/browser/home/save-search.ts` — 11 paths: `/api/session`, `/api/subscription-status`, `/api/billing-checkout`, `/api/billing-portal`, `/api/auth-sign-in`, `/api/saved-searches`, `/api/members-briefings`, `/api/members-file`, `/api/account-export`, `/api/account-delete` (plus `auth-callback`, `auth-sign-out`, `billing-return`, `stripe-webhook`, `ops-health` functions not called from these modules).
- Static search index — `/data/search-index.json`, fetched by `src/browser/home/search.ts` on first focus or submit.
- Page markup contracts (internal, must survive a restyle): `data-rm-frame="header|footer"`, `data-rm-frame-item`, `data-rm-theme-switch`, `data-rm-account-link`, `data-rm-language-slot`, `data-i18n`, `data-i18n-attr`, `data-i18n-html`, `data-rm-home`, `data-rm-this-week`, `data-rm-home-search`, the `<!-- rm-home:start … -->` / `<!-- rm-home:end -->` markers, and the container ids `main.ts` lazily loads into (`billing-subscribe`, `billing-account`, `members-hub`, `members-voting-history`, …).

### Frameworks & Libraries
- i18next — `^27.2.10` (the only caret range in `package.json`) — interface translation in the browser.
- @fontsource-variable/source-serif-4 — 5.3.1 — headings font, copied to `public/fonts/`.
- @fontsource-variable/public-sans — 5.3.0 — text font, copied to `public/fonts/`.
- Vite — 8.3.6 — build; Vitest 5.1.0 with happy-dom 21.0.4; Cypress 16.2.1.
- Chart.js, D3, PapaParse — loaded lazily by `main.ts`; chart colours come from `src/browser/shared/theme.ts` (old green and neon palettes).

### Test Coverage
- **Test Directories**: `tests/design-foundation/` (18 files: tokens, contrast, header, footer, frame init, frame locales, current section, languages, theme init, theme switch, session state, normalise frame, interface-text checks), `tests/public-pages/` (homepage render, home search, learn, open data, privacy, article language), `tests/dashboard-framework/` (including `styles.test.ts`), `tests/billing/`, `tests/members/`, `tests/sign-in/`, `tests/home/`, `tests/i18n-static-pages.test.ts`, `tests/browser-i18n.test.ts`, `tests/no-external-cdn.test.ts`, `tests/theme-init-ssot.test.ts`, `tests/vite-config-page-sets.test.ts`; Cypress `frame.cy.js`, `homepage.cy.js`, `public-pages.cy.js`, `subscribe.cy.js`, `members.cy.js`, `dashboard-page.cy.js`, `dashboard-framework.cy.js`, `accessibility.cy.js`, `multi-language-sanity.cy.js`.
- **Test Frameworks**: Vitest 5 (happy-dom), Cypress 16 with axe.
- **Coverage Config**: present (`vitest.config.js`, 80/80/70/70). Several frame tests pin today's markup: `header.test.ts` asserts the exact item order "skip link, name, News, Dashboards, Learn, language slot, theme switch, Subscribe"; `footer.test.ts` asserts the footer is identical across five page types; `contrast.test.ts` reads the token values; `frame.cy.js` checks fonts only inside the frame.

### Code Quality Indicators
- **Linting**: ESLint flat config (`eslint.config.js`) for TS; no stylelint or CSS linter; HTMLHint for root `*.html` and `news/*.html`.
- **CI/CD**: `quality-checks.yml`, `javascript-testing.yml`, `test-homepage.yml`, `test-dashboard.yml`, `test-news.yml`, `lighthouse-ci.yml` (from the prior scan; not re-read).
- **Documentation**: Direction A files carry thorough headers with acceptance-criterion ids (`AC1.x.y`); `styles.css` comments still describe the May 2026 "system-ui only" decision and the cyberpunk theme.

### Technical Debt Signals
- **Cascade order defeats Direction A.** `styles.css` lines 7-23 `@import` the Direction A foundation first, so the 14,262 legacy lines that follow win every tie in specificity. Only `frame.css` defends itself with `:root`-prefixed selectors (its header comment says so). Page classes in `pages.css` (`.rm-home h2`, `.rm-step`, …) lose to later legacy rules of equal weight.
- **Body never gets Direction A.** No foundation rule styles `html` or `body`. `styles.css:405` sets `body { font-family: var(--font-main) /* system-ui */; background-color: var(--bg-color) /* #f8f9fa */; line-height: 1.75 }`; dark theme `--bg-color: #001417` (`styles.css:8157`). The frame paints `--rm-color-ground` (#ffffff / #12161c), so header and main differ in colour (no seamless background), and body text outside the frame and `.rm-home` headings is system-ui, not Public Sans.
- **Article section numbers on every page.** Every page body has class `rm-article-body` (written by `scripts/render-lib/chrome/header.ts:122` and present in `index.html`). `styles.css:11039-11065` resets a counter on `.rm-article-body` and adds `h2::before { content: counter(…, decimal-leading-zero) }` pills, so homepage, Learn, privacy, members and dashboard `h2`s show "01", "02". `--rm-article-accent` is only defined on `.news-article`, so the `h2`/`h3` colours there are invalid `color-mix()` values off articles.
- **Legacy list markers.** `styles.css:1597-1631` gives every `ul li` a `▸` (`▶` under OS dark mode), padding and `max-width: 70ch`. Only the frame lists reset it (`frame.css:121`). The homepage seat list and search links, the privacy contents list and lists, members links and dashboard tiles still get markers.
- **Legacy `section` card look.** `styles.css:1633-1667`: every `<section>` gets padding, a translucent white background, rounded corners, a top border on non-first sections and a hover background. Direction A pages are built from `<section>`s (homepage hero, week, search, steps; dashboard sections; lesson sections; privacy sections).
- **OS dark mode leaks into the light theme.** 44 `@media (prefers-color-scheme: dark)` blocks in `styles.css` (e.g. `:427` scan lines and hex-pattern `body::before` background image, `:495` uppercase Orbitron headings with neon text-shadow, `:1615` list markers, `:1974` `main` flicker animation) apply when the visitor's OS is dark, even though the site theme defaults to light (`data-theme="light"`). 90 further `html[data-theme="dark"]` legacy rules re-skin the cyberpunk palette.
- **Hero banner image below the header.** `buildHeaderHtml` writes `<div class="hero-banner">` with `images/riksdagsmonitor-banner.webp` unless `heroBanner: false`. It is on news, articles, the dashboard hub, dashboard pages, politician dashboard, political intelligence and sitemap, but not on the homepage, Learn, privacy, open data or account pages.
- **No single content width.** `--rm-page-width: 1200px` (frame, `.rm-page`, `.rm-home .rm-wrap`) versus legacy `body.rm-article-body .rm-article-main { max-width: var(--rm-container-wide) }` = `min(1500px, …)` (`styles.css:12198, 12273`), `.news-page .rm-article-main` `min(1720px, …)` (`:11876`), reading widths 68ch (`--rm-measure`), 72ch and 92ch (`--rm-container-reading`), and `body` padding `var(--page-gutter)`. Generated pages nest `.rm-page` (1200px, own padding) inside `main.rm-article-main` (1500px, own padding).
- **No single card grid.** At least eight card systems: legacy `.card`/`.cards` (414 CSS lines, used by no page in scope), `.dashboard-tile`, `.metric-card`, `.chart-card` (dashboard hub and pages), `.article-card` (news list), `.pi-card` (political intelligence), `.rm-reader-guide-card` and `.rm-source-card` (articles), and the Direction A lists `.rm-dashboard-tiles`, `.rm-members-links`, `.rm-lesson-list`, `.rm-steps`.
- **Legacy `--rm-*` names share the Direction A prefix.** `styles.css:12190-12199` defines `--rm-panel-bg-strong`, `--rm-container-wide`, `--rm-neon-accent-glow`, … with `color-scheme: dark`, next to the Direction A `--rm-color-*` tokens. No name collides today, but a search for `--rm-` mixes both systems.
- **Header has no tagline; footer has no language row.** `buildFrameHeader` writes name, menu, language picker slot, theme switch, Subscribe; `buildFrameFooter` writes six links and a credit line. The `frame` locale namespace (19 strings) has no tagline key. The 14 languages are only reachable through the header picker (`src/browser/i18n/switcher.ts`).
- **Dark-mode Subscribe.** `frame.css` fills `.rm-frame-account` with `--rm-color-accent` (dark: `#8fb0ff`) and `--rm-color-on-accent` (dark: `#12161c`), hover `#b5caff`; the homepage subscription band button uses `--rm-color-dark-band-text` on `--rm-color-dark-band`.
- **Head metadata from before Direction A.** `scripts/render-lib/chrome/head.ts:223` and `index.html` write `<meta name="theme-color" content="#0a0e27">`; `index.html` still says "Fonts: system-ui stack only" and has no font preloads (generated pages preload both fonts). `cypress/e2e/homepage.cy.js:55` is titled "should use system-ui font stack" (it only asserts no Google Fonts link).
- **Fonts cover Latin only.** `tokens.css` declares latin and latin-ext subsets; Arabic, Hebrew, Japanese, Korean and Chinese fall back to Georgia/serif (headings) and system-ui (text).
- **Chart colours are the old palettes.** `src/browser/shared/theme.ts` `LIGHT_THEME_COLORS`/`DARK_THEME_COLORS` (green and neon) feed `dashboard-framework/chart.ts`; nothing reads the Direction A tokens.
- **560 news pages never got the frame.** Of 1,047 tracked `news/**/*.html` files, 560 (Feb to early Apr 2026; 152 + 220 + 184 + 4) carry the old `<header role="banner">`, `language-switcher` and `site-footer` and no `data-rm-frame`; they link `../styles.css` and rely on legacy rules (`footer-bottom`, `language-switcher`, `.hero-banner`). Removing legacy CSS changes how they look.
- **Pages outside the snapshot.** `politician-dashboard.html`, `political-intelligence*.html` and `sitemap*.html` are public pages with the frame and `rm-article-body`, but are not in this scan's paths.
- **Legacy classes inside Direction A output.** The Learn empty state uses `.btn` and `.news-empty-state` (`scripts/generate-learn/render-index.ts`); the dashboard hub keeps `section-heading`, `metric-card`, `chart-section`, `committee-grid`.

## Handoff Summary
- **Intent-relevant finding**: The Direction A look is applied only where its classes outrank the legacy sheet. `styles.css:7-12` imports the foundation before 14,262 lines of legacy rules, and no foundation rule styles `body`, `h1-h6`, `ul li`, `section` or the main width. So the legacy `body` (system-ui, `#f8f9fa`), `.rm-article-body h2::before` section counter (`styles.css:11053`), `ul li::before` markers (`:1605`), `section` card look (`:1633`), OS dark-mode scan lines and hex background (`:427-456`) and 1,500/1,720 px main widths (`:12273`, `:11876`) still reach every Direction A page, because every page body is `rm-article-body`. The header and footer come from one place (`scripts/render-lib/chrome/header.ts`, `footer.ts`, texts in the `frame` locale namespace), so the tagline and 14-language footer row are single-source changes that every generator and the normaliser propagate.
- **Risks / follow-up**: (1) Retiring legacy rules restyles the 560 news pages without the frame and the article components (`styles/components/`, `styles/themes/article-types.css` still use legacy tokens); decide whether those pages are in "every public page". (2) Frame tests pin the current markup (`tests/design-foundation/header.test.ts` item order, `footer.test.ts`, `frame.cy.js`), and new frame texts must pass `check:interface-text` (sentence case for `frame.*`; release approvals and native checks are maintainer-only records). (3) `politician-dashboard.html`, `political-intelligence*.html` and `sitemap*.html` are public pages outside this scan's snapshot paths. (4) Page markup contracts listed under APIs Discovered must stay unchanged so behaviour does not change. (5) The working tree carries an uncommitted prebuild regeneration of about 1,043 news files; this scan's fingerprint covers the files on disk.
