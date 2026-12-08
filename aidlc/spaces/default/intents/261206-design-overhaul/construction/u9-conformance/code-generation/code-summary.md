# Code Summary: U9 u9-conformance

U9 adds proof that Direction A holds on every page kind. It ships nothing to visitors. The unit adds four things:

- a cross-page Cypress check over the 16 page kinds at 360 and 1600 px;
- a Lighthouse batch over every HTML page the build outputs, with a recorded baseline and a list of the pages below 90;
- the side-by-side checklist page for the maintainer;
- the copy-rule key groups and the header default (no hero banner), which the checks needed.

It covers US1.12, US2.1, US2.2 and US2.3 (FR3, FR3.7, FR3.8, FR4.2, FR5, FR5.1, NFR1, NFR2, NFR4, NFR5 and NFR6). All 18 plan steps are done.

## Files

**New (scripts):**
- `scripts/lighthouse-batch.ts` (shim) and `scripts/lighthouse-batch/`:
  - `result.ts`: the 16 page kinds of AC2.1.1 (`PAGE_KINDS`, `pageKindOf`), the mapping from a Lighthouse report to `{ pageUrl, pageKind, performance, accessibility }`, the baseline comparison and the static EN/SV kinds.
  - `pages.ts`: lists the built pages (`listBuiltPages`). It skips browser-translated copies, with a reason, and gives "older article" to the 560 pages in `older-news-baseline.json`. It picks one sample page per kind (`samplePerKind`) from `side-by-side.json`.
  - `index.ts`: `runBatch` with injected dependencies and `runCli`. Options: `--sample` or `--all`, `--baseline`, `--strict`, `--port` (default 4174) and `--dist` (default `dist`). It serves the build folder with `vite preview` and runs the Lighthouse CLI once per page (mobile; performance and accessibility only). Results go to `builds/lighthouse/results.json`, and `--baseline` writes `tests/design-foundation/lighthouse-baseline.json`. The pages below 90 are listed lowest first, with the baseline score next to each, and pages that dropped are listed too. The exit code is 0 unless `--strict` is given and a page is below 90 or could not be measured.
- `scripts/side-by-side-checklist.ts` (shim) and `scripts/side-by-side-checklist/index.ts`: reads `side-by-side.json` and writes `builds/side-by-side/index.html`. That is one page with each page kind, its board, its live sample page and its differences, each with a decision. It has no inline style and passes HTMLHint. `--site` sets the live site base.

**New (data and tests):**
- `tests/design-foundation/side-by-side.json`: the 16 page kinds with their Direction A boards (three kinds have no board, FR3.7) and sample pages, plus 25 differences, all `open`.
- `tests/design-foundation/lighthouse-baseline.json`: the sample baseline measured on `main` (4e39d8dcab).
- `tests/conformance/` (4 files, 26 tests): `lighthouse-result`, `page-list`, `lighthouse-batch` and `side-by-side`.
- `tests/fixtures/conformance/`: a trimmed real Lighthouse 13.7.0 report, and `built-site/` with 26 HTML files covering each page kind, a translated copy and an "other" page. The folder is not called `dist/`, because `.gitignore` ignores every `dist/`.

**New (workflow):**
- `.github/workflows/lighthouse-batch.yml`: manual dispatch only, with a `mode` input (`all` by default, or `sample`). `step-security/harden-runner` runs first, and every action is pinned to a full commit SHA. Permissions are `contents: read`, and the timeout is 330 minutes. The job builds, runs the batch and the checklist, and uploads `results.json` and the checklist page.

**Modified:**
- `cypress/e2e/design-foundation.cy.js`: extended to the 16 sample pages at 360 and 1600 px (211 tests). It checks:
  - the fonts, and that content and footer line up with the header within 1 px;
  - that nothing in `main` reaches past the frame (full-bleed bands count when their inner wrap lines up);
  - that every card group uses the one card grid (`.rm-card-grid` or a class that shares its rule);
  - that there is no visible gradient, glow, shadow, background image or hero banner;
  - the ground and the ink;
  - the theme rule (computer dark plus site light looks the same as plain light);
  - the 14-link footer language row, with English marked;
  - the parties gate, signed out and subscribed;
  - that focused controls show a visible focus indicator (real Tab presses, then each control in `main`);
  - that no page scrolls sideways at 360 px;
  - that axe finds nothing in light or dark;
  - and the CSS budget against `css-baseline.json`: stylesheets only from the site, and only Source Serif 4 and Public Sans.

  `KNOWN_GAPS` lets three recorded gaps through, but only while their difference is still `open` in `side-by-side.json`.
