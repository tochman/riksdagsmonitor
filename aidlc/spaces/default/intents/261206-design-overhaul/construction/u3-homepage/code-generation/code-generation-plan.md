# Code Generation Plan: U3 u3-homepage

U3 brings the homepage into the Direction A layout of its board (`A-Home-Dark`, and the light homepage board from Rough Mockups):
- a plain top section: the headline and one sentence, with no banner image and no gradient
- the hemicycle and the seat list side by side on desktop, stacked on phone
- "This week", the search, the three steps and the Subscribe band on the one card grid and page width
- the same page in the dark theme, using only the tokens U1 and U2 already set

It implements US1.6 (AC1.6.1, AC1.6.2) and FR3.1 from `requirements.md`, and keeps the FR5.1 hooks.

## Summary

- Builds: the Direction A homepage (top section, hemicycle and seat list, This week, search, steps, Subscribe band) in light and dark
- Touches: `scripts/generate-homepage/sections.ts` and `hemicycle.ts`, the `.rm-home*` rules in `styles/foundation/pages.css`, `index.html` (only between the `rm-home` markers), `home.*` texts in the 14 locale files
- Tests: about 20 new Vitest tests in 3 files under `tests/public-pages/`, and a Cypress spec of 6 checks at 360 and 1600 px in both themes

## Sources

- `inception/units-generation/unit-of-work.md` (U3), `inception/domain-design/components.md` (PageRenderers), `inception/user-stories/stories.md` (US1.6), `inception/requirements-analysis/requirements.md` (FR1, FR3.1, FR5.1, NFR2, NFR3, NFR6)
- `inception/refined-mockups/canvas/A-Home-Dark.dc.html`, `design-system-mapping.md` (h1 48/34 px, body 17 px, 1200 px container, square panels), `accessibility-checklist.md`
- U1 and U2 `code-summary.md`: tokens, `.rm-card-grid`, `.rm-button`, the frame and the dark Subscribe tokens already exist.
- Checked in the repo on 2026-12-07:
  - `index.html` is one file for all 14 languages. `scripts/generate-homepage/render.ts` (`replaceHomeMain`) rewrites only the part between `<!-- rm-home:start -->` and `<!-- rm-home:end -->`, the `<main id="main-content" class="rm-home" data-rm-home>`. The head and frame come from later prebuild steps.
  - `scripts/generate-homepage/sections.ts` (`renderHomeMain`) holds `renderHero`, `renderThisWeek`, `renderSearch`, `renderSteps` and `renderSubscribe`. `hemicycle.ts` draws the seats and the seat summary.
  - The homepage carries no `hero-banner` any more. Homepage styles are in `styles/foundation/pages.css` (about lines 22–330).
  - Browser hooks the homepage must keep: `[data-rm-home]`, `[data-rm-this-week]`, `a[data-rm-lesson-sv]`/`data-rm-lesson-en`, `form[data-rm-home-search]`, `[data-rm-home-search-results]`, the 7 `[data-rm-search-text]` spans, the save-search hooks, and the ids `main-content`, `rm-home-title`, `rm-home-seats-summary`, `rm-home-week-title`, `rm-home-search-title`, `rm-home-search-input`, `rm-home-steps-title`, `rm-home-subscribe-title`. About 57 `home.*` `data-i18n` keys.
  - Existing tests: `tests/public-pages/homepage-render.test.ts`, `hemicycle.test.ts`, `seats.test.ts`, `this-week.test.ts`, `home-search.test.ts`, `tests/home/save-search.test.ts`; Cypress `homepage.cy.js`, `public-pages.cy.js`, `save-search.cy.js`, `accessibility.cy.js`.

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

Layers that do not apply to U3: data model, repository and API. U3's testable layers are business logic (the homepage generator's markup) and frontend behaviour (the rendered page).

## Steps

- [x] **Step 1. Structure and baseline.** Record in `tests/public-pages/homepage-hooks.json` every hook the browser code needs on the homepage (the `data-rm-*` attributes, ids and `data-i18n` keys listed under Sources), read from the current `index.html`. No product code changes.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/public-pages/homepage-render.test.ts tests/public-pages/hemicycle.test.ts tests/public-pages/seats.test.ts tests/public-pages/this-week.test.ts tests/public-pages/home-search.test.ts tests/home/save-search.test.ts` runs green today, and record the command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: top section and hooks (US1.6 AC1.6.1, FR3.1, FR5.1).** New `tests/public-pages/homepage-layout.test.ts`, 7 tests on `renderHomeMain` with the existing fixtures:
  - the first section holds one `h1#rm-home-title` and one lead sentence, and nothing else before the seats
  - no `picture`, `img`, `hero-banner`, gradient class or `style` attribute in the top section
  - every hook in `homepage-hooks.json` is still present, each exactly once
  - every section uses the page width wrapper (`rm-wrap`) and no section sets its own width
  - card groups (steps, This week items) use `.rm-card-grid` and no other grid class
  - headings go h1, then h2 per section, with no skipped level
  - interactive elements (search field and button, step links, Subscribe and Sign-in links, This week links) carry `data-testid`
