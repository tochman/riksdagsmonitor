# Code Generation Plan: U1 dashboard framework (u1-dashboard-framework)

## Summary

- Builds: the shared dashboard parts (summary, key figures with Copy, data date, citation, comparison bar, drill-down panel with its states, chart states), the dates file and 1 MB check in the data builder, the per-dashboard file split, the locked-view list, and the new design tokens
- Touches: `src/browser/dashboard-framework/`, `src/browser/dashboard-views/summaries*`, `scripts/build-dashboard-summaries/`, `styles/foundation/` (tokens, dashboard), the 10 subscriber dashboard pages (locked-view list only), and the 14 locale files
- Tests: about 50 new Vitest tests in 9 files, plus one extended Cypress spec (keyboard, axe light and dark, right to left)

## Scope

**Stories:** US1.1, US1.2, US1.3, US1.4 and US1.6, from `inception/units-generation/unit-of-work.md` and `unit-of-work-story-map.md`.

**Components:** DashboardFramework, DashboardDataBuilder (dates file, size check, module split) and DashboardAccessGate (the locked-view list in the page HTML only; `gate.ts` is unchanged).

**Boundaries:** no dashboard's content changes. The four free views and the ten older modules keep rendering as today: every new contract part is optional. The coverage exclusion is unchanged, because `src/browser/dashboards/**` is not touched here, and the framework, views and builder are already measured.

