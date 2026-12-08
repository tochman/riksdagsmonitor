# Code Generation Plan: U1 u1-foundation

U1 delivers the Direction A stylesheet for both themes. It puts the stylesheet into cascade layers, deletes the older rules, adds the card grid and stacked tables, and sets the theme rule. It implements US1.1, US1.2, US1.3 and US1.11 from `unit-of-work.md` and `requirements.md` (FR1, FR4, NFR6), following ADR-001 and ADR-004 in `decisions.md`.

## Sources

- `inception/units-generation/unit-of-work.md` (U1), `inception/units-generation/unit-of-work-story-map.md`
- `inception/domain-design/components.md` (DesignFoundation, ThemeController), `inception/domain-design/decisions.md` (ADR-001, ADR-004)
- `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`
- `inception/refined-mockups/design-system-mapping.md` (tokens, contrast) and `accessibility-checklist.md`
- Checked in the repo on 2026-12-07:
  - `styles.css` has 14,262 lines. It imports `styles/foundation/*` first, then `styles/components/*` and `styles/themes/article-types.css`, then the older rules, which include 45 `prefers-color-scheme` blocks.
  - Pages link `styles.css` directly.
  - The theme bootstrap is the single source `js/theme-init.js`, inlined into every page by `scripts/shared/theme-init.ts` and `scripts/render-lib/chrome/head.ts`. Today it defaults to light (old AC1.6.1).
  - The page CSP already allows `'unsafe-inline'` scripts.

## Deviation from ADR-004, for your decision at Plan Approval

ADR-004 chose to move the theme script into a first-party file, so the Content Security Policy would need no hash. The code shows two things that change this:
- The CSP on every page already allows `'unsafe-inline'`, so inline code needs no hash.
- The bootstrap is already one source (`js/theme-init.js`), inlined everywhere by one helper, precisely to avoid a flash of the wrong theme.

