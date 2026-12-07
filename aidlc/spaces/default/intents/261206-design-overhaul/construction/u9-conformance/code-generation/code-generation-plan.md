# Code Generation Plan: U9 u9-conformance

U9 proves the Direction A design holds on every page kind, and gives the maintainer what they need to sign it off:
- a cross-page conformance check over all 16 page kinds at 360 and 1600 px: fonts, edges, card grid, no old decorations, the theme rule, the footer language row, gate states, visible focus and keyboard reach
- a Lighthouse batch over every HTML page the build outputs, measuring mobile performance and accessibility, with a recorded baseline and a list of any page below 90
- the side-by-side checklist: each page next to its board, with its remaining differences to agree or reject
- the existing tests that still pin the old frame, updated on purpose, and the Direction A specs wired into CI

It ships nothing to visitors. It implements US1.12, US2.1, US2.2 and US2.3 (FR3, FR3.7, FR3.8, FR4.2, FR5, FR5.1, NFR1, NFR2, NFR4, NFR5, NFR6).

## Summary

- Builds: one cross-page Cypress conformance spec over 16 page kinds, a Lighthouse batch script with a baseline and a below-90 list, a generated side-by-side checklist page, and CI wiring for all Direction A specs
- Touches: `cypress/e2e/design-foundation.cy.js` (extended), new `scripts/lighthouse-batch.ts` and `scripts/side-by-side-checklist.ts`, a new manual `lighthouse-batch.yml` workflow, `test-homepage.yml` and `release.yml` (spec lists and path filters), `package.json` (`lighthouse` dev dependency and two scripts), `i18n/text-rules.json` (`checkedKeys`), `scripts/render-lib/chrome/header.ts` (hero banner off by default) and the tests that pinned it
- Tests: about 30 new Vitest tests in 4 files, the extended Cypress spec (16 page kinds × 2 widths, light and dark), and three existing tests updated on purpose
- **For your decision at approval:**
  - **Baseline.** NFR1 asked for each page's score before work started; that run never happened. The plan measures the baseline now from a build of `main` (the overhaul is not merged), so it is a true before-score, just recorded late.
  - **Full batch time.** About 1,090 pages at roughly 15 seconds each is about 4.5 hours, so the full batch runs only on demand in its own workflow (`lighthouse-batch.yml`, manual dispatch), never per push. Locally, and in this unit, it runs on one page per page kind (16 pages).
  - **Checklist format.** The project forbids new Markdown files, so the checklist is a generated HTML page in `builds/side-by-side/` (not committed), built from a committed data file listing each page's board and remaining differences.

## Sources

