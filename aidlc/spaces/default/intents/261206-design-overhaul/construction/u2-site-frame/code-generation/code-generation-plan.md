# Code Generation Plan: U2 u2-site-frame

U2 gives every page the same Direction A header and footer:
- the tagline "Sweden's parliament, explained. Open source." under the site name, in all 14 interface languages
- the footer language row: the 14 languages by their own names, each a link marked with its language
- the dark Subscribe button colour
- the shared frame on the older news pages (February to early April 2026), which today still carry the old `site-header`

It implements US1.4, US1.5 and US2.4 and the frame part of FR2.5 from `unit-of-work.md` and `requirements.md` (FR2, FR2.1–FR2.5, NFR3, NFR5), following ADR-003 in `decisions.md`.

## Sources

- `inception/units-generation/unit-of-work.md` (U2), `inception/domain-design/components.md` (SiteFrame, InterfaceTexts, FrameNormaliser), `inception/domain-design/decisions.md` (ADR-003)
- `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md` (US1.4, US1.5, US2.4)
- `inception/refined-mockups/mockups.md` (tagline), `inception/refined-mockups/design-system-mapping.md` (dark Subscribe: fill `#8fb0ff`, text `#15191f`)
- Checked in the repo on 2026-12-07:
  - `scripts/render-lib/chrome/header.ts` (`buildFrameHeader`) and `footer.ts` (`buildFrameFooter`) are the single frame source. Their texts come from the `frame` namespace of `src/browser/i18n/locales/<lang>.json` through `frame-text.ts`, which fails the build on a missing key.
  - `scripts/normalize-static-html-chrome/cli.ts`:
    - pass 2 puts the old `legacyNewsHeader` and the old footer on news pages that lack `data-rm-frame="footer"`. 558 of 1,045 news pages still have no frame.
    - pass 3 (`refreshFrame`) puts the Direction A frame on the static pages.
  - `check-interface-text` runs in the prebuild.
  - Every page already inlines the theme bootstrap, so U1 covered that part of the U2 notes (the plan kept the inline bootstrap).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "ui-redesign",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed by the human as the go-forward practice (Q4: \"write a failing test first (TDD) from now on\"). History shows test-after, not TDD. `CONTRIBUTING.md` says \"make your change, add tests\". Feb–May 2026 commits mostly put code and tests together or code alone, and no process doc mentions test-first. So this is a change of practice, not a description of the past.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test; about 249 test files (about 3,810 cases) under `tests/`, mirroring the `scripts/` folders. We keep investing in contract tests (registry parity, page sets, CSV contracts, gate checks).\n- **Coverage floor (current)**: v8 coverage, `all: true`, thresholds lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction (affirmed, Q5)**: we will count the browser dashboards in unit coverage, removing the dashboard entries from the 159-entry exclusion list, and raise the bar. Once the dashboards are included, the floor rises above 80/80/70/70. The exact new thresholds will be set when that work is done. Gap today: the large browser dashboards are mostly excluded.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173), `retries: 0`. It runs in `test-homepage.yml`, `test-dashboard.yml`, and `test-news.yml` (path-filtered) and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run; strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL, dependency review; weekly OWASP ZAP against production.\n- **Known gaps**: no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`); Cypress specs are not linted."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:8881cef9d907535b69d07e1244178735de65e8f7b5b5bdf50524c61df93b497f",
  "contract_sha256": "sha256:3b0594cd6fad421606d97048383c3514c1ee924cc2a09aed0c9f679da1259214"
}
```

Layers that do not apply to U2: data model, repository and API. U2 has no database, data access or endpoint. Its testable layers are business logic (the frame builders, locale texts and normaliser) and frontend behaviour (rendered pages).

## Steps

- [x] **Step 1. Structure and baseline.** Record which news pages have no frame (expected 558) in `tests/design-foundation/older-news-baseline.json`, as file names. For each of them, also record the SHA-256 of the HTML between the end of the old header and the start of the old footer (the article body), for the byte-identity check in Step 9. No product code changes.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/design-foundation tests/chrome-harmonisation.test.js tests/render-lib.test.ts` runs green today, and record the command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: frame texts (US1.4, US2.4, FR2.2).** Extend `tests/design-foundation/frame-locales.test.ts` and `interface-text-checks.test.ts`, 6 tests:
  - `frame.tagline` exists and is non-empty in all 14 locale files
  - the English text is exactly "Sweden's parliament, explained. Open source."
  - `frame.footer.languages` (the language-row label) exists in all 14
  - `parseFrameText` throws naming the language when `frame.tagline` is missing
  - `check-interface-text` reports a missing tagline in one language as a failure
  - tagline texts end with "." and contain no HTML
