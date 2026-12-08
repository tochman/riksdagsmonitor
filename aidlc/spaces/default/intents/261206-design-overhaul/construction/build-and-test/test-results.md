# Test Results: US-0405 design overhaul

## Run 3 (after loop-back 2): 2026-12-08, at `9554f88038`

**Result: PASSED, with one accepted exception.** Every command passes. Lighthouse mobile performance is 93–100 on 15 of 16 sampled pages; `/political-intelligence.html` is 82 (80 on `main`), which the person accepted in the Run 2 decision as an existing problem for its own story.

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | 1,089 `.html` in `dist/`, `dist/cia-data` copied |
| `npm run test:coverage` | 0 | 1,797 suites, 6,369 tests: 6,368 passed, 0 failed, 1 skipped |
| Coverage (v8, `all: true`) | — | statements 89.3%, branches 80.1%, functions 92%, lines 90.85%; floor 80/70/70/80: Met |
| `tsc --noEmit` browser, scripts | 0, 0 | clean |
| `npx eslint .` | 1 | unchanged: the only error is in the git-ignored `.cache/u1-foundation/legacy-usage.ts`; 1 warning; 0 errors in tracked files |
| Full Cypress against `vite preview` of the full build (Chromium) | 0 | 36 specs, 1,192 tests: 1,192 passed (25 min 44 s) |
| `npm run lighthouse:batch -- --sample --port 4176` | 0 | 16 pages measured, 0 failed, 1 below 90, 0 below their `main` baseline |

**Lighthouse, mobile:**

| Page | Baseline (`main`) | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| `/index.html` | 92 | 85 | 100 | 100 |
| `/news/index.html` | 87 | 85 | 99 | 99 |
| `/news/2026-06-13-realtime-monitor-en.html` | 97 | 87 | 100 | 100 |
| `/news/2026-02-10-biodiversity-citizenship-en.html` | 100 | 83 | 87 | **100** |
| `/dashboard/index.html` | 91 | 86 | 100 | 100 |
| `/dashboards/parties.html` | 90 | 87 | 99 | 97 |
| `/politician-dashboard.html` | 74 | 86 | 99 | 99 |
| `/political-intelligence.html` | 80 | 72 | 82 | 82 (accepted) |
| `/sitemap.html` | 89 | 86 | 99 | 99 |
| `/learn/index.html` | — | 87 | 100 | 100 |
| `/subscribe/index.html` | — | 84 | 96 | 97 |
| `/sign-in/index.html` | — | 84 | 96 | 95 |
| `/account/index.html` | — | 83 | 93 | 93 |
| `/members/index.html` | — | 84 | 97 | 99 |
| `/privacy.html` | — | 87 | 100 | 100 |
| `/open-data/index.html` | — | 87 | 100 | 99 |

Accessibility 99–100 on every page. The biodiversity article's CLS is 0.0005 (was 0.255), measured on Linux, where the Times-metric fallback (Liberation Serif) is the local font used; the Georgia path (iOS, macOS, Windows) uses computed but unmeasured overrides, and Android (Noto Serif, Roboto) has no matching fallback face, so a small shift remains there (`u1-foundation/code-generation/code-summary.md`).

## Run 2 (after loop-back 1): 2026-12-08, at `193ca75e5d`

**Result: FAILED on one target.** Every command passes after one test-only fix. Lighthouse mobile performance is 90 or more on 14 of 16 sampled pages, but two pages are still below 90, so NFR1 / AC2.3.2 stays **Not Met**. The earlier header shift is fixed.

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | 1,086 pages emitted, 1,089 `.html` in `dist/`, `dist/cia-data` copied, `BUILD_ID=193ca75e5dcd` |
| `npm run test:coverage` | 0 | 1,795 suites, 6,365 tests: 6,364 passed, 0 failed, 1 skipped |
| Coverage (v8, `all: true`) | — | statements 89.31%, branches 80.13% (6,646/8,293), functions 92.00% (2,266/2,463), lines 90.86% (10,037/11,046); floor 80/70/70/80: Met |
| `tsc --noEmit` browser, scripts | 0, 0 | clean |
| `npx eslint .` | 1 | same as run 1: the only error is in the git-ignored `.cache/u1-foundation/legacy-usage.ts`; 1 warning in `scripts/build-csv-contracts-fixture.ts`; 0 errors in tracked files |
| Full Cypress against `vite preview` of the full build | 1 | 36 specs, 1,190 tests: 1,189 passed, 1 failed |
| `member-pages-direction-a.cy.js` after the in-stage fix | 0 | 28 / 28, run twice |
| `npm run lighthouse:batch -- --sample --port 4176` | 0 | 16 pages measured, 2 below 90 |

**In-stage fix (run 2, attempt 1 of 2).** `member-pages-direction-a.cy.js` › "360 px, light › sets headings … on the page edges" failed with `members P.rm-members-checking: expected 34.39 to be at most 1`. On the first, cold visit the members' area was still showing "Checking your subscription…" when the file stub answered, so the layout check measured a transient status line; the screenshot shows the finished page. The other three width/theme runs passed. Fix: the test now waits for `[data-rm-members-loading]` to be hidden before measuring, as it already waits for the account page. Test-only. Re-run: 28 of 28, twice. Open observation: while it shows, the status line sits about 34 px in from the page edge at 360 px; not measured further.

**Lighthouse, mobile (Lighthouse 13.7.0, Chromium):**