A separate file would add a render-blocking request on every page and gain no security. **This plan keeps the inline single-source bootstrap** and changes only its default (FR4: the computer's setting picks the starting theme when nothing is stored). To keep the file approach instead, choose Request Changes and say so.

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

Layers that do not apply to U1: data model, repository and API. U1 has no database, data access or endpoint. Its testable layers are business logic (the theme bootstrap and the CSS contract checks) and frontend behaviour (rendered pages).

## Steps

- [x] **Step 1. Structure and baseline (US1.1, NFR6).** Build once and record the baseline in `tests/design-foundation/css-baseline.json`: the bytes of the built CSS per page kind (homepage, news list, article, dashboard, members' page, static page), and the list of older selectors that still match each kind. No product code changes.
- [x] **Step 2. Runner.** Verify `npx vitest run tests/design-foundation` runs green today, and record the command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: cascade layers (US1.1, ADR-001).** New `tests/design-foundation/cascade-layers.test.ts`, 6 tests:
  - `styles.css` opens with `@layer legacy, foundation, components, pages;`
  - every `styles/foundation/*` import is in `layer(foundation)`
  - component and theme imports are in `layer(components)`
  - no unlayered rule remains after the imports
  - no `!important` is added
  - the token file is in the foundation layer

  Run it and record the failing output.
- [x] **Step 4. Business logic, Green: cascade layers.** Add the layer statement and `layer()` to the imports in `styles.css`. Wrap the remaining older rules in `@layer legacy { … }` for now, so they stop beating the foundation. Run until green.
- [x] **Step 5. Business logic, Red: theme default (US1.11, FR4).** Update `tests/design-foundation/theme-init.test.ts` and `tests/theme-init-ssot.test.ts`, 6 tests:
  - a stored `dark` or `light` wins over the computer's setting
  - with nothing stored, `prefers-color-scheme: dark` gives dark and light gives light
  - an invalid stored value is removed and the computer's setting is used
  - blocked storage falls back to the computer's setting
  - the inlined bytes are identical on every generated page

  This replaces the old "light by default" tests (old AC1.6.1) on purpose.
- [x] **Step 6. Business logic, Green: theme default.** Change `js/theme-init.js` and the fallback string in `scripts/shared/theme-init.ts` to read `matchMedia('(prefers-color-scheme: dark)')` when nothing is stored. Re-inline it into the static pages through the existing normaliser step.
- [x] **Step 7. Business logic, Red: theme rule and no patterns (US1.2 AC1.2.3, US1.11 AC1.11.2–3).** New `tests/design-foundation/theme-rule.test.ts`, 6 tests:
  - no `@media (prefers-color-scheme…)` rule in any shipped CSS file
  - no `repeating-linear-gradient`, `repeating-radial-gradient` or hex-pattern `background-image` in either theme
  - `html[data-theme="dark"]` defines every colour token that light defines
  - the dark tokens match `design-system-mapping.md`
  - the light control border is `#858e9b`
  - each text and ground pair is at least 4.5:1, extending `contrast.test.ts`
- [x] **Step 8. Business logic, Green: theme rule.** Remove the 45 `prefers-color-scheme` blocks, plus the 3 in `styles/components/article-scannability.css` and `styles/themes/article-types.css`. Keep only what `[data-theme="dark"]` needs. Remove the pattern backgrounds. Update the tokens in `styles/foundation/tokens.css`.
- [x] **Step 9. Business logic, Red: card grid and stacked tables (US1.3).** New `tests/design-foundation/grid-tables.test.ts`, 6 tests:
  - one `.rm-card-grid` rule with the shared columns and gap
  - cards set `min-width: 0` and `overflow-wrap: anywhere` (long German words)
  - `.rm-table` has the 4 px ink top rule and the 1 px header rule
  - below the phone breakpoint, rows stack as label and value pairs
  - stacked cells keep their header text through `data-label`
  - no other card grid rule exists in the foundation or component layers
- [x] **Step 10. Business logic, Green: card grid and stacked tables.** Implement them in `styles/foundation/layout.css` and `styles/foundation/pages.css`.
- [x] **Step 11. Business logic, Red: older rules gone (US1.2 AC1.2.1–2, NFR6).** New `tests/design-foundation/legacy-removed.test.ts`, 7 tests:
  - the `legacy` layer is empty or absent
  - no `counter()` heading numbers
  - no `▸` list markers
  - no translucent rounded section panels
  - no hero gradient or banner image rules
  - no rule sets `font-family` outside the foundation tokens
  - the built CSS bytes per page kind are at or below `css-baseline.json`
- [x] **Step 12. Business logic, Green: delete the older rules, page kind by page kind.** In this order: homepage, news list, article, dashboard, members' pages, static pages. For each kind:
  1. move the few older rules it still needs into `styles/foundation/` or its component file, using `--rm-*` tokens
  2. delete the rest from `styles.css`
  3. run the design-foundation tests and the targeted Cypress spec for that kind

  Article component files that still use older tokens move to `--rm-*`. Run until Step 11 is green.
- [x] **Step 13. Business logic, Refactor.** Remove now-empty files and dead custom properties, and check with Knip. All design-foundation tests and `tsc --noEmit` stay green.
- [x] **Step 14. Frontend behaviour, Red: rendered checks (US1.1 AC1.1.1–3, US1.2, US1.11 AC1.11.2).** New Cypress spec `cypress/e2e/design-foundation.cy.js`, run on the homepage, one article, one dashboard and one static page at 360 and 1600 px:
  - heading font is Source Serif 4 with `hyphens: none`, and body font is Public Sans
  - the main sections share left and right edges
  - the ground is white with ink `#15191f` in light
  - no scan-line background in dark
  - with the computer set to dark and the stored choice light, the page computes exactly as in light

  Run it against `vite preview` and record the failure.
- [x] **Step 15. Frontend behaviour, Green.** Fix whatever the spec finds, in foundation CSS only, until it passes.
- [x] **Step 16. Frontend behaviour, Refactor.** Tidy selectors and keep specificity flat. Re-run Steps 3–15 tests, plus the existing homepage, dashboard and news Cypress specs (AC1.12.1).
- [x] **Step 17. Build configuration.** Confirm the Vite build keeps the `@layer` order, since Lightning CSS or esbuild must not reorder it. Add a build assertion to `tests/design-foundation/cascade-layers.test.ts` that reads the built CSS in `dist/`.
- [x] **Step 18. Documentation and traceability.**
  - Update the `@module` header comment at the top of `styles.css` and the header of `js/theme-init.js`.
  - Set US-0405 to 🚧 In progress in its epic file, its **Status** line and `docs/FEATURES.md`.
  - Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

### Repair for Build and Test loop-back 2 (2026-12-08)

Build and Test run 2 found `/news/2026-02-10-biodiversity-citizenship-en.html` at 87 on mobile Lighthouse performance (NFR1, AC2.3.2), with CLS 0.255 on `div.article-content`. With the web fonts blocked it scores 100 and CLS is 0. The self-hosted fonts in `styles/foundation/tokens.css` use `font-display: swap`, and Source Serif 4 is wider than its fallback (Georgia, then the system serif), so the long article `h1` rewraps when the font arrives and pushes the article down. Diagnosis: `construction/build-and-test/test-results.md`, Run 2 and Loop-back 2. Only these steps run in this attempt; Steps 1–18 stay done.

- [x] **Step 19. Frontend behaviour, Red: fonts swap without moving the page.** Write the failing tests first:
  - `tests/design-foundation/font-fallback.test.ts` (new), 4 tests on `styles/foundation/tokens.css`:
    - an `@font-face` named `Source Serif 4 Fallback` uses `src: local(...)` for Georgia (with a Times New Roman / serif-family local fallback) and sets `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override`
    - a `Public Sans Fallback` face does the same over Arial / Helvetica
    - `--rm-font-heading` and `--rm-font-text` list the fallback family straight after the web font and before the generic stack
    - no fallback rule loads a remote URL (local faces only, NFR6)
  - `cypress/e2e/design-foundation.cy.js` or a new check in `news-direction-a.cy.js`, at 412 px on `/news/2026-02-10-biodiversity-citizenship-en.html` and one new-style article: the article `h1` height and the top of the article body are the same within 4 px with `*.woff2` blocked by `cy.intercept` and with the fonts loaded (after `document.fonts.ready`).

  Record the failing output.
- [x] **Step 20. Frontend behaviour, Green.** Add the two fallback `@font-face` rules to `styles/foundation/tokens.css` with metric overrides computed from the font files' own metrics (unitsPerEm, ascender, descender, lineGap and average character width of Source Serif 4 against Georgia, Public Sans against Arial; record the numbers and how they were worked out in `code-summary.md`), and put the fallback families into `--rm-font-heading` and `--rm-font-text`. No other file, no new font download, no change to `font-display`. Re-run the Step 19 tests, the unit-scoped command and `design-foundation.cy.js`.
- [x] **Step 21. Verify the score.** Rebuild (`npx vite build` then `npm run postbuild`), then `npm run lighthouse:batch -- --sample`. Record the biodiversity article's CLS and every page's performance score in `code-summary.md`. If the article is still below 90, record what remains rather than widening the change. Update `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story | Steps |
|---|---|
| US1.1 | 1, 3, 4, 12, 14, 15, 17 |
| US1.2 | 7, 8, 11, 12, 14 |
| US1.3 | 9, 10, 14 |
| US1.11 | 5, 6, 7, 8, 14 |

## Files this unit changes

- **Changed:**
  - `styles.css`
  - `styles/foundation/tokens.css`, `layout.css`, `pages.css`, `base.css`
  - `styles/components/*.css`, `styles/themes/article-types.css`
  - `js/theme-init.js`, `scripts/shared/theme-init.ts`
  - the inlined bootstrap in the static HTML pages, through the existing normaliser
  - `tests/design-foundation/theme-init.test.ts`, `tests/theme-init-ssot.test.ts`, `tests/design-foundation/contrast.test.ts`
  - the US-0405 epic file and `docs/FEATURES.md`
- **New tests:**
  - `tests/design-foundation/cascade-layers.test.ts`, `theme-rule.test.ts`, `grid-tables.test.ts`, `legacy-removed.test.ts`
  - `tests/design-foundation/css-baseline.json`
  - `cypress/e2e/design-foundation.cy.js`
- **No new Markdown files.**

## Risks

- **Deleting older rules can break pages that relied on them.** Step 12 goes page kind by page kind, with that kind's Cypress spec run each time.
- **Old tests pin today's look.** Existing tests that pin the old look, such as "light by default", are updated on purpose and named in `code-summary.md`, not deleted silently.
