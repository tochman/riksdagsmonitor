# Test Results: US-0405 design overhaul

Run on 2026-12-08 on branch `wip/persona-ui-redesign` at `f060a70bd1` plus this stage's one test fix, on Linux, Node from `.nvmrc`, Chromium for Cypress and Lighthouse.

**Result: FAILED.** Every build and test command passed. The Lighthouse target (NFR1, AC2.3.2: 90 or more on every page) is **Not Met**. See the Loop-Back Log.

## Build

| Command | Exit | Result |
|---|---|---|
| `npm run build` (prebuild, `vite build`, postbuild) | 0 | 1,086 pages emitted by the static-pages plugin, 1,089 `.html` files in `dist/`, `dist/cia-data` copied, `sw.js` built (`BUILD_ID=f060a70bd1de`). `check-interface-text.ts` passed inside the prebuild. |

The build regenerated committed pages: timestamps on every page, and the hidden hero-banner markup removed from 487 news pages (U9's header default). Nothing else changed in their content.

## Full suite with coverage (the run just before merge)

| Command | Exit | Result |
|---|---|---|
| `npm run test:coverage` | non-zero (1 failed test) | 1,793 suites, 6,362 tests: 6,360 passed, 1 failed, 1 skipped |

The failure was `tests/image-optimization.test.ts` › "serves every local HTML image (excluding generated news/ pages) through srcset or a picture fallback". The test scans every HTML file in the repo except `news/`. It found the frozen pre-overhaul page that U2 added as a test input (`tests/fixtures/older-news/2026-03-03-ai-facial-recognition-police-en.html`), whose old logo has no `srcset`. That page is not served by the site.

**In-stage fix (attempt 1 of 2):** `fixtures` added to the test's `SKIP_HTML_DIRS`, with a comment. Re-run: `npx vitest run tests/image-optimization.test.ts` gave 6 of 6 passed. No product code changed.

**Coverage** (v8, `all: true`, from the full run):

| Measure | Actual | Floor | Verdict |
|---|---|---|---|
| Statements | 89.30% (11,228/12,573) | 80% | Met |
| Branches | 80.10% (6,643/8,293) | 70% | Met |
| Functions | 92.00% (2,266/2,463) | 70% | Met |
| Lines | 90.85% (10,036/11,046) | 80% | Met |

## Per-unit commands (each distinct command run once)

| Unit | Files | Tests | Exit |
|---|---|---|---|
| U1 foundation | 23 | 198 passed | 0 |
| U2 site frame | 25 | 381 passed | 0 |
| U3 homepage | 8 | 69 passed | 0 |
| U4 news (main command) | 16 | 219 passed | 0 |
| U4 news (second command) | 2 | 13 passed | 0 |
| U5 dashboards | 13 | 465 passed | 0 |
| U6 subscriber gate | 9 | 158 passed | 0 |
| U7 member pages (two commands) | 11 + 15 | 88 + 115 passed | 0 |
| U8 static pages | 11 | 392 passed | 0 |
| U9 conformance | 62 | 757 passed | 0 |

`dashboard-bundle-integrity` "dist/cia-data/ directory exists", which failed during U5 and U9 after a bare `vite build`, passes after the full build.

## Static checks

| Command | Exit | Result |
|---|---|---|
| `npx eslint .` | 1 | 1 error and 1 warning, neither in a tracked file this work changed. The error is in `.cache/u1-foundation/legacy-usage.ts`, a git-ignored scratch file a builder left (CI checks out clean, so CI does not see it). The warning, an unused `eslint-disable`, is in `scripts/build-csv-contracts-fixture.ts`. |
| `tsc --noEmit -p tsconfig.browser.json` | 0 | clean |
| `tsc --noEmit -p tsconfig.scripts.json` | 0 | clean |
| `tsc --noEmit -p tsconfig.lib.json`, `tsconfig.npm-scripts.json`, `tsconfig.typedoc.json` | 1 | 3 errors TS5097 (`.ts` import extension) in `supabase/functions/_shared/notify/templates/{alert-digest,briefing}.ts` and `supabase/functions/_shared/ops/signals.ts`. These files come from an earlier piece of work on this branch (`b908811df4`, alerts, 2026-12-06), not from this overhaul. CI's type checks (browser, scripts) pass, but `npm run build:lib` in `release.yml`'s npm-publish job and `prepublishOnly` would fail. |

## End-to-end (real browser: Chromium via Cypress 16, against `vite preview` of the full build)

| Command | Exit | Result |
|---|---|---|
| `npx start-server-and-test "npx vite preview --port 4173 --strictPort" http://localhost:4173 "npx cypress run --config video=false"` | 0 | 36 specs, 1,186 tests: 1,186 passed, 0 failed, 0 pending, 0 skipped (25 min) |

Specs include every Direction A spec (`design-foundation` 211, `homepage-direction-a` 24, `news-direction-a` 28, `dashboards-direction-a` 24, `member-pages-direction-a` 28, `static-pages-direction-a` 24, `site-frame` 31, `frame` 24) and every existing spec (`all-dashboards` 168, `dashboard-framework` 46, `dashboard-page` 78, `dashboards-no-scroll` 27, `dashboards` 31, `politician-dashboard` 34, `news-page` 54, `news-articles` 42, `multi-language-sanity` 22, `accessibility` 28, `public-pages` 32, `sitemap` 28, `homepage` 13, `click-paths` 6, `members` 5, `subscribe` 5, `save-search` 3, and the 12 `dashboards-per-chart` specs). The dashboard specs ran on the real `dist/cia-data`, without the CSV intercepts used during U5.

## Lighthouse sample (mobile preset, Lighthouse 13.7.0, real Chromium)

`npm run lighthouse:batch -- --sample --port 4176`: 16 pages, one per page kind, 0 failed to load. Baseline: `main` at `4e39d8dcab`, measured in U9.

| Page | Baseline perf / a11y | Now perf / a11y |
|---|---|---|
| `/index.html` | 92 / 100 | 85 / 100 |
| `/news/index.html` | 87 / 100 | 85 / 100 |
| `/news/2026-06-13-realtime-monitor-en.html` | 97 / 99 | 87 / 100 |
| `/news/2026-02-10-biodiversity-citizenship-en.html` | 100 / 97 | 83 / 99 |
| `/dashboard/index.html` | 91 / 97 | 86 / 100 |
| `/dashboards/parties.html` | 90 / 100 | 87 / 100 |
| `/politician-dashboard.html` | 74 / 97 | 86 / 100 |
| `/political-intelligence.html` | 80 / 100 | 72 / 100 |
| `/sitemap.html` | 89 / 100 | 86 / 100 |
| `/learn/index.html` | not on `main` | 87 / 100 |
| `/subscribe/index.html` | not on `main` | 84 / 100 |
| `/sign-in/index.html` | not on `main` | 84 / 100 |
| `/account/index.html` | not on `main` | 83 / 100 |
| `/members/index.html` | not on `main` | 84 / 100 |
| `/privacy.html` | not on `main` | 87 / 100 |
| `/open-data/index.html` | not on `main` | 87 / 100 |

Performance is below 90 on all 16 pages, and 8 pages dropped from the baseline. Accessibility is 99–100 on every page. The full batch over every page (about 1,090) has not been run; it is the `lighthouse-batch.yml` workflow, started by hand.

**Diagnosis (homepage, mobile):** FCP 0.8 s, LCP 0.8 s, TBT 70 ms, Speed Index 0.8 s. These are fast, but **CLS is 0.283** (score 0.43). The layout-shift audit gives:
- `main#main-content` moves by 0.257. On a phone-width screen the frame header (`.rm-frame-header-inner`, `flex-wrap: wrap` below 900 px) is laid out with the static "English" label in `.rm-lang-picker-slot`. The page script then replaces it with the wider `<select class="rm-language-select">`, the tools row wraps onto another line, and everything below moves down.
- `.rm-frame-tools` moves by 0.025, from the two web fonts loading.

The shift happens in the shared frame, so it affects every page kind.

## Loop-Back Log

### Loop-back 1 — 2026-12-08T07:05:00Z

- **Diagnosis:** NFR1 / AC2.3.2 Not Met. Mobile performance is 72–87 on all 16 sampled pages. The cause is a cumulative layout shift of 0.283 from the frame header: the language picker's static placeholder is narrower than the `<select>` that replaces it, so the header wraps after load and the page moves down. Web-font loading adds 0.025.
- **Root-cause stage:** Code Generation, unit `u2-site-frame` (`styles/foundation/frame.css`, and the language slot markup written by `scripts/render-lib/chrome/header.ts` and the frame normaliser).
- **Planned fix:** reserve the language picker's final size before the script runs: give `.rm-lang-picker-slot` the same minimum inline and block size as `.rm-language-select`, so the header wraps the same way before and after. Keep the fonts' `font-display` and fallback metrics as they are unless the shift stays above 0.1. Test first: a Vitest check on `frame.css` for the reserved size, and a Cypress check that the header height does not change after load at 360 px. Then re-run the 16-page Lighthouse sample.
- **Estimated impact:** about 1–2 hours, no cost, low risk (styles only, no markup or behaviour change; the frame tests and `design-foundation.cy.js` guard it). Expected CLS below 0.05, which on the homepage's other metrics gives a performance score above 90. `/political-intelligence.html` (72, baseline 80) may still fall short and would then need its own look (its page weight).
- **How it runs:** Construction runs stage by stage, so the loop-back reopens Code Generation for every unit (U2 changes, the other eight keep their work but each needs its plan approved again and a fresh review), unless Construction is switched to one unit at a time first, which reopens only U2.