- [x] **Step 4. Business logic, Green: frame texts.** Add `frame.tagline` and `frame.footer.languages` to the 14 files in `src/browser/i18n/locales/`, with AI-drafted translations. Add both keys to `FRAME_TEXT_KEYS` and `FrameText` in `scripts/render-lib/chrome/frame-text.ts`. No approval records are added; the maintainer adds them before release (US2.4).
- [x] **Step 5. Business logic, Red: header and footer markup (US1.4, US1.5).** Extend `tests/design-foundation/header.test.ts` and `footer.test.ts`, 7 tests:
  - the header shows the tagline right under the site name, inside the name link's block, with `data-i18n="frame.tagline"`
  - the tagline is in the page's interface language, e.g. Swedish on an `sv` page
  - the footer has one language row after the footer links: 14 links, each with the language's own name (`LANGUAGE_META.nativeName`), `lang` and `hreflang`, and `dir="rtl"` for `ar` and `he`
  - the current language is marked `aria-current="true"`
  - each link goes to the same page in that language: the page's own `-sv`/`_sv` file for Swedish where one exists, otherwise the English page with `?lang=<code>` (AC1.5.2), and English with no query
  - the row is a `nav` labelled by `frame.footer.languages`
  - all FR5.1 hooks are still present (`data-rm-frame`, `data-rm-frame-item`, `data-rm-theme-switch`, `data-rm-account-link`, `data-rm-language-slot`)
- [x] **Step 6. Business logic, Green: header and footer markup.** Implement in `scripts/render-lib/chrome/header.ts` and `footer.ts`. `buildFrameFooter` takes an optional `alternates` map, supplied by generators that know the page's Swedish file, and falls back to `?lang=`. Add the language-row and tagline styles to `styles/foundation/frame.css` with `--rm-*` tokens only. Add the dark Subscribe colours (`#8fb0ff` fill, `#15191f` text) to the dark tokens.
- [x] **Step 7. Business logic, Refactor.** Remove duplication between the header and footer link builders, then re-run Steps 3–6 tests.
- [x] **Step 8. Business logic, Red: older news pages get the frame (FR2.5, ADR-003).** New `tests/design-foundation/normalize-older-news.test.ts`, 7 tests, run on three fixture pages taken from real older pages (one English, one Swedish, one with no `<header>` at all):
  - after normalising, the page has `data-rm-frame="header"` and `data-rm-frame="footer"`
  - the old `site-header`, `article-top-nav` and old footer are gone
  - the skip link targets the page's `main` id, adding one if missing
  - the article body hash between header and footer is unchanged
  - the head, metadata and JSON-LD are unchanged apart from the stylesheet link
  - running the normaliser twice gives the same bytes (idempotent)
  - a page that already has the frame is left byte-identical
- [x] **Step 9. Business logic, Green: older news pages.** In `scripts/normalize-static-html-chrome`:
  - add `news/older-frame.ts`, which replaces the old header and footer with `buildFrameHeader` and `buildFrameFooter` (canonical path from the file name, language from `langFromNewsFile`)
  - change pass 2 in `cli.ts` to call it instead of `normalizeLegacyNewsChrome` for pages without the frame
  - delete `legacyNewsHeader` and its callers once nothing uses them
  - run the normaliser over `news/`, then check against the Step 1 baseline that 0 pages lack the frame and every recorded body hash is unchanged
