# Code Generation Plan: U8 u8-static-pages

U8 brings the remaining static pages into Direction A:
- privacy, in the long-text layout of its board, with the contents list and the companies table as a ruled table that stacks on phone
- open data, as drawn in `A-OpenData`: a ruled downloads table with each file's build date, the licence link to the Riksdag's open data terms, and the credit to the CIA project as the source
- the politician dashboard page, the political-intelligence pages and the sitemap pages, which have no board: the foundations and frame, no banner picture, and the US1.1–US1.3 checks

It implements US1.10 (AC1.10.1, AC1.10.2), FR3.6, FR3.7 and the open data part of ADR-005.

## Summary

- Builds: Direction A privacy and open data pages (ruled tables, build dates, licence link, CIA credit), and the politician dashboard, political-intelligence and sitemap pages without the banner and on the foundations
- Touches: `scripts/generate-content-pages/privacy.ts` and `open-data.ts`, `scripts/political-intelligence/render/*`, `scripts/sitemap-html/render/page.ts`, `politician-dashboard.html`, the long-text and open data blocks of `styles/foundation/pages.css`, the regenerated privacy, open data, political-intelligence and sitemap pages, `openData.*` texts in the 14 locale files
- Tests: about 27 new Vitest tests in 4 files under `tests/public-pages/`, and a Cypress spec of 6 checks over 5 pages at 360 and 1600 px in both themes

## Sources

- `inception/units-generation/unit-of-work.md` (U8), `inception/domain-design/components.md` (PageRenderers, `OpenDataEntry`), `decisions.md` (ADR-005), `inception/user-stories/stories.md` (US1.10), `inception/requirements-analysis/requirements.md` (FR1, FR3.6, FR3.7, FR5.1, NFR2, NFR3, NFR6)
- `inception/refined-mockups/canvas/A-OpenData.dc.html`, `A-Tables-Phone.dc.html`, `mockups.md` (licence and build date decisions), `interaction-spec.md` (stacked rows), `design-system-mapping.md`, `accessibility-checklist.md`
- U1 and U2 `code-summary.md`: `.rm-table` with stacked rows below 600 px through `td[data-label]`, `.rm-lead`, `.rm-toc`, `.rm-page--long-text`, the frame on every static page, and `.hero-banner { display: none }`.
- Checked in the repo on 2026-12-07:
  - Privacy: `scripts/generate-content-pages/privacy.ts` (`renderPrivacyPage(lang)`, text in `PRIVACY_TEXT`) writes `privacy.html` and `privacy_sv.html` (English and Swedish only). Markup is already `.rm-page--long-text` with `.rm-lead` and `nav.rm-toc`.
  - Open data: `scripts/generate-content-pages/open-data.ts` (`listOpenDataFiles`, `renderOpenDataPage`) writes the single page `open-data/index.html`, translated in the browser through `openData.*` keys. It lists every CSV under `cia-data/` with title (from `cia-data/data-manifest.json`), size and link in `table.rm-open-data-table`, not `.rm-table`, with no `data-label`, no date, no licence and no credit.
  - The same CLI also writes the Subscribe, sign-in, account and members' pages, which U7 owns.
  - Politician dashboard: `politician-dashboard.html` is a hand-kept page (no generator), post-processed by `i18n-static-pages` and the normaliser. It still carries the hero banner picture. Its dashboard (`#politician-dashboard`, `data-rm-dashboard="politician"`) and its scripts are not changed by U8; U5 owns the dashboards and their gate wiring.
  - Political intelligence: `scripts/generate-political-intelligence.ts` with `scripts/political-intelligence/render/{page,grid,daily-day,style}.ts` writes `political-intelligence.html` and `_sv.html`, with an inline `PI_EXTRA_STYLE` and the banner.
  - Sitemap: `scripts/generate-sitemap-html.ts` with `scripts/sitemap-html/render/page.ts` writes `sitemap.html` and `sitemap_sv.html`, with the banner.
  - The banner comes from `renderChromedPage`'s `heroBanner` option, on by default (`scripts/render-lib/chrome/types.ts`).
  - Existing tests: `tests/public-pages/privacy.test.ts`, `open-data.test.ts`, `long-text-pages.test.ts`, `tests/generate-political-intelligence.test.ts`, `tests/political-intelligence-leaf-modules.test.ts`, `tests/generate-sitemap-html.test.ts`, `tests/sitemap-html-leaf-modules.test.ts`, `tests/dashboard-pages.test.js`; Cypress `public-pages.cy.js`, `sitemap.cy.js`, `politician-dashboard.cy.js`.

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

Layers that do not apply to U8: repository and API. U8's testable layers are data model (the open data entries with build date, licence and credit), business logic (the page generators and styles) and frontend behaviour (rendered pages).

## Steps