- `inception/units-generation/unit-of-work.md` (U9), `inception/user-stories/stories.md` (US1.12, US2.1, US2.2, US2.3), `inception/requirements-analysis/requirements.md` (NFR1 Lighthouse 90 on every page with a baseline, NFR2 WCAG 2.1 AA, NFR4, NFR5, NFR6, FR2.3 language row, FR3, FR3.7, FR3.8, FR4.2 theme rule; constraint "no new Markdown files"; assumptions: the batch runs outside the per-push job, browser-translated pages measured in English), `inception/domain-design/components.md` (DesignConformanceSuite, `LighthouseResult {pageUrl, performance, accessibility, run}`), `inception/domain-design/decisions.md` (ADR-001: each page kind gets a conformance test)
- `inception/refined-mockups/canvas/canvas.json` (the Direction A boards) and the board files in `inception/refined-mockups/canvas/` and `ideation/rough-mockups/canvas/`
- Earlier units' `code-summary.md` and review files (U1–U8): each lists the board details left out and the remaining differences, which seed the checklist data
- Checked in the repo on 2026-12-07:
  - `cypress/e2e/design-foundation.cy.js` covers 4 pages (`/`, one article, `/dashboards/parties.html`, `/privacy.html`) at 360 and 1600 px: fonts, edges, ground and ink, no background images in dark, the theme rule. It has no card-grid, language-row, gate or focus checks, and 12 of the 16 page kinds are missing. No Cypress spec checks `.rm-card-grid`.
  - Per-unit Direction A specs exist (`homepage-`, `news-`, `dashboards-`, `member-pages-`, `static-pages-direction-a.cy.js`, `site-frame.cy.js`, `frame.cy.js`), but CI runs none of them: `test-homepage.yml`, `test-news.yml`, `test-dashboard.yml` and the `release.yml` shards list only older specs, and no path filter includes `styles/**`.
  - axe-core is loaded through `checkFrameA11y` and `checkPageA11y` in `cypress/support/commands.js`.
  - `.github/workflows/lighthouse-ci.yml` audits 8 production URLs with placeholder scores, and its 90 thresholds only warn. There is no `lighthouse` or `@lhci/cli` package and no Lighthouse baseline.
  - The build outputs about 1,089 HTML files (1,047 under `news/`). Page walkers exist in `tests/design-foundation/frame-page-set.test.ts` (`walk`) and `scripts/normalize-static-html-chrome/paths.ts` (`walkHtmlFiles`).
  - Old-frame tests: `tests/chrome-decomposition.test.ts` (about lines 390–397) and `tests/render-lib.test.ts` (about 1112–1130) require a hero banner by default, matching `scripts/render-lib/chrome/header.ts` `(opts.heroBanner ?? true)`; `cypress/e2e/politician-dashboard.cy.js` (about line 295) "should have cyberpunk theme elements".
  - `i18n/text-rules.json` `checkedKeys` lists `frame.*`, `dashboardFramework.*`, `dashboardViews.*`, `billing.*`, `alerts.*`, `members.*`, `signIn.*` and `privacy.*`; the groups the overhaul added or changed, `openData`, `dashboardGate`, `dashboardHub`, `learn`, `home` and `news`, are not checked.
  - `tests/design-foundation/css-baseline.json` holds the CSS-bytes baseline per page kind (measured 2026-12-07).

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
  "input_sha256": "sha256:5d34ddb73b62299c8c52ab0a067d12a9e806204c5986e1184b3b7b18ae9b5b3b",
  "contract_sha256": "sha256:f31f6343e5c0639cfb8301f1398c71abc9ae4a094f6f1a171b970088bb0cba77"
}
```

Layers that apply to U9: data model (the `LighthouseResult` record and the checklist data), data access (reading the build's page list and the earlier units' differences), business logic (the batch and checklist scripts, the copy-rule and old-frame changes) and frontend behaviour (the rendered conformance check). There is no API layer.

## Steps

- [x] **Step 1. Structure.** Add the `lighthouse` dev dependency (pinned exact version) and the npm scripts `lighthouse:batch` (`tsx scripts/lighthouse-batch.ts`) and `side-by-side` (`tsx scripts/side-by-side-checklist.ts`) to `package.json`. Create empty modules `scripts/lighthouse-batch/` (shim `scripts/lighthouse-batch.ts`) and `scripts/side-by-side-checklist/` (shim `scripts/side-by-side-checklist.ts`), following the shim-to-folder pattern.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/design-foundation tests/public-pages tests/chrome-decomposition.test.ts tests/render-lib.test.ts` runs green today (recording any failure already there), and record the unit-scoped command in `unit-test-instructions.md`.
- [x] **Step 3. Data model, Red.** New `tests/conformance/lighthouse-result.test.ts`, 6 tests on `scripts/lighthouse-batch/result.ts`:
  - `toLighthouseResult` maps a Lighthouse report to `{ pageUrl, pageKind, performance, accessibility, run }` with scores 0–100, rounded
  - a report with a missing category throws with the page named, never records 0
  - `compareToBaseline` marks each page below 90 and each page that dropped from its baseline score, and keeps both lists sorted by score
  - a page with no baseline entry is listed as "new", not as a drop
  - the results file and the baseline file share one schema, checked by a type guard
  - the page-kind mapping covers all 16 page kinds of AC2.1.1 and puts every other path into "other"
- [x] **Step 4. Data model, Green.** Implement `scripts/lighthouse-batch/result.ts`.
- [x] **Step 5. Data access, Red.** New `tests/conformance/page-list.test.ts`, 6 tests on `scripts/lighthouse-batch/pages.ts` against a fixture `dist` folder:
  - `listBuiltPages(distDir)` lists every `.html` file the build output holds, reusing `walkHtmlFiles` from `scripts/normalize-static-html-chrome/paths.ts`
  - it skips `404.html`, redirect stubs and files under `cia-data/`
  - `samplePerKind` returns exactly one page per page kind, the same one on every run
  - a missing `dist` folder fails with a message to run `npm run build` first
  - browser-translated language variants are measured once, in English, as the requirements assume
  - the count of listed pages matches the count of `.html` files in the fixture
- [x] **Step 6. Data access, Green.** Implement `scripts/lighthouse-batch/pages.ts`.
- [x] **Step 7. Business logic, Red: the batch.** New `tests/conformance/lighthouse-batch.test.ts`, 6 tests on `scripts/lighthouse-batch/index.ts` with Lighthouse and the static server replaced by stubs:
  - `--sample` runs one page per kind and `--all` runs every listed page, each with the mobile preset and only the performance and accessibility categories
  - results go to `builds/lighthouse/results.json` and a short summary of the pages below 90 is printed
  - `--baseline` writes `tests/design-foundation/lighthouse-baseline.json` instead, with the git commit it measured
  - a page that fails to load is recorded as failed with its error and does not stop the batch
  - the exit code is non-zero only with `--strict` and a page below 90, so a report run never fails by surprise
  - the server it starts on port 4174 is always stopped, even after an error