| Page | Baseline (`main`) | Run 1 | Run 2 |
|---|---|---|---|
| `/index.html` | 92 | 85 | 100 |
| `/news/index.html` | 87 | 85 | 99 |
| `/news/2026-06-13-realtime-monitor-en.html` | 97 | 87 | 100 |
| `/news/2026-02-10-biodiversity-citizenship-en.html` | 100 | 83 | **87** |
| `/dashboard/index.html` | 91 | 86 | 100 |
| `/dashboards/parties.html` | 90 | 87 | 99 |
| `/politician-dashboard.html` | 74 | 86 | 99 |
| `/political-intelligence.html` | 80 | 72 | **82** |
| `/sitemap.html` | 89 | 86 | 99 |
| `/learn/index.html` | — | 87 | 100 |
| `/subscribe/index.html` | — | 84 | 96 |
| `/sign-in/index.html` | — | 84 | 96 |
| `/account/index.html` | — | 83 | 93 |
| `/members/index.html` | — | 84 | 97 |
| `/privacy.html` | — | 87 | 100 |
| `/open-data/index.html` | — | 87 | 100 |

Accessibility 99–100 on every page. One page is below its `main` score (the biodiversity article).

**Diagnosis of the two pages below 90:**
- **`/news/2026-02-10-biodiversity-citizenship-en.html` (87).** CLS 0.255 on `div.article-content`; with `*.woff2` blocked it scores 100 with CLS 0 (U2 builder's measurement). The serif web font is wider than its fallback, so the long `h1` rewraps when the font arrives and pushes the article down. Root cause: U1's font loading (`styles/foundation/base.css`). Fix: fallback `@font-face` rules with `size-adjust` / `ascent-override` matched to Source Serif 4 and Public Sans, so the fallback takes the same space.
- **`/political-intelligence.html` (82, baseline 80).** CLS 0, scripts small (124 ms evaluation). The HTML is 5.96 MB (about 20,800 elements); `main` had 6.02 MB. Parse HTML & CSS 852 ms, Style & Layout 451 ms, TBT 460 ms, FCP/LCP 1.9 s. The page weight comes from the generator writing every item into one page, and was already below 90 on `main`. Fix: split or paginate the page (or render only the first part and load the rest on demand), which changes its generator, URLs and tests.

**Escalation.** Construction autonomy is `autonomous` and 1 of 3 loop-backs is used, but the second fix is a change to how the political intelligence page is built (outside the design overhaul), and the person said before this run that they would decide on these two pages. So this run stops for the person (halt-and-ask) rather than looping back on its own. Options and estimated impact are in the Loop-Back Log under "Run 2 decision".

## Run 1: 2026-12-08, at `f060a70bd1`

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
- **Outcome:** the person chose to switch to one unit at a time and reopen only U2. Fix committed in `193ca75e5d`; homepage CLS 0.283 → 0.021; 14 of 16 sampled pages at 90 or more (Run 2).

### Run 2 decision (halt-and-ask) — 2026-12-08T08:33:20Z

Two sampled pages are still below 90. Candidate fixes, with estimated impact:

1. **Font fallback metrics (U1).** Add fallback `@font-face` rules with `size-adjust` and ascent/descent overrides for Source Serif 4 and Public Sans in `styles/foundation/base.css`, test first. Fixes the biodiversity article (expected 95–100) and reduces font shift on every older news page. Effort about 1–2 hours, no cost, low risk (styles only; the foundation tests and `design-foundation.cy.js` guard it). Reopens U1 only.
2. **Split the political intelligence page (U8 / its generator).** Paginate or split the 6 MB page, or render the first part and load the rest on demand. Expected 90+. Effort about half a day to a day, no cost, medium risk: it changes the page's generator, possibly its URLs and sitemap entries, and its tests; the page was already at 80 on `main`, so this is a performance fix outside the design overhaul.
3. **Accept the two pages for this work.** Record NFR1 as met on 14 of 16 sampled pages, with the two exceptions as known issues (the political intelligence page as an existing problem for its own story). No effort now.

These can be combined (for example 1 now, 2 as a separate story).

### Loop-back 2 — 2026-12-08T08:40:00Z

- **Diagnosis:** NFR1 / AC2.3.2 Not Met on run 2. `/news/2026-02-10-biodiversity-citizenship-en.html` scores 87 (CLS 0.255 on `div.article-content`; 100 with web fonts blocked): the serif web font is wider than its fallback, so the long `h1` rewraps when the font arrives.
- **Root-cause stage:** Code Generation, unit `u1-foundation` (`styles/foundation/base.css`, font loading).
- **Planned fix:** fallback `@font-face` rules with `size-adjust` and ascent/descent/line-gap overrides matched to Source Serif 4 and Public Sans, used as the next family in the `--rm-font-*` stacks, so the fallback occupies the same space. Test first (Vitest on the CSS; a Cypress check that the article `h1` height does not change between fonts blocked and loaded at 412 px). Then re-run the 16-page Lighthouse sample.
- **Estimated impact:** about 1–2 hours, no cost, low risk (styles only). Expected biodiversity article 95–100 and less font shift on all older news pages.
- **Decided by the person** (Run 2 decision, option 1). `/political-intelligence.html` (82; 80 on `main`) is accepted as an existing problem for its own story: its 6 MB page needs splitting, outside the design overhaul.
- **Outcome:** fix committed in `9554f88038`; biodiversity article 87 → 100, CLS 0.255 → 0.0005 (Run 3).