**Inputs:**
- There is no Functional or NFR design stage in this plan. The build reference is the refined boards (https://claude.ai/artifact/CLUSVDPMGCQgAQPnD2YGLq), `inception/refined-mockups/interaction-spec.md`, `design-system-mapping.md` and `accessibility-checklist.md`, plus `inception/domain-design/components.md` and requirements FR1.1–FR1.7, FR2.4, NFR1–NFR5.
- Code style follows `team.md`: strict TypeScript with no `any`, 2-space indentation, single quotes, `.js` import extensions, `@module` headers, and DOM methods with no `innerHTML` of data.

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

Layers that apply here are the build-time data step (data model and data access), the contract and model (business logic), and the page section (frontend behaviour). There is no API or endpoint layer in this unit: it adds no server code.

## Steps

### Structure and runner

- [x] **Step 1: Structure.** Create the new module files, empty and exporting nothing yet:
  - In `src/browser/dashboard-framework/`: `data-dates.ts`, `copy.ts`, `drill.ts` and `parts.ts`, the last for the summary, citation and data-date line.
  - `scripts/build-dashboard-summaries/modules/`, one module file per existing summary.
  - `src/browser/dashboard-views/summaries/`, one file per existing summary, with `summaries.ts` re-exporting them (the project's shim-to-folder pattern).
  - Story: US1.1–US1.4 (structure).
- [x] **Step 2: Runner.** Run `npx vitest run tests/dashboard-framework/render.test.ts tests/dashboard-summaries/build-script.test.ts` on the unchanged tree and record that it passes, as the baseline. Record the unit command from `unit-test-instructions.md`. Story: all.

### Data model and data access: the data builder (DashboardDataBuilder)

- [x] **Step 3: Red.** Write `tests/dashboard-summaries/data-builder.test.ts` (8 tests) and record the failing output. It covers:
  - Each module in `modules/` is found by file pattern and run. Adding a fixture module adds its output without editing `build.ts`.
  - `data-dates.json` is written with an entry per prepared file: `asOf` (the newest record date in that file's rows), `source` (the export) and `rule` (`newest-record` or `newest-full-year` for yearly exports).
  - A yearly export whose newest year is incomplete uses the last complete year.
  - A prepared file over 1 MB fails the build, naming the file and its size, and writes nothing.
  - A missing source still fails with the file named and leaves the previous files, both the summaries and `data-dates.json` (all-or-nothing).
  - The written summaries are byte-identical to today's for the same fixtures, so nothing changes for the free views.
  - Story: US1.1 (data date, FR1.4); NFR4.
- [x] **Step 4: Green.** Split `scripts/build-dashboard-summaries/build.ts` into the module runner plus five modules (government alignment, close votes, attendance, attendance members, committee workload). Split `dashboard-views/summaries.ts` into `summaries/<name>.ts` with the shim re-exporting them. Add the dates file and the 1 MB check to the all-or-nothing write. Story: US1.1; NFR4.
- [x] **Step 5: Refactor.** Remove duplication between modules (shared source reader and date helpers), keep `build-script.test.ts` and `summaries.test.ts` green unchanged, and keep each new file under about 200 lines. Story: US1.1.

### Business logic: the contract and model (DashboardFramework)

- [x] **Step 6: Red.** Write `tests/dashboard-framework/contract-parts.test.ts` (7 tests) and `tests/dashboard-framework/data-dates.test.ts` (5 tests), and record the failing output. They cover:
  - The optional `ViewResult` parts (`summary`, `comparison` series, `drill`) are typed and optional, and a view that sets none still type-checks and builds, which keeps the existing views as they are.
  - A figure with a zero or empty denominator resolves to "n/a" with its reason key, never 0 (FR2.4).
  - The figure copy text is "<value> <label>, data as of <date>. Source: CIA open data, <page URL>".
  - The citation text is built from the dashboard name, date and slug.
  - `readDataDate(path)` returns the date for a prepared file from `data-dates.json`. It returns none for an unknown file, or when the dates file fails, and the line is then left out, never filled with today's date.
  - Dates format in the page language.
  - Story: US1.1 (FR1.1, FR1.3, FR1.4, FR2.4).
- [x] **Step 7: Green.** Extend `types.ts` with the optional parts (`summary`, `comparison`, `drill` with `{ title, load(): Promise<DrillItems> }`, where items carry `name`, `detail` and an optional `href`). Then add `data-dates.ts` (loaded once per page through `load.ts`), and extend `model.ts` with the "n/a" rule and the copy and citation text. Story: US1.1, US1.2.
- [x] **Step 8: Refactor.** Keep `model.ts` pure and move text building into `parts.ts` helpers, with all tests green. Story: US1.1.

### Frontend behaviour: the section, the panel, Copy and states

- [x] **Step 9: Red.** Write `tests/dashboard-framework/render-parts.test.ts` (8 tests) and record the failing output. It covers:
  - The "In short" box renders after the description and before the key figures, only when `summary` is set, with no empty box otherwise.
  - Key figures render with a Copy button each, followed by the "Data as of <date>. Source: CIA open data" line and "How to cite this" with Copy citation.
  - Exact values print beside every bar.
  - A comparison series renders as a thin bar under each main bar, with its value in words.
  - The heading and data date stay in place in the loading, failed and no-data states.
  - A free view renders no summary, figures, comparison or drill-down.
  - Story: US1.1, US1.3, US1.4 (FR1.2, FR1.3, FR1.6, FR1.7).
- [x] **Step 10: Red.** Write `tests/dashboard-framework/drill-panel.test.ts` (8 tests) and record the failing output. It covers:
  - On a view with `drill`, each bar row is a `button` with `aria-pressed` and `aria-controls`.
  - Picking a bar opens the panel under the chart, sets `aria-pressed="true"` and moves focus to the panel heading.
  - Picking the same bar closes the panel; picking another replaces it.
  - Close and Escape return focus to the bar.
  - Loading shows `aria-busy` with a status line; failed shows `role="alert"` with Try again, which reloads only the panel, while the chart stays.
  - Empty shows "Nothing behind this value." with the reason.
  - An item is a link only when it has `href`.
  - Story: US1.2 (FR1.5, FR6.5; accessibility checks A5, A9, A10, A18).
- [x] **Step 11: Red.** Write `tests/dashboard-framework/copy.test.ts` (5 tests) and record the failing output. It covers:
  - Copy writes the figure text to the clipboard and a polite status line says what was copied.
  - The button reads "Copied" for 2 seconds.
  - Without a clipboard, the text is selected in a read-only field.
  - Copy citation behaves the same.
  - The labels are the full accessible names.
  - Story: US1.1 (refined mockups Q6; A20).
- [x] **Step 12: Green.** Implement:
  - `parts.ts`: summary, data date line and citation.
  - `copy.ts`.
  - `drill.ts`: the panel, its states, the focus rules and the toggle.
  - Wire them into `render.ts`.
  - Add the bar-row buttons and the comparison bar in `chart.ts` and `render.ts`. The values table is kept.
  - All rendering through DOM methods. Story: US1.1–US1.4.
- [x] **Step 13: Refactor.** Keep `render.ts` within its current size by moving the new parts to their own files, with all framework tests green, including the existing 12 test files. Story: US1.1–US1.4.

### Styles, texts and the locked view

- [x] **Step 14: Red.** Write the failing tests and record their output:
  - `tests/design-foundation/dashboard-tokens.test.ts` (5 tests): the new tokens `--rm-color-placeholder`, `--rm-color-compare`, and `--rm-party-<letter>` with `-ink` for the 8 parties, in light and dark. Party ink on party colour is at least 4.5:1, and the comparison bar on the ground at least 3:1.
  - `tests/public-pages/dashboard-gate-offer.test.ts` (4 tests): each of the 10 subscriber pages lists, inside `[data-rm-gate-offer]`, the four parts (summary, key figures, comparison, drill-down) with `data-i18n` keys `dashboardGate.youGet.*`, while the free pages have none.
  - `tests/dashboard-framework/texts.test.ts` (3 tests): every new `dashboardFramework.*` and `dashboardGate.youGet.*` key exists in all 14 locale files and is non-empty.
  - Story: US1.4 (FR1.7; NFR1, NFR2; refined mockups Q5).
- [x] **Step 15: Green.** Implement:
  - The tokens in `styles/foundation/tokens.css`, light and dark.
  - Panel, Copy, summary, citation, comparison and placeholder styles in `styles/foundation/dashboard.css`, with logical properties so right to left mirrors, and the pulse only inside `prefers-reduced-motion: no-preference`.
  - The four-item list in each subscriber page's offer.
  - The new keys in all 14 locale files, translating existing texts and marking new translations for review as the i18n rule says.
  - Story: US1.4.
- [x] **Step 16: Refactor.** Run `npm run check:interface-text` and HTMLHint on the 10 changed pages, then tidy. Story: US1.4.

### End to end

- [x] **Step 17: Red.** Extend `cypress/e2e/dashboard-framework.cy.js` with a test fixture page that mounts a view with every new part. It checks:
  - The keyboard order from accessibility check A7.
  - Opening and closing the panel by keyboard.
  - Axe with zero violations in light and dark.
  - At 360 px, figures stack and the panel is full width.
  - With `?lang=ar`, the section mirrors.
  - Story: US1.2, US1.4 (NFR1, NFR3).
- [x] **Step 18: Green.** Make the spec pass. The fixture page is test-only (`cypress/fixtures/` or a test route) and never reaches the built site. Story: US1.2, US1.4.

### Build configuration and records

- [x] **Step 19: Build configuration.** Confirm `npm run prebuild`'s summaries step writes `data-dates.json`. Keep the dates file and new summaries out of git like the existing summaries, if they are ignored there; otherwise commit as they are today. No coverage threshold changes. Story: US1.1.
- [x] **Step 20: Story records (US1.6).**
  - Set US-0106 to 🚧 In progress in `docs/FEATURES.md` if its row is missing there, adding the row in the existing table without adding a new file.
  - Check that `builds/local-subscriber-preview.mjs` serves the dashboards with the new parts, for the maintainer's review.
  - Update the `@module` headers and code comments of the touched files.
  - Story: US1.6 (FR7.1, FR7.2).

## Story traceability

| Story | Plan steps |
|---|---|
| US1.1 | 1, 3–9, 11–13, 19 |
| US1.2 | 7, 10, 12, 13, 17, 18 |
| US1.3 | 9, 12, 13 |
| US1.4 | 9, 12–18 |
| US1.6 | 2, 20 |

## Files

| Action | Path |
|---|---|
| modify | `src/browser/dashboard-framework/types.ts`, `model.ts`, `render.ts`, `chart.ts`, `load.ts`, `index.ts` |
| create | `src/browser/dashboard-framework/data-dates.ts`, `copy.ts`, `drill.ts`, `parts.ts` |
| modify | `src/browser/dashboard-views/summaries.ts` (becomes a re-export shim) |
| create | `src/browser/dashboard-views/summaries/*.ts` (5) |
| modify | `scripts/build-dashboard-summaries/build.ts` |
| create | `scripts/build-dashboard-summaries/modules/*.ts` (5) |
| modify | `styles/foundation/tokens.css`, `styles/foundation/dashboard.css` |
| modify | `dashboards/{parties,coalitions,committees,ministers,election-cycle,pre-election,seasonal-patterns,anomaly-detection,risk}.html`, `politician-dashboard.html` (offer list only) |
| modify | `src/browser/i18n/locales/*.json` (14) |
| modify | `cypress/e2e/dashboard-framework.cy.js`; `docs/FEATURES.md` (status only) |
| create | tests: `tests/dashboard-summaries/data-builder.test.ts`, `tests/dashboard-framework/{contract-parts,data-dates,render-parts,drill-panel,copy,texts}.test.ts`, `tests/design-foundation/dashboard-tokens.test.ts`, `tests/public-pages/dashboard-gate-offer.test.ts` |

## Assumptions & Open Questions

- [assumption] The related-dashboard links stay as the static lists already on every page. They already match the boards, so the contract does not get a `related` part.
- [assumption] The requirement text updates agreed in Inception (FR2.2, FR6.1, FR6.2, FR6.3) are a record change, not application code, so they are not a step of this build. They are made as a separate documentation change before U2.
- [assumption] Exact translations for the 12 non-English, non-Swedish languages are machine-drafted and marked for review, per the i18n direction.