- [x] **Step 8. Business logic, Green: the batch.** Implement `scripts/lighthouse-batch/index.ts`, serving `dist/` with `vite preview` on port 4174.
- [x] **Step 9. Business logic, Red: checklist and copy rules.** New `tests/conformance/side-by-side.test.ts`, 7 tests:
  - `tests/design-foundation/side-by-side.json` has one entry per page kind with its board (or "no board" for FR3.7 pages), a sample page URL and a list of remaining differences, each with the unit that left it and `agree` / `reject` / `open`
  - every board named exists in `canvas.json`, and every Direction A board in `canvas.json` is used at least once
  - every page kind of AC2.1.1 has an entry
  - `renderChecklist` produces one HTML page with each page kind, a link to its board and its live page, and its differences as a list with a decision per item, with no inline styles and valid HTMLHint
  - the generated page is written to `builds/side-by-side/index.html`, never into the site
  - `i18n/text-rules.json` `checkedKeys` includes `openData.*`, `dashboardGate.*`, `dashboardHub.*`, `learn.*`, `home.*` and `news.*`
  - `npx tsx scripts/check-interface-text.ts` passes with those groups checked
- [x] **Step 10. Business logic, Green: checklist and copy rules.** Write `tests/design-foundation/side-by-side.json` from the earlier units' code summaries and reviews (each "left out", "not built" or "board detail" item becomes one difference marked `open`), implement `scripts/side-by-side-checklist/`, add the six key groups to `checkedKeys`, and fix any English text the copy rules then flag (the 13 other languages follow the English fix, AI-drafted).
- [x] **Step 11. Business logic, Red: old-frame tests.** Change, on purpose, the tests that pin the old frame so they expect Direction A, and check they fail:
  - `tests/chrome-decomposition.test.ts` and `tests/render-lib.test.ts`: the header has no hero banner by default, and only `heroBanner: true` adds it
  - `cypress/e2e/politician-dashboard.cy.js`: "should have cyberpunk theme elements" becomes a check for the Direction A ground, ink and square panel edges
- [x] **Step 12. Business logic, Green: old-frame tests.** Change the default in `scripts/render-lib/chrome/header.ts` to `(opts.heroBanner ?? false)`. Pages already built keep their (hidden) banner markup until their next regeneration; no page is regenerated in this unit.
- [x] **Step 13. Business logic, Refactor.** Remove duplication between the batch, the page list and the checklist (one page-kind table, one walker), then re-run the Steps 3–12 tests.
- [x] **Step 14. Frontend behaviour, Red: cross-page conformance (US2.1, US1.12, FR2.3, FR4.2, NFR2, NFR4).** Extend `cypress/e2e/design-foundation.cy.js` to one sample page per page kind (the 16 of AC2.1.1, taken from `side-by-side.json`), at 360 and 1600 px, with `/api/session` and `/api/subscription-status` stubbed:
  - headings compute to Source Serif 4 and body text to Public Sans, and every section's edges line up with the frame within 1 px
  - every card group on the page is a `.rm-card-grid`, and no element carries a gradient, glow, scan-line, background image or hero banner that is visible
  - the theme rule: with the computer set to dark and the site switch on light, computed styles equal the plain light run
  - the footer shows the 14-language row with the current language marked
  - on the subscriber dashboard sample, the gate shows "For subscribers" signed out and the dashboard subscribed
  - tabbing through the page gives every focused control a visible focus outline, and reaches every link and button in the main content
  - no sideways scrolling at 360 px, and axe reports no issue in light or dark

  Run it first against the current build, recording what fails, so the Red is honest; pages that already pass are recorded as passing.