- [x] **Step 4. Business logic, Green: top section and hooks.** Rework `renderHero`, `renderThisWeek`, `renderSteps` and `renderSubscribe` in `scripts/generate-homepage/sections.ts` to the board's order and classes. Add `data-testid` attributes. Keep every hook and id. Where a visible label changes, change its `home.*` text in all 14 locale files in `src/browser/i18n/locales/` (AI-drafted translations).
- [x] **Step 5. Business logic, Red: hemicycle and seat list (AC1.6.2).** Extend `tests/public-pages/hemicycle.test.ts`, 6 tests:
  - the hemicycle SVG has `role="img"` and an accessible name with the seat count
  - it draws 349 seats, coloured by party, with the total in the middle
  - the seat list is a `ul` next to the SVG, with each party's name, seats and share, in `PARTY_ORDER`
  - each party's colour is paired with its name and number, never colour alone
  - the seat list heading names the term
  - with a party missing from the data, the generator throws `SeatDataError` instead of drawing a wrong chamber
- [x] **Step 6. Business logic, Green: hemicycle and seat list.** Change `hemicycle.ts` (`renderHemicycle`, `renderSeatSummary`) and the seats section in `sections.ts`. Party colours stay as they are.
- [x] **Step 7. Business logic, Red: homepage styles (FR1.2–FR1.5, NFR6).** New `tests/public-pages/homepage-styles.test.ts`, 6 tests on `styles/foundation/pages.css`:
  - `.rm-home*` rules use only `--rm-*` custom properties for colour, space and type
  - no `linear-gradient`, `radial-gradient` or `url(` in any `.rm-home*` rule
  - no `border-radius` above 4 px on panels (buttons and fields keep 4 px)
  - the seats section switches from two columns to one below `--rm-stack-below`
  - the h1 size is 48 px on desktop and 34 px on phone, from the type tokens
  - the CSS bytes for the homepage stay at or below `tests/design-foundation/css-baseline.json`
- [x] **Step 8. Business logic, Green: homepage styles.** Rewrite the `.rm-home*` block in `styles/foundation/pages.css` to match the board, deleting the rules that are no longer used. No change to other pages' rules.
- [x] **Step 9. Business logic, Refactor.** Remove duplication between the section renderers, then re-run Steps 3–8 tests.
- [x] **Step 10. Regenerate the homepage.** Run `npx tsx scripts/generate-homepage.ts` only, which rewrites `index.html` between the `rm-home` markers. Check that the frame and head of `index.html` are unchanged by comparing them before and after. No other generator runs in this unit.
- [x] **Step 11. Frontend behaviour, Red: rendered homepage (AC1.6.1, AC1.6.2, NFR2).** New `cypress/e2e/homepage-direction-a.cy.js`, at 360 and 1600 px, in light and dark:
  - no banner image or gradient is computed in the top section
  - the h1 computes to Source Serif 4 and body text to Public Sans
  - every section shares the same left and right edges
  - the hemicycle and seat list sit side by side at 1600 px and stack at 360 px, with no sideways scrolling
  - the search still returns results and This week switches between English and Swedish as before
  - axe reports no contrast or landmark issue in either theme

  Run it against `vite preview` and record the failure.
- [x] **Step 12. Frontend behaviour, Green.** Fix what the spec finds, in `sections.ts`, `hemicycle.ts` and the `.rm-home*` rules only. Regenerate the homepage as in Step 10.
- [x] **Step 13. Frontend behaviour, Refactor.** Re-run the Steps 3–12 tests, plus the existing `homepage.cy.js`, `save-search.cy.js`, `public-pages.cy.js` and `accessibility.cy.js`.
- [x] **Step 14. Build configuration.** Confirm `npx tsx scripts/check-interface-text.ts` passes with the changed `home.*` texts, and `npx vite build` succeeds.
- [x] **Step 15. Documentation and traceability.** Update the `@module` headers of the changed generator files. Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story | Steps |
|---|---|
| US1.6 AC1.6.1 | 1, 3, 4, 7, 8, 10, 11, 12 |
| US1.6 AC1.6.2 | 5, 6, 7, 8, 11, 12 |
| FR5.1 (hooks kept) | 1, 3, 11 |

## Files this unit changes

- **Changed:**
  - `scripts/generate-homepage/sections.ts`, `hemicycle.ts`
  - `styles/foundation/pages.css` (the `.rm-home*` block only)
  - `index.html` (between the `rm-home` markers only)
  - `src/browser/i18n/locales/*.json` (14 files, `home.*` keys only, where a label changes)
  - `tests/public-pages/hemicycle.test.ts`, and existing homepage tests that pin today's markup, updated on purpose
- **New:**
  - `tests/public-pages/homepage-hooks.json`, `homepage-layout.test.ts`, `homepage-styles.test.ts`
  - `cypress/e2e/homepage-direction-a.cy.js`
- **No new Markdown files.**

## Risks

- **Merge conflicts with the other units of the batch.** `styles/foundation/pages.css` and the 14 locale files are shared with U4, U6, U7 and U8. U3 edits only the `.rm-home*` block and `home.*` keys, so the edits stay in separate places.
- **Browser code losing a hook.** Step 1 records every hook and Step 3 fails if one goes missing.
- **Regeneration touching other pages.** Only the homepage generator runs; Step 10 checks that the frame and head of `index.html` stay the same.