- `cypress/e2e/politician-dashboard.cy.js`: "cyberpunk theme elements" becomes "Direction A ground, ink and square panel edges".
- `cypress/e2e/static-pages-direction-a.cy.js`: a one-line fix for a failure that was already there. The politician test stubs a subscriber and finds the section heading by `[data-rm-part="heading"]` (Deviations 3).
- `scripts/render-lib/chrome/header.ts`: the default is now `opts.heroBanner ?? false`, so no page gets the hero banner unless it asks for one. The `types.ts` doc comment was corrected to match.
- `i18n/text-rules.json`: `checkedKeys` gains six key groups.
- `src/browser/i18n/locales/*.json` (14): `news.subtitle` and `news.aiNewsroomText` were rewritten for the copy rules. The 13 languages other than English are AI-drafted.
- `scripts/generate-news-indexes/constants/languages.ts`: the same two strings in EN and SV (Deviations 1).
- Tests updated on purpose because they pinned the old frame: `tests/chrome-decomposition.test.ts`, `tests/render-lib.test.ts` and `tests/render-lib-architecture.test.ts` (hero banner), and `tests/generate-news-indexes/orchestrator-integration.test.ts` (subtitle text).
- `.github/workflows/test-homepage.yml`:
  - `styles/**`, the spec and `side-by-side.json` are added to both path filters;
  - the spec is added to the Cypress run;
  - the job timeout goes from 5 to 30 minutes.
- `.github/workflows/release.yml`: two new shards, `direction-a` (the five Direction A specs, `site-frame` and `frame`) and `conformance` (`design-foundation`).
- `package.json` and `package-lock.json`: `lighthouse` 13.7.0 (exact, dev), plus the scripts `lighthouse:batch` and `side-by-side`.

**Deleted:** none.

**Not U9's:** the `og:updated_time` changes in `account/`, `sign-in/`, `subscribe/` and the five `members/` pages date from 17:24 on 2026-12-07, before this unit started. They are not in the source manifest.

## Key decisions

- **One list of sample pages.** The Lighthouse sample and the Cypress spec both read each kind's `samplePage` from `side-by-side.json`.
- **The Lighthouse CLI, one Chrome per page,** rather than the Node API with `chrome-launcher`, which is only a transitive dependency. This costs about one second per page.
- **A page below 90 is reported, not failed.** It fails only with `--strict`, which also fails a page that could not be measured. The plan treats a page below 90 as a finding for Build and Test, not a reason to lower the bar.
- **A gap the spec finds in an earlier unit's page is recorded, not fixed,** unless the fix is one line. The spec lets a recorded gap through only while its difference is `open`, so agreeing a fix turns the check back on.
- **`lighthouse-ci.yml` is unchanged.** It still audits production with warnings only.

## Lighthouse sample

Mobile, Lighthouse 13.7.0, the same machine and port (4175), run one after the other on 2026-12-07/08.

| Page kind | Sample page | Baseline `main` (perf / a11y) | Branch (perf / a11y) |
|---|---|---|---|
| homepage | `/index.html` | 92 / 100 | **86** / 100 |
| news-list | `/news/index.html` | **87** / 100 | **85** / 100 |
| article | `/news/2026-06-13-realtime-monitor-en.html` | 97 / 99 | **87** / 100 |
| older-article | `/news/2026-02-10-biodiversity-citizenship-en.html` | 100 / 97 | **83** / 99 |
| dashboard-hub | `/dashboard/index.html` | 91 / 97 | **86** / 100 |
| dashboard | `/dashboards/parties.html` | 90 / 100 | **85** / 100 |
| politician-dashboard | `/politician-dashboard.html` | **74** / 97 | **85** / 100 |
| political-intelligence | `/political-intelligence.html` | **80** / 100 | **83** / 100 |
| sitemap | `/sitemap.html` | **89** / 100 | **86** / 100 |
| learn | `/learn/index.html` | (not on `main`) | **87** / 100 |
| subscribe | `/subscribe/index.html` | (not on `main`) | **84** / 100 |
| sign-in | `/sign-in/index.html` | (not on `main`) | **83** / 100 |
| account | `/account/index.html` | (not on `main`) | **82** / 100 |
| members | `/members/index.html` | (not on `main`) | **84** / 100 |
| privacy | `/privacy.html` | (not on `main`) | **87** / 100 |
| open-data | `/open-data/index.html` | (not on `main`) | **87** / 100 |

Bold means below 90.

- **Pages below 90:** 4 of 9 on `main`, and 16 of 16 on the branch, all on performance (82–87). Accessibility is 99–100 everywhere on the branch.
- **Dropped from the baseline:** 7 pages: the homepage, article, older article, hub, parties, news list and sitemap.
- **Improved:** the politician page (74 to 85) and political intelligence (80 to 83).
- **Likely cause:** a homepage run shows LCP 0.8 s and TBT 70 ms, but CLS 0.283. `main` moves down by 0.257 as the frame header's tools row reflows after load, and the two web fonts add 0.025. This is a frame-level layout shift (U1/U2 territory). It was not fixed here.

