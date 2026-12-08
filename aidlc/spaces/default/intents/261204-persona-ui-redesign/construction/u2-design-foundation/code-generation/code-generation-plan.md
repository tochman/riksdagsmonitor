# Code Generation Plan: U2 u2-design-foundation

## Summary

- Builds: Direction A tokens and light/dark themes, the shared page frame (skip link, header, menu, language picker, theme switch, Subscribe or account, footer), signed-in header state, and the interface-text checks.
- Touches: `styles/foundation/`, `scripts/render-lib/chrome/`, `scripts/normalize-static-html-chrome/`, `src/browser/frame/`, `src/browser/i18n/locales/*.json`, `i18n/` (text records), `scripts/check-interface-text.ts`, `package.json`.
- Tests: about 45 Vitest tests in `tests/design-foundation/` plus one Cypress spec, `cypress/e2e/frame.cy.js` (frame, keyboard, RTL, 360 px, axe).

**Unit:** U2 `u2-design-foundation` (ui). Components: DesignSystem, InterfaceI18n, SiteFrame (`unit-of-work.md`, `components.md`, ADR-001 and ADR-008 in `decisions.md`).

**Stories and what this unit delivers of them:**
- US1.1 frame on every page: AC1.1.1, AC1.1.2, AC1.1.3.
- US1.2 keyboard and screen reader: AC1.2.1, AC1.2.2, AC1.2.3 for the frame; AC1.2.4 adds the automated axe check (each page unit then keeps its pages clean).
- US1.3 one design: AC1.3.1, AC1.3.2, AC1.3.3 for the tokens and the frame.
- US1.4 interface language: AC1.4.1 to AC1.4.4.
- US1.5 right to left: AC1.5.1 (frame), AC1.5.2, AC1.5.3 (frame labels).
- US1.6 dark theme: AC1.6.1 to AC1.6.3.
- US1.7 responsive: AC1.7.2 and AC1.7.3 as shared layout rules; AC1.7.1 (Lighthouse per page) is met by U4 and U5.
- US7.1 plain texts: AC7.1.1 to AC7.1.3.
- US7.2 translations checked: AC7.2.1 to AC7.2.3.
- US8.3: AC8.3.2 (account link and "Members' area" in the header). AC8.3.1 and AC8.3.3 belong to U6 and U1.
- US8.9: AC8.9.2, frame part only (the frame falls back to signed out when the account service fails). The Subscribe message belongs to U6; AC8.9.1 to U4 and U5.

**Change class:** Normal (Hack23 `Change_Management.md`). It changes the frame and theme on every page and adds dependencies (self-hosted fonts and the axe test library). It touches no `.github/agents/*`, `copilot-mcp*.json` or `copilot-setup-steps.yml`. It needs human review and a DCO sign-off.

## Approach

### DesignSystem: tokens and themes

- New `styles/foundation/tokens.css`: every Direction A colour, type size, spacing step, rule width, focus style and touch size as CSS custom properties under `:root` / `html[data-theme="light"]`, and the dark palette under `html[data-theme="dark"]`.
  - Light: ground `#ffffff`, ink `#15191f`, secondary `#3d4654`, small labels `#4a5361`, civic blue `#1f45b5` (hover `#15318a`), tinted band `#eef1f6`, rules `#d9dde3`, input border `#8a94a3`, dark band `#15191f` with text `#d4d9e1`.
  - Dark: ground `#12161c`, ink `#e8ebf0`, secondary `#b7bfcb`, link `#8fb0ff`, tinted band `#1c222b`. Dark rules and input borders are chosen to reach at least 3:1, and the test proves it.
  - Type: `--rm-font-heading: 'Source Serif 4', Georgia, serif`; `--rm-font-text: 'Public Sans', system-ui, sans-serif`. Square corners (`--rm-radius: 0`), 1 px rules.
  - Focus: 3 px solid civic-blue outline, 2 px offset. Touch: `--rm-touch: 44px`.