- [x] **Step 15. Frontend behaviour, Green.** Fix what the spec finds. A failure that belongs to an earlier unit's page is fixed only if it is a one-line style or markup change; anything larger is recorded in `side-by-side.json` as an `open` difference and listed in `code-summary.md`, not fixed here.
- [x] **Step 16. Frontend behaviour, Refactor.** Re-run the extended spec, then the Direction A specs one at a time: `homepage-direction-a`, `news-direction-a`, `dashboards-direction-a`, `member-pages-direction-a`, `static-pages-direction-a`, `site-frame`, `frame`, `click-paths` and `politician-dashboard`.
- [x] **Step 17. Build configuration.**
  - New `.github/workflows/lighthouse-batch.yml`: manual dispatch only, `step-security/harden-runner` first, every action pinned to a full commit SHA, `permissions: contents: read`; it builds, runs `npm run lighthouse:batch -- --all` and uploads `builds/lighthouse/results.json` and the side-by-side page as artifacts.
  - `test-homepage.yml`: add `styles/**` to the path filters and `design-foundation.cy.js` to the specs.
  - `release.yml`: add the Direction A specs, `design-foundation`, `site-frame` and `frame` to the Cypress shards.
  - Record the baseline: build `main` in a separate git worktree outside the working tree's files (`git worktree add ../riksdagsmonitor-main main`), run `npm run lighthouse:batch -- --sample --baseline` against it, copy the baseline file back, then remove the worktree. Then run `npm run lighthouse:batch -- --sample` on this branch and record both in `code-summary.md`.
  - Confirm `npx tsc --noEmit` is clean for scripts and browser, ESLint passes, and `npx vite build` succeeds.
- [x] **Step 18. Documentation and traceability.** Add `@module` headers to the new scripts. In `code-summary.md`, record the sample baseline and branch scores, every page below 90 with its scores, how to run the full batch, and that `lighthouse-ci.yml` still audits production with warnings only (unchanged). Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story or decision | Steps |
|---|---|
| US1.12 AC1.12.1 (existing specs pass with deliberate updates) | 11, 12, 16 |
| US1.12 AC1.12.2 (visible focus, keyboard reach) | 14, 15 |
| US2.1 AC2.1.1 (16 page kinds at 360 and 1600 px) | 3, 9, 14, 15 |
| US2.1 AC2.1.3 (coverage floor) | Build and Test, on the full suite |
| US2.2 AC2.2.1 (side-by-side differences to agree or reject) | 9, 10 |
| US2.3 AC2.3.1, AC2.3.2 (Lighthouse scores, below-90 list) | 3–8, 17 |
| US2.3 AC2.3.3 (CSS no larger than baseline, no new font or third-party CSS) | 14 (checked against `css-baseline.json`) |
| ADR-001 (a conformance test per page kind) | 14 |

## Files this unit changes

- **New:**
  - `scripts/lighthouse-batch.ts`, `scripts/lighthouse-batch/{index,pages,result}.ts`, `scripts/side-by-side-checklist.ts`, `scripts/side-by-side-checklist/index.ts`
  - `tests/conformance/{lighthouse-result,page-list,lighthouse-batch,side-by-side}.test.ts` and a small fixture `dist` under `tests/fixtures/conformance/`
  - `tests/design-foundation/side-by-side.json`, `tests/design-foundation/lighthouse-baseline.json`
  - `.github/workflows/lighthouse-batch.yml`
- **Changed:**
  - `cypress/e2e/design-foundation.cy.js` (extended), `cypress/e2e/politician-dashboard.cy.js` (one test, on purpose)
  - `tests/chrome-decomposition.test.ts`, `tests/render-lib.test.ts` (hero banner tests, on purpose)
  - `scripts/render-lib/chrome/header.ts` (one default)
  - `i18n/text-rules.json` (`checkedKeys`), and English texts the copy rules flag, with their 13 translations
  - `package.json`, `package-lock.json`, `.github/workflows/test-homepage.yml`, `.github/workflows/release.yml`
  - Earlier units' pages or styles only for one-line fixes found in Step 15
- **No new Markdown files.** No change to `lighthouse-ci.yml`, the server, or any `.github/agents/*`, `.github/copilot-mcp*.json` or `copilot-setup-steps.yml` file.

## Risks

- **Workflow changes.** `release.yml` and `test-homepage.yml` change; their Cypress jobs get longer. The new workflow runs only when dispatched.
- **Sample, not every page, in this unit.** The full batch over about 1,090 pages is for the maintainer to dispatch before release; this unit records a 16-page sample baseline and branch run.
- **Pages below 90.** The batch lists them; it does not fix them. A page below 90 is a finding for Build and Test and the maintainer, not a reason to weaken the threshold.
- **Copy-rule failures.** Turning on six more key groups may flag existing texts; English fixes are kept small and listed.
- **Change classification.** Workflow edits are a Normal change under the ISMS rules; none touches the files that need the CEO's approval.

## Assumptions & Open Questions

- [assumption] A baseline measured now from a build of `main` stands in for the "before work starts" baseline NFR1 asked for, because the overhaul is not merged.
- [assumption] The side-by-side checklist as a generated HTML page outside the site satisfies US2.2 without a new Markdown file.
- [assumption] Hero banner markup in already-built pages is hidden by the foundation styles and goes away at each page's next regeneration; this unit regenerates nothing.