- [x] **Step 1. Structure and baseline.** Record in `tests/public-pages/static-pages-hooks.json` the hooks the browser code needs on these pages (the `data-i18n` keys, `#politician-dashboard`, `data-rm-dashboard="politician"` and the dashboard's container ids). Record the visible text hash of privacy, political intelligence and sitemap, which must not change apart from labels the board changes. No product code changes.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/public-pages/privacy.test.ts tests/public-pages/open-data.test.ts tests/public-pages/long-text-pages.test.ts tests/generate-political-intelligence.test.ts tests/political-intelligence-leaf-modules.test.ts tests/generate-sitemap-html.test.ts tests/sitemap-html-leaf-modules.test.ts tests/dashboard-pages.test.js` runs green today, and record the command in `unit-test-instructions.md`.
- [x] **Step 3. Data model, Red: open data entries (ADR-005, `A-OpenData`).** Extend `tests/public-pages/open-data.test.ts`, 6 tests on `listOpenDataFiles` with a fixture `cia-data/` folder:
  - each entry has path, title, format, size and `builtAt`
  - `builtAt` is the build date passed to the generator, so the same input gives the same page
  - every CSV in the folder is listed, the subscriber dashboards' files included (ADR-005)
  - the licence URL is the Riksdag's open data terms and the source credit names the CIA project, the same for every entry
  - a file missing from the manifest gets a title from its file name, as today
  - an empty folder throws instead of writing an empty table
- [ ] **Step 4. Data model, Green: open data entries.** Extend `OpenDataEntry` in `open-data.ts` with `builtAt`, `licenceUrl` and `sourceCredit`. The build date comes from an injected `buildDate` option, which the CLI fills with the build's date. Size stays as today.
- [x] **Step 5. Business logic, Red: privacy and open data pages (AC1.10.1).** New `tests/public-pages/long-text-direction-a.test.ts`, 8 tests:
  - privacy keeps the lead, the contents list and its sections, with the companies table as `.rm-table` with a caption, row headers and `data-label` on each cell
  - the privacy text is unchanged against the Step 1 hash
  - open data shows the lead, the licence paragraph with its link, and the CIA credit with a link
  - the downloads table is `.rm-table` with caption, `th scope="col"`, `th scope="row"` per file, and columns name, format, size, last updated, download
  - every cell has a `data-label` with its column's `openData.*` text, so the stacked rows read on phone
  - "Last updated" is a `<time datetime>` with the build date
  - download links name the file in their accessible name and carry `data-testid`
  - no inline `style` attribute and no `<style>` element on either page
- [x] **Step 6. Business logic, Green: privacy and open data.** Change `privacy.ts` and `open-data.ts` (`renderOpenDataPage`). Add the new `openData.*` texts (licence sentence and link, source credit, "Last updated", column labels) to the 14 locale files, AI-drafted. Privacy's text stays in `PRIVACY_TEXT` in English and Swedish. Move `.rm-open-data-table` rules onto `.rm-table` and delete what is no longer used.
- [x] **Step 7. Business logic, Red: pages with no board (AC1.10.2, FR3.7).** New `tests/public-pages/no-board-pages.test.ts`, 7 tests on the political-intelligence generator, the sitemap generator and `politician-dashboard.html`:
  - none has a `hero-banner` picture or image
  - each has exactly one frame header, one frame footer and one `main`
  - political intelligence has no inline `<style>`: `PI_EXTRA_STYLE` is gone and its rules live in `pages.css` with tokens only
  - political intelligence and sitemap use `.rm-page--long-text`, `.rm-lead` and `nav.rm-toc`, with no numbered heading or ▸ marker
  - card groups on political intelligence use `.rm-card-grid` only
  - the politician dashboard keeps every hook in `static-pages-hooks.json` and its scripts unchanged
  - English and Swedish versions exist for political intelligence and sitemap, with matching structure
- [x] **Step 8. Business logic, Green: pages with no board.** Pass `heroBanner: false` from the political-intelligence and sitemap generators. Move `PI_EXTRA_STYLE` into a `.pi-*` block in `styles/foundation/pages.css` using tokens, and delete `render/style.ts` if nothing else uses it. Remove the banner picture from `politician-dashboard.html`, touching nothing inside the dashboard section. Do not change the shared `heroBanner` default in `scripts/render-lib/chrome`, which other generators still read.
- [x] **Step 9. Business logic, Red: styles (FR1.2–FR1.5, NFR6).** New `tests/public-pages/static-pages-styles.test.ts`, 6 tests on the stylesheets:
  - the long-text, open data and `.pi-*` rules use only `--rm-*` tokens
  - no gradient, `url(`, scan-line or hex pattern in those rules
  - no radius above 4 px on panels or tables
  - the open data and privacy tables stack below `--rm-stack-below`
  - right to left, the stacked label and value swap sides
  - CSS bytes for political intelligence, sitemap and the politician page stay at or below `tests/design-foundation/css-baseline.json`
- [x] **Step 10. Business logic, Green: styles.** Change the long-text, open data and political-intelligence blocks of `pages.css` only.
- [x] **Step 11. Business logic, Refactor.** Remove duplication between the page generators, then re-run Steps 3–10 tests.
- [x] **Step 12. Regenerate U8's pages.** Run `npx tsx scripts/generate-content-pages.ts`, `npx tsx scripts/generate-political-intelligence.ts` and `npx tsx scripts/generate-sitemap-html.ts`, then `npx tsx scripts/normalize-static-html-chrome.ts`, `npx tsx scripts/i18n-static-pages.ts` and `npx tsx scripts/fix-hreflang.ts --write`. Keep only the changes to `privacy.html`, `privacy_sv.html`, `open-data/index.html`, `political-intelligence.html`, `political-intelligence_sv.html`, `sitemap.html`, `sitemap_sv.html` and `politician-dashboard.html`. Discard any change to the Subscribe, sign-in, account, members' or other pages, which other units own. The sitemap lists pages that exist in this copy of the project; its links do not depend on other units' new files.
- [x] **Step 13. Frontend behaviour, Red: rendered pages (AC1.10.1, AC1.10.2, NFR2).** New `cypress/e2e/static-pages-direction-a.cy.js` over privacy, open data, the politician dashboard, political intelligence and the sitemap, at 360 and 1600 px, in light and dark:
  - headings compute to Source Serif 4 and body text to Public Sans
  - every section shares the page edges, and no banner image is computed
  - the open data and privacy tables are ruled at 1600 px and stacked rows with labels at 360 px, with no sideways scrolling
  - open data shows the licence link, the CIA credit and a "Last updated" date on every row
  - the politician dashboard still loads its charts as before
  - axe reports no contrast, table or landmark issue in either theme, including Arabic with `?lang=ar` on open data

  Run it against `vite preview` and record the failure.
- [x] **Step 14. Frontend behaviour, Green.** Fix what the spec finds, in the files of Steps 4–10 only. Regenerate as in Step 12. As the person decided on 2026-12-07, two more changes are allowed: (1) delete the old `.error-message`, `.chart-card` and `.chart-card::before` rules (and other legacy rules there that override the foundation, such as `.loading-spinner` and `.top10-list`) from the inline `<style>` in the `<head>` of `politician-dashboard.html`, leaving `<main>`, the dashboard section and its scripts unchanged; (2) add `data-label` to `ALLOWED_TRANSLATED_ATTRS` in `src/browser/i18n/index.ts`, with a failing test first, so stacked-row labels follow the interface language.
- [x] **Step 15. Frontend behaviour, Refactor.** Re-run the Steps 3–14 tests, plus the existing `public-pages.cy.js`, `sitemap.cy.js` and `politician-dashboard.cy.js`.
- [x] **Step 16. Build configuration.** Confirm `npx tsx scripts/check-interface-text.ts` passes with the new `openData.*` texts, the prebuild passes the build date to the open data generator, and `npx vite build` succeeds.
- [x] **Step 17. Documentation and traceability.** Update the `@module` headers of the changed generator files. Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story or decision | Steps |
|---|---|
| US1.10 AC1.10.1 (privacy, open data) | 3, 4, 5, 6, 9, 10, 12, 13, 14 |
| US1.10 AC1.10.2 (politician dashboard, political intelligence, sitemap) | 7, 8, 9, 10, 12, 13, 14 |
| ADR-005 (every dataset listed, CIA credit) | 3, 4, 5 |
| FR5.1 (hooks kept) | 1, 7, 13 |

## Files this unit changes

- **Changed:**
  - `scripts/generate-content-pages/privacy.ts`, `open-data.ts`, `cli.ts` (the build date option)
  - `scripts/political-intelligence/render/page.ts`, `grid.ts`, `daily-day.ts`; `scripts/political-intelligence/render/style.ts` deleted if unused
  - `scripts/sitemap-html/render/page.ts`
  - `politician-dashboard.html` (the banner picture, and the legacy rules in its head `<style>` per Step 14)
  - `src/browser/i18n/index.ts` (`data-label` allowed as a translated attribute, Step 14)
  - `styles/foundation/pages.css` (the long-text, open data and political-intelligence blocks only)
  - `privacy.html`, `privacy_sv.html`, `open-data/index.html`, `political-intelligence.html`, `political-intelligence_sv.html`, `sitemap.html`, `sitemap_sv.html`, regenerated
  - `src/browser/i18n/locales/*.json` (14 files, `openData.*` keys only)
  - `tests/public-pages/open-data.test.ts`, and existing tests that pin today's markup of these pages, updated on purpose
- **New:**
  - `tests/public-pages/static-pages-hooks.json`, `long-text-direction-a.test.ts`, `no-board-pages.test.ts`, `static-pages-styles.test.ts`
  - `cypress/e2e/static-pages-direction-a.cy.js`
- **No new Markdown files.**

## Risks

- **Merge conflicts with the other units of the batch.** `pages.css` and the locale files are shared with U3, U4, U6 and U7. U8 edits only its own blocks and the `openData.*` keys.
- **The content-pages generator also writes U7's pages.** Step 12 keeps only U8's output.
- **The politician page is shared with U5.** U8 removes only the banner picture outside the dashboard section; U5 later adds the gate inside it.
- **Build date.** The date is the build's date, not each file's upstream change date, as decided at Refined Mockups (Q2). Tests inject a fixed date so the output does not change between runs.
- **Licence wording.** The link goes to the Riksdag's own open data page; the maintainer confirms the exact terms before release (refined mockups assumption).