**The full batch:** dispatch "Lighthouse Batch" with `mode: all` (about 1,090 pages, about 4.5 hours), or run it locally after `npm run build` with `npm run lighthouse:batch -- --all`. Add `--port <n>` when 4174 is taken, and `--strict` to fail the run on a page below 90. `npm run side-by-side` writes the checklist page.

## Test results

| Step | Run | Result |
|---|---|---|
| 2 baseline | unit-scoped command (conformance, design-foundation, public-pages, chrome-decomposition, render-lib) | 58 files, 729 passed |
| 3 Red | lighthouse-result | import fails, no tests ran (6 red) |
| 4 Green | lighthouse-result | 6/6 |
| 5 Red | page-list | import fails, no tests ran (6 red) |
| 6 Red / Green | page-list (folder older articles) | 1 failed; then conformance 12/12 |
| 7 Red | lighthouse-batch | 6 failed (`runBatch is not a function`) |
| 8 Green | conformance | 18/18; tsc and eslint clean; real smoke batch 16 measured |
| 9 Red | side-by-side | 6 failed, 1 passed (then 4 copy-rule findings) |
| 10 Green | conformance; check-interface-text | 25/25; passes |
| 11 Red | chrome-decomposition + render-lib | 2 failed, 181 passed |
| 11 | politician-dashboard.cy.js | 34/34, no honest Red (Deviations 4) |
| 12 Green | both files; render-lib-architecture; 12 more renderer files | 183/183; 38/38; 209 passed |
| 13 Red / Refactor | side-by-side sample source | 1 failed; then 64 files, 816 passed; tsc and eslint clean |
| 14 Red | design-foundation.cy.js | 211 tests: 170 passed, 41 failed; after four spec corrections, 201 passed, 10 failed |
| 15 Green | conformance (25 differences) | 26/26 |
| 16 | design-foundation.cy.js | 211/211 |
| 16 | homepage-direction-a, news-direction-a, dashboards-direction-a, member-pages-direction-a, static-pages-direction-a, site-frame, frame, click-paths, politician-dashboard (one at a time) | 24/24, 28/28, 24/24, 28/28, 20/24 then 24/24, 31/31, 24/24, 6/6, 34/34 |
| 17 | workflow tests (check-pat-fallback-coverage, agentic-workflow-bash-safety) | 121/121 |
| 17 | tsc scripts and browser; eslint on the unit's files; `npx vite build` | clean; clean; 1,089 pages |
| 17 / 18 | unit-scoped command plus the touched test files | 64 files, 816 passed |

**Not run:** the full Vitest suite, coverage and the full Cypress suite, as the brief says, and `npm run build` (the prebuild chain). The 80/80/70/70 coverage floor and the full run are left to Build and Test.

## Open differences found in this unit

Recorded in `side-by-side.json` as `open`. They are not fixed here, because none is a one-line fix and each is a layout an earlier unit chose:

- `news-list-kept-sections-width` (u4): the AI newsroom section, the full article list and the questions section keep their old `.container` boxes and reach past the frame.
- `article-sources-grid` (u4): the source cards are on `.rm-article-sources-grid`, not the one card grid.
- `dashboard-hub-key-figures-grid` (u5): the kept key figures use `.metrics-cards` with 12rem columns from `dashboard/styles.css`.
- `news-list-subtitle-copy` (u9): the rewritten subtitle shows on the built page after its next regeneration.

## Deviations

1. **Two files outside the plan's list (Step 10).** `scripts/generate-news-indexes/constants/languages.ts` changed (the EN and SV strings, 4 lines), because the news list's static English text comes from there. `tests/generate-news-indexes/orchestrator-integration.test.ts` changed too (one assertion that pinned the old phrase).
2. **`tests/render-lib-architecture.test.ts` was updated on purpose (Step 12).** It pinned the news hero banner, which the new header default removes.
3. **The U8 spec `static-pages-direction-a.cy.js` got a one-line fix (Step 16).** Its politician test failed before this unit started. U5's later commit gated the page and turned the section `h1` into an `h2`.
4. **No honest Red for the politician spec change (Step 11).** U5 and U8 had already made the page Direction A.
5. **Spec corrections in Step 14.** Four of the first failures were the spec measuring the wrong thing: the border box instead of the content box, a card regex that matched `-card-info`, links in closed `<details>`, and `aria-hidden` heading permalinks. Two more followed: full-bleed bands, and the shared card-grid rule. All are recorded in the diary.
6. **`--port` and `--dist` were added to the batch.** Port 4174 is held on this machine by a `vite preview` that is not this unit's, and the baseline had to measure the `main` worktree's build with this branch's script.
7. **The baseline covers 9 page kinds, not 16.** `main` has no learn, subscribe, sign-in, account, members, privacy or open-data page.
8. **`test-homepage.yml` job timeout raised from 5 to 30 minutes.** The new spec runs for about 5 minutes on a fast machine.