- New `styles/foundation/base.css`: element defaults from the tokens, `:focus-visible` outline on links, buttons and fields, a 44 px minimum for interactive frame elements, `.rm-ltr` (`direction: ltr; unicode-bidi: isolate`) for the name and numbers, and `.rm-visually-hidden`.
- New `styles/foundation/layout.css`: article, dashboard and long-text page shells built from logical properties (`margin-inline`, `padding-inline`), `.rm-table-scroll` (tables scroll in their own box), and side panels that stack below 600 px.
- New `styles/foundation/frame.css`: header, menu, picker, theme switch, Subscribe or account link and footer, with logical properties so RTL mirrors without extra rules. Long labels wrap (`overflow-wrap: anywhere`, `hyphens: auto`) at 360 px.
- `styles.css` imports the four foundation files first. The old token blocks stay for the pages U4 and U5 have not migrated yet, but the frame uses only `--rm-*` tokens. Direction A replaces the old stylesheet page by page in those units.
- **Fonts:** self-hosted, never from a CDN (`tests/no-external-cdn.test.ts` and the homepage spec forbid Google Fonts). Install `@fontsource-variable/source-serif-4` and `@fontsource-variable/public-sans` (SIL Open Font License) as dev dependencies. A new prebuild step, `scripts/copy-vendor-fonts.ts`, copies the latin and latin-ext woff2 files into `fonts/`. `tokens.css` declares them with `@font-face` and `font-display: swap`, and the head preloads the two text-weight files.
- **Light by default (AC1.6.1):** `scripts/shared/theme-init.ts` (the single source of the anti-flash head script) stops following `prefers-color-scheme`: saved choice, else light. Its copy in `render-lib/chrome/head.ts` is regenerated from it.

### InterfaceI18n: languages, RTL and text checks

- `languages.ts`, `head-script.ts` and `switcher.ts` already resolve `?lang=` → saved choice → browser → English, save the choice and set `lang`/`dir`. This unit keeps that and adds the tests the ACs name: `?lang=de` wins over a saved choice, Arabic browser with nothing saved gives Arabic, an unoffered browser language gives English, and the picker lists all 14 in their own names (AC1.4.1 to AC1.4.4).
- New keys under a `frame` namespace in all 14 locale files: skip link, menu items, "Members' area", language picker label, theme switch labels and pressed-state text, Subscribe, "Your account", footer links. English and Swedish are written plainly in sentence case; the other 12 are AI drafts marked for native review (FR7.3).
- New text records under `i18n/` (data, not code):
  - `jargon-terms.json`: `{ term, reason }`, starting with "political intelligence", "intelligence products" and "OSINT" (AC7.1.2).
  - `text-rules.json`: the key patterns that are headings or menu items (this unit lists `frame.*`; U4, U5 and later units add their namespaces as they rewrite their texts).
  - `native-checks.json`: `{ language, checkedBy, checkedOn, keysVersion }` per non-English language. `keysVersion` is a hash of the English keys and texts at the time of the check.
  - `copy-approvals.json`: `{ key, language, textHash, approvedOn }` for English and Swedish.
- New `scripts/interface-text/` (shim `scripts/check-interface-text.ts`, following the scripts shim-to-folder pattern):
  - Pure checks: key parity across the 14 locales (AC7.2.1), sentence case for keys matching `text-rules.json` (AC7.1.1), jargon terms in English and Swedish (AC7.1.2), missing copy approvals for changed English and Swedish keys (AC7.1.3), missing or stale native checks per language (AC7.2.2, AC7.2.3).
  - Build mode (`npm run check:interface-text`, added to `prebuild` after `i18n-static-pages`): parity, sentence case and jargon. It fails, naming each key.
  - Release mode (`npm run check:interface-text -- --release`): adds copy approvals and native checks. It fails, naming each key or language. A step running it is added to the existing build job in `.github/workflows/release.yml` before the build, with no new action, so the SHA-pin and harden-runner rules hold.
  - Sentence case: the first letter is upper case, and a later word starting with a capital must be on an allow list of proper nouns and abbreviations in `text-rules.json` (Riksdag, Riksdagsmonitor, party and committee codes, language names).