- [x] **Step 10. Business logic, Refactor.** Remove the now-unused older-chrome helpers (`addNewsHeaderLinks`, `addNewsQuickLinks`, `chrome/footer.ts`'s old `footer` and `chrome-i18n` strings), but only those nothing else imports, checked with Knip. Update the existing tests that pin the old news chrome on purpose and name them in `code-summary.md`.
- [x] **Step 11. Business logic, Red/Green: regenerate.** Add a test asserting that every HTML file under `news/` and every static page has exactly one frame header, one frame footer and one tagline. Run the prebuild generators that write pages (articles, news indexes, sitemap, political intelligence, content pages, learn, homepage, normaliser, backfill, strip, i18n-static-pages, check-interface-text, fix-hreflang) until it passes.
- [x] **Step 12. Frontend behaviour, Red: rendered frame (US1.4 AC1.4.1–3, US1.5 AC1.5.1–2).** Extend `cypress/e2e/design-foundation.cy.js` or add `cypress/e2e/site-frame.cy.js`, run on the homepage, a newer article, an older article and a static page at 360 and 1600 px:
  - the tagline is visible under the name
  - switching the interface to German shows the German tagline
  - Arabic lays out the header right to left
  - the footer shows 14 language links with their own names
  - following the Svenska link from an English-only page opens a working page with the Swedish interface
  - in dark mode, the Subscribe button's computed colours are `#8fb0ff` and `#15191f`, and axe reports no contrast issue

  Run it against `vite preview` and record the failure.
- [x] **Step 13. Frontend behaviour, Red then Green (widened 2026-12-07 at the person's request).** Fix what the spec finds, in the frame builders, `frame.css` and the frame-only part of `src/browser/i18n/` (no other browser code):
  - Red first: add Vitest tests (happy-dom) in `tests/design-foundation/frame-runtime.test.ts`, 6 tests: on a content page (no `data-rm-lang`), `?lang=de` translates every `[data-i18n^="frame."]` element in the header and footer; `?lang=ar` and `?lang=he` set `dir="rtl"` and `lang` on the header and footer only; `<html lang>` and the article text stay in the content language; the footer row moves `aria-current="true"` to the active language on every page kind; an unknown `?lang=` value falls back to English; switching back to English restores the frame.
  - Green: make `src/browser/i18n/index.ts` apply the interface language to the frame (`[data-rm-frame]`) on content pages, set the frame's `lang`/`dir`, and update `aria-current` in the footer language row at runtime.
- [x] **Step 14. Frontend behaviour, Refactor.** Re-run the Steps 3–13 tests, plus the existing homepage, news, frame, public-pages and accessibility Cypress specs.
- [x] **Step 15. Build configuration.** Confirm `check-interface-text` in the prebuild fails on a missing tagline translation, by running it once with a key removed from a temporary copy that is not committed. Confirm `npm run build` succeeds.
- [x] **Step 16. Documentation and traceability.**
  - Update the `@module` headers of the changed builders and normaliser files.
  - Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

### Repair for Build and Test loop-back 1 (2026-12-08)

Build and Test found mobile Lighthouse performance at 72–87 on all 16 sampled pages (NFR1, AC2.3.2). The cause is a cumulative layout shift of 0.283 from this unit's frame header. On phone-width screens (`.rm-frame-header-inner` wraps below 900 px), the header is first laid out with the static language label in `.rm-lang-picker-slot`. `src/browser/i18n/switcher.ts` then replaces it with the wider `<select class="rm-language-select">`, the tools row wraps onto another line, and `main` moves down by 0.257. Web-font loading moves `.rm-frame-tools` by a further 0.025. Diagnosis and evidence: `construction/build-and-test/test-results.md`, Loop-back 1. Only these steps run in this attempt; Steps 1–16 stay done.

- [x] **Step 17. Frontend behaviour, Red: no header shift.** Write the failing tests first:
  - `tests/design-foundation/frame-styles.test.ts` (new or extended), 3 tests on `styles/foundation/frame.css`:
    - `.rm-lang-picker-slot` reserves the same minimum inline and block size as `.rm-language-select`
    - the static label inside the slot cannot make the slot narrower than that reserved size
    - the reserved size uses only `--rm-*` tokens or `ch`/`rem` units, so it follows the font size
  - `cypress/e2e/frame.cy.js`, 2 new checks at 360 px and at 412 px (Lighthouse's mobile width), on the homepage and one news article: the header's height and the top of `main` are the same before the language script runs (script blocked with `cy.intercept`) and after it has run.

  Record the failing output.
- [x] **Step 18. Frontend behaviour, Green.** Reserve the picker's size in `styles/foundation/frame.css`: give `.rm-lang-picker-slot` `display: inline-flex` with the `<select>`'s minimum inline size (its longest language name plus padding and border, in `ch`) and `min-block-size: var(--rm-touch)`, and make the select fill the slot. No change to the markup, `switcher.ts` or any other unit's files. Then re-run the Step 17 tests, the unit-scoped command, `cypress/e2e/frame.cy.js`, `site-frame.cy.js` and `design-foundation.cy.js`.
- [x] **Step 19. Verify the score.** `npm run build`, then `npm run lighthouse:batch -- --sample`. Record CLS for the homepage and every page's performance score in `code-summary.md`. If CLS is still above 0.1, look at the web-font shift (fallback font metrics with `size-adjust` in `styles/foundation/base.css`) as a second, separate change, recorded before it is made. Update `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story | Steps |
|---|---|
| US1.4 | 3, 4, 5, 6, 12, 13 |
| US1.5 | 5, 6, 12, 13 |
| US2.4 | 3, 4, 15 |
| US1.7 (AC1.7.3, frame part only) | 1, 8, 9, 11, 12 |

## Files this unit changes

- **Changed:**
  - `scripts/render-lib/chrome/header.ts`, `footer.ts`, `frame-text.ts`
  - `src/browser/i18n/locales/*.json` (14 files)
  - `src/browser/i18n/index.ts` (frame-only runtime translation, direction and current-language marker; Step 13)
  - new test `tests/design-foundation/frame-runtime.test.ts`
  - `styles/foundation/frame.css`, `styles/foundation/tokens.css`
  - `scripts/normalize-static-html-chrome/cli.ts` and `news/*`
  - the regenerated HTML pages under `news/` and the static pages
  - the existing frame tests, updated on purpose
- **New:**
  - `scripts/normalize-static-html-chrome/news/older-frame.ts`
  - `tests/design-foundation/normalize-older-news.test.ts` and its fixtures under `tests/fixtures/older-news/`
  - `tests/design-foundation/older-news-baseline.json`
  - the Cypress frame spec
- **No new Markdown files.**

## Risks

- **Older news pages' layout varies.** The three fixtures cover the known shapes. Step 9 fails loudly on any page whose header or footer it cannot find, instead of skipping it.
- **The body could change by accident.** The hash check in Steps 1 and 9 proves it doesn't.
- **Language links can't always reach a page in that language.** For pages that exist only in English and Swedish, the other languages use `?lang=`, which the frame-only runtime change in Step 13 makes work on content pages too.