### SiteFrame: the frame

- `scripts/render-lib/chrome/header.ts` `buildHeaderHtml` is rewritten to the Direction A frame. It is still the one builder, used by the article, news-list, sitemap and political-intelligence generators and by the static-page pass (`normalize-static-html-chrome`):
  - The skip link is the first focusable element and targets the page's `main` id (a new `mainId` option, default `main`).
  - The name in `<span class="rm-ltr" dir="ltr">`; menu News, Dashboards, Learn (`/learn/` is built by U4), with `aria-current="page"` on the current section, from a new `currentSection` option worked out from the page path.
  - The language slot (unchanged contract with `switcher.ts`), the theme switch `button` with `aria-pressed`, and a Subscribe link with an empty account slot.
  - The old items (Politicians, Political Intelligence, Sitemap, API docs, three CTAs, breadcrumb subnav) leave the header. Sitemap, open data and source code move to the footer; politicians are reached from Dashboards.
- `footer.ts`: About, Open data, Accessibility, Source code, the same on every page. It no longer injects `/js/theme-toggle.js`.
- `normalize-static-html-chrome`: passes each static page's `main` id and section to the builder, and adds `id="main"` to a `main` that has none. `backfill-translated-chrome.ts` stops adding header CTAs.
- New browser modules in `src/browser/frame/`, started from `src/browser/i18n-entry.ts` (Step 2 confirms it loads on every page; if not, the frame gets its own entry in `vite.config.js`):
  - `theme-switch.ts`: replaces `js/theme-toggle.js` and its copy in `public/js/` (both deleted; `strip-legacy-chrome-script-tags.ts` removes leftover tags). Same storage key `riksdagsmonitor-theme`, sets `html[data-theme]` and `aria-pressed`, translated labels.
  - `session-state.ts`: `GET /api/session` with credentials and a 3-second timeout. `{ signedIn: true }` swaps Subscribe for "Your account" and adds "Members' area" to the menu (AC8.3.2). A network error, timeout, non-200 or `signedIn: false` leaves the signed-out frame unchanged and logs a warning (AC8.9.2 frame part). The email is never written to the page or stored.
  - `current-section.ts`: the pure path-to-section mapping, shared by the builder and the browser.
- Existing tests that assert the old header (`chrome-harmonisation.test.js`, `chrome-decomposition.test.ts`, `chrome-i18n-hero.test.ts`, `render-lib.test.ts`, `theme-toggle.test.js`, `theme-init-ssot.test.ts`, `cypress/e2e/accessibility.cy.js`, `homepage.cy.js`) are updated to the new frame in the Red step that changes the behaviour they check.

## Files

New:
- `styles/foundation/tokens.css`, `base.css`, `layout.css`, `frame.css`
- `src/browser/frame/index.ts`, `theme-switch.ts`, `session-state.ts`, `current-section.ts`
- `scripts/interface-text/` (`parity.ts`, `sentence-case.ts`, `jargon.ts`, `approvals.ts`, `native-checks.ts`, `records.ts`, `cli.ts`, `index.ts`) and the shim `scripts/check-interface-text.ts`
- `scripts/copy-vendor-fonts.ts`; `fonts/` (copied woff2 files, gitignored like the vendored mermaid copy)
- `i18n/jargon-terms.json`, `i18n/text-rules.json`, `i18n/native-checks.json`, `i18n/copy-approvals.json`
- Tests in `tests/design-foundation/`: `tokens.test.ts`, `contrast.test.ts`, `theme-init.test.ts`, `theme-switch.test.ts`, `languages.test.ts`, `interface-text-records.test.ts`, `interface-text-checks.test.ts`, `check-interface-text-cli.test.ts`, `header.test.ts`, `footer.test.ts`, `normalize-frame.test.ts`, `session-state.test.ts`, `current-section.test.ts`, `frame-locales.test.ts`
- `cypress/e2e/frame.cy.js`

Changed (named because the work can't be built without them):
- `styles.css` (imports the foundation files)
- `scripts/render-lib/chrome/header.ts`, `footer.ts`, `head.ts`; `scripts/shared/theme-init.ts`
- `scripts/normalize-static-html-chrome/` (main id and section), `scripts/backfill-translated-chrome.ts`, `scripts/strip-legacy-chrome-script-tags.ts`
- `src/browser/i18n-entry.ts`; `src/browser/i18n/locales/*.json` (14 files, `frame` keys)
- Deleted: `js/theme-toggle.js`, `public/js/theme-toggle.js`
- `package.json`: the two font dev dependencies plus `axe-core` and `cypress-axe`; `copy-vendor-fonts` and `check:interface-text` in `prebuild`; the `check:interface-text` script
- `.gitignore` (`fonts/`); `cypress/support/e2e.js` (imports `cypress-axe`)
- `.github/workflows/release.yml`: one `run:` step for the release text check
- Existing tests named above; the static pages and generated pages change through the prebuild, not by hand

## Steps

- [x] **Step 1** Project structure and configuration: the empty modules, folders and record files above; install `@fontsource-variable/source-serif-4`, `@fontsource-variable/public-sans`, `axe-core` and `cypress-axe` (`npm install --save-dev`); the `package.json` script entries and `.gitignore` line. (all)
- [x] **Step 2** Verify the test runner and record the exact unit-scoped command from `unit-test-instructions.md`; it runs with zero matching tests before Step 3. Confirm `i18n-entry.ts` is loaded on every page type and record which. (all)
- [x] **Step 3** Data model, Red: `tokens.test.ts`, `contrast.test.ts`, `languages.test.ts`, `interface-text-records.test.ts`, `current-section.test.ts`.
  - Every token the frame needs exists in light and dark, and no frame rule uses a raw colour (AC1.3.2).
  - Contrast worked out from the token values with the WCAG formula: text at least 4.5:1 and borders and focus at least 3:1, in both themes (AC1.3.3, AC1.6.3, AC1.2.2).
  - Language resolution: `?lang=de` beats a saved choice; an Arabic browser gives Arabic; an unoffered browser language gives English; 14 languages each named in its own language; ar and he are RTL (AC1.4.1, AC1.4.3, AC1.4.4, AC1.5.1).
  - Record parsers accept valid jargon, rule, native-check and approval files and reject malformed entries with the file and entry named.
  - Path to section: news, dashboards and learn paths map to their section, and others map to none (AC1.1.2).

  Record the failing output. (US1.2–US1.6, US7.1, US7.2)
- [x] **Step 4** Data model, Green.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red: `interface-text-checks.test.ts` (loading and checks) and `frame-locales.test.ts`.
  - Every `frame` key exists in all 14 locales, and a missing key in one language is reported with the key and language (AC7.2.1).
  - Sentence case: "Your account" passes; "Your Account" fails; "Riksdag votes" passes through the allow list (AC7.1.1).
  - A jargon term in an English or Swedish text fails with the key and term; the same word inside a longer allowed word does not (AC7.1.2).
  - A changed English or Swedish text with no approval for its current hash fails, naming the key (AC7.1.3).
  - A language with no native check, or one checked against an older `keysVersion`, fails, naming the language (AC7.2.2, AC7.2.3).

  Record the failing output.
- [x] **Step 7** Data access, Green: the record loaders and checks; English and Swedish `frame` texts; AI drafts for the other 12 languages.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red: `header.test.ts`, `footer.test.ts`, `normalize-frame.test.ts`, `theme-init.test.ts`, and the updated existing chrome and theme tests.
  - The header has, in order: the skip link (first focusable, to the page's main id), the name with `dir="ltr"`, News, Dashboards and Learn, the language slot, the theme switch with `aria-pressed`, and Subscribe (AC1.1.1, AC1.2.1, AC1.5.2).
  - On a news, dashboard and learn page, exactly that item has `aria-current="page"`, and on the homepage none has (AC1.1.2).
  - The footer is the same on every page type and holds About, Open data, Accessibility and Source code (AC1.1.3).
  - The static-page pass gives a `main` with no id the id `main`, keeps an existing id, and points the skip link at it.
  - The head script with nothing saved gives light, and with "dark" saved gives dark, whatever `prefers-color-scheme` says (AC1.6.1).
  - Old header items and the `/js/theme-toggle.js` tag no longer appear.

  Record the failing output.
- [x] **Step 10** Business logic, Green.
- [x] **Step 11** Business logic, Refactor while green: one source for section mapping and labels, no duplicated head script.
- [x] **Step 12** API, Red: `session-state.test.ts`, `theme-switch.test.ts`, `check-interface-text-cli.test.ts`.
  - `{ signedIn: true }` shows "Your account" in place of Subscribe and adds "Members' area"; `{ signedIn: false }`, a 500, a network error and a 3-second timeout all leave the signed-out frame and log one warning (AC8.3.2, AC8.9.2); the email never reaches the page.
  - Pressing the theme switch sets `data-theme="dark"`, `aria-pressed="true"` and saves the choice; pressing again returns to light; storage that throws still switches for the visit (AC1.6.2).
  - The CLI in build mode exits 0 on clean fixtures and 1 with the keys named on bad ones; `--release` also fails on a missing approval or native check, naming them.

  Record the failing output.
- [x] **Step 13** API, Green.
- [x] **Step 14** API, Refactor while green.
- [x] **Step 15** Frontend behaviour, Red: `cypress/e2e/frame.cy.js` against `vite preview`, on the homepage, the news list, a dashboard and an article.
  - The header holds the name, News, Dashboards, Learn, the picker, the theme switch and Subscribe, and the footer is present (AC1.1.1, AC1.1.3).
  - The first Tab shows "Skip to content", and Enter moves focus to `main` (AC1.2.1).
  - At 360 px wide, every frame link, button and field is at least 44 × 44 px, and the page does not scroll sideways (AC1.2.3, AC1.7.2).
  - axe reports no WCAG 2.1 AA violations in the frame (AC1.2.4).
  - The theme switch turns the dark theme on, and it survives a reload (AC1.6.2).
  - Picking Arabic keeps Arabic on the next page and after a reload, `dir="rtl"`, the menu starts on the right, and the name reads left to right (AC1.4.2, AC1.5.1, AC1.5.2).
  - German and Finnish frame labels wrap without overlapping at 360 px (AC1.5.3).
  - Headings use Source Serif 4 and text uses Public Sans (AC1.3.1).

  Record the failing output.
- [x] **Step 16** Frontend behaviour, Green: the foundation CSS, the frame CSS, fonts and the browser frame modules wired in.
- [x] **Step 17** Frontend behaviour, Refactor while green.
- [x] **Step 18** Environment and build configuration: run `npm run prebuild` and confirm the frame on every page type; run the release-mode text check and record which languages and keys it names (expected: every non-English language until the native checks are recorded); measure `assets/styles.css` against `budget.json` and record it; run `npx tsc -p tsconfig.browser.json --noEmit`, `npx tsc -p tsconfig.scripts.json --noEmit` and `npx eslint styles src/browser/frame src/browser/i18n scripts/interface-text scripts/check-interface-text.ts scripts/copy-vendor-fonts.ts scripts/render-lib/chrome scripts/normalize-static-html-chrome tests/design-foundation`.
- [x] **Step 19** Documentation and traceability: `@module` headers on every new module; extend `TRANSLATION_GUIDE.md` (text records, the checks and how to record a native check or an approval); `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | all (setup) |
| 3–5 | US1.1 (AC1.1.2), US1.2 (AC1.2.2), US1.3 (AC1.3.2, AC1.3.3), US1.4 (AC1.4.1, AC1.4.3, AC1.4.4), US1.5 (AC1.5.1), US1.6 (AC1.6.3), US7.1, US7.2 |
| 6–8 | US7.1 (AC7.1.1–AC7.1.3), US7.2 (AC7.2.1–AC7.2.3) |
| 9–11 | US1.1 (AC1.1.1–AC1.1.3), US1.2 (AC1.2.1), US1.5 (AC1.5.2), US1.6 (AC1.6.1) |
| 12–14 | US1.6 (AC1.6.2), US8.3 (AC8.3.2), US8.9 (AC8.9.2 frame part), US7.1, US7.2 (CLI) |
| 15–17 | US1.1, US1.2 (AC1.2.1, AC1.2.3, AC1.2.4), US1.3 (AC1.3.1), US1.4 (AC1.4.2), US1.5 (AC1.5.1–AC1.5.3), US1.6 (AC1.6.2), US1.7 (AC1.7.2, AC1.7.3) |
| 18, 19 | all |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "bugfix",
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
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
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
  "input_sha256": "sha256:38b2b4bc870b124bb4b4eb3996038ea4590e45ca861d9d9aa11e746b4d7dc32c",
  "contract_sha256": "sha256:d308174cb9dd79d018fd809aa12a3ba277e80ce92cbc3f9c73e3036047adae67"
}
```

## Sources

- `unit-of-work.md` (U2: tokens and themes, 14-language text with RTL, text checks, shared frame; the frame reads U1's `session` function and falls back to signed out), `unit-of-work-story-map.md` (U2 owns 11 stories), `components.md` (DesignSystem, InterfaceI18n, SiteFrame), `decisions.md` (ADR-001 shared layer, ADR-008 text checks), `requirements.md` (FR1.1–FR1.7, FR7.1–FR7.3, FR8.5, NFR1, NFR3, NFR4, NFR8, NFR10, NFR11), `stories.md` (US1.1–US1.7, US7.1, US7.2, US8.3, US8.9)
- `ideation/rough-mockups/wireframes.md` and `canvas/A-*.dc.html`: Direction A colours, dark palette, fonts, focus style, contrast table, frame contents and footer links
- Workspace: `scripts/render-lib/chrome/header.ts` and `footer.ts` (the one header and footer builder), `scripts/normalize-static-html-chrome/` (static pages), `js/theme-toggle.js` and `scripts/shared/theme-init.ts` (today's theme), `src/browser/i18n/` (language resolution, picker, locales with 688 keys each), `supabase/functions/session/index.ts` (`GET /api/session` returns `{ signedIn, email? }`), `budget.json`, `tests/no-external-cdn.test.ts`

## Assumptions & Open Questions

- [assumption] **The sentence-case and jargon checks cover only the keys listed in `text-rules.json`.** This unit lists the frame keys. The homepage, news, dashboard and Learn texts are rewritten in U4 and U5, which add their namespaces, so the build check does not fail on texts nobody has rewritten yet.
- [assumption] **The release text check fails until each non-English language has a recorded native check.** That is the intent of AC7.2.3, so a release cannot pass until the maintainer records the 13 checks in `i18n/native-checks.json`.
- [assumption] **Fonts come from the Fontsource npm packages**, copied into `fonts/` at build time, because the project forbids external font CDNs. These are two new dev dependencies under the SIL Open Font License.
- [assumption] **Politicians, Political Intelligence, Sitemap and API docs leave the main menu**, as the Direction A frame on the canvas has only News, Dashboards and Learn. Sitemap, open data and source code are reached from the footer, and politicians from Dashboards.
- [assumption] **The old token blocks in `styles.css` stay** until U4 and U5 move each page to the Direction A tokens. Only the frame and the foundation layer use the new tokens in this unit.
- [assumption] **Adding one `run:` step to `release.yml`** is the way to make the release check run at release time (AC7.1.3, AC7.2.3). It uses no new action, so the SHA-pin and harden-runner rules are unaffected.
