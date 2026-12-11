# Code summary: U1 dashboard framework (u1-dashboard-framework)

All 20 plan steps are done and ticked. Every step was written test first (TDD), as the Testing Contract requires.

## Files

**Created**
- **Data builder:**
  - `scripts/build-dashboard-summaries/`: `module-api.ts`, `sources.ts`, `dates.ts`, `discover.ts`.
  - `scripts/build-dashboard-summaries/modules/`: `attendance.ts`, `attendance-members.ts`, `close-votes.ts`, `committee-workload.ts`, `government-alignment.ts`.
- **Summary builders:** `src/browser/dashboard-views/summaries/`: `common.ts` plus one file per summary (5).
- **Framework:** `src/browser/dashboard-framework/`: `data-dates.ts`, `parts.ts`, `copy.ts`, `drill.ts`, `dom.ts`.
- **Tests:**
  - `tests/dashboard-summaries/data-builder.test.ts`.
  - `tests/dashboard-framework/`: `contract-parts`, `data-dates`, `render-parts`, `drill-panel`, `copy` and `texts` tests, plus `parts-fixture.ts`.
  - `tests/design-foundation/dashboard-tokens.test.ts`.
  - `tests/public-pages/dashboard-gate-offer.test.ts`.
- **Test-only page:** `cypress/fixtures/dashboard-parts.html`.
- **Generated:** `cia-data/summaries/data-dates.json`.

**Modified**
- **Data builder:** `build.ts`, `index.ts` and `cli.ts`.
- **Summaries:** `src/browser/dashboard-views/summaries.ts`, now a re-export shim.
- **Framework:** `types.ts`, `model.ts`, `load.ts`, `chart.ts`, `render.ts` and `index.ts`.
- **Styles:** `styles/foundation/tokens.css` and `styles/foundation/dashboard.css`.
- **Interface texts:** all 14 locale files, and `i18n/text-rules.json` (the new keys are added to `sentenceCaseKeys`).
- **Pages:** the 10 subscriber dashboard pages (the "what you get" list only).
- **End-to-end:** `cypress/e2e/dashboard-framework.cy.js`.

**Deleted:** none.

## Key decisions

- **Optional parts.** The view contract gains three optional parts: `summary`, `comparison` and `drill`. A view that sets none renders as before, and the four free views and the older modules are unchanged.
- **Data date for every view.** Every framework view now shows "Data as of <date>" under its chart, the free views included (FR1.4). The date is read from `data-dates.json`. When the date is missing, the line is left out, never filled with today's date.
- **Builder modules.** The builder finds its modules by file pattern, so later units add a module without editing `build.ts`. Every prepared file is checked against 1 MB before anything is written, and the write stays all-or-nothing. The existing summary CSVs come out byte-identical.
- **Bar buttons.** Each bar button is named by its visible text (label, value, comparison) and described by the pick hint. The plan had an `aria-label`, but axe found that it broke WCAG 2.5.3 (label in name), so it was dropped and the two unused keys were removed.
- **Bar lengths.** Lengths are set through the `--rm-bar-size` custom property with the CSSOM, so there are no inline styles.
- **"In short" class.** The box uses `rm-dashboard-in-short`, because `rm-dashboard-summary` was already taken.
- **Party tokens.** The 8 party colours use white or `#15191f` ink, each at 4.5:1 or better. The comparison bar is 3.31:1 in light and 3.73:1 in dark.

## Tests

- **Red runs:** each Red step's failing run was recorded, at steps 3, 6, 9, 10, 11, 14 and 17.
- **Unit command:** the final run of the unit command (from `unit-test-instructions.md`) passed **29 files, 304 tests**. The related style, token and gate tests passed 318.
- **Cypress:** the new parts block passed 6 of 6, run locally against a Vite dev server.
- **Type checks:** `tsc --noEmit` is clean for the browser and scripts projects.
- **Other checks:** ESLint found 0 problems in the touched files, and `npm run check:interface-text` passed. HTMLHint is clean on all 14 dashboard pages.
- **Coverage:** not measured in this unit, because the thresholds are global and only the full suite checks them. Build and Test checks them on the full suite. No threshold was changed.

## Tests written but not executed

- **Cypress parts block in CI.** The fixture page imports TypeScript source, so the block runs only against a Vite dev server. It is skipped against `vite preview` (port 4173), which is what CI uses, so CI does not run it as wired today. It passed locally against the dev server.
- **Local subscriber preview.** It was not run, because it needs a full `npm run build`, which takes 15+ minutes. No dashboard uses the new parts yet; they come with the later dashboard units.

## Deviations from the plan

- **Bar-button label:** see Key decisions.
- **"What you get" texts.** The texts are generic and the same on all 10 pages: "In short", "Key figures", "The comparison" and "What is behind a number". The locked-view board says the list is written per dashboard, so each dashboard unit rewrites its own wording in its review.
- **Extra files.** Three files the plan did not name were added:
  - `dom.ts`, the shared DOM helpers, which keep `render.ts` at 376 lines.
  - `summaries/common.ts`.
  - The test-only fixture page.
- **Column check (AC1.4.4).** The plan steps did not cover AC1.4.4, so I added `requireColumns(file, rows, columns)` in `scripts/build-dashboard-summaries/sources.ts`, written test first with 3 tests in `data-builder.test.ts`. It fails naming the file and the missing column. Dashboard units call it in their modules and view tests. After this addition, the builder tests pass 46 of 46, and type check and lint are clean.
- **"More charts" (AC1.4.2).** Each kept chart is mounted as its own view (`mount.ts`), with its title coming from that view. The "More dashboards" list stays static on each page. The question titles themselves are written in each dashboard's unit.
- **Citation URL.** The copy and citation URL ends in `.html` (`riksdagsmonitor.com/dashboards/<slug>.html`), so the link resolves.
- **FEATURES.md.** `docs/FEATURES.md` is unchanged. It has one row per epic, and epic 01 and US-0106 are already marked 🚧 In progress.
- **Translations.** The 12 non-English, non-Swedish languages are drafts, with no approval records. The release check lists them among its missing approvals, as expected.

## After the review

The architecture review found the build READY, with two major points. Both are settled here:

- **Shared files left as they are.** `dashboard-views/index.ts` and `existing/common.ts` were not split, because neither needs to be:
  - `index.ts` only re-exports the `DashboardView` type. It holds no registry: each dashboard has its own entry in `dashboard-views/pages/<slug>.ts`, so a later unit adds its own page file and leaves `index.ts` alone.
  - `existing/common.ts` holds read-only helpers that later units import without editing.
  - The `summaries.ts` shim lists today's summaries for the existing imports. A later unit's module imports its summary builder directly from `summaries/<name>.ts`, so it does not edit the shim either.
- **Trace records corrected.** AC1.4.2 now points at `tests/dashboard-framework/mount.test.ts`, which mounts a view per page section. AC1.6.1 and AC1.6.2 are maintainer process steps with no U1 code, so they are marked N/A with that reason.

The review's minor points:
- **Cypress parts block skipped in CI.** It runs only against a dev server; the drill-panel unit tests do run in CI.
- **Member list date (2026-12-06).** It stays with U4.
- **"What you get" texts.** Each dashboard unit rewrites its own.

## Open points

- **Member list date.** The newest-record date of `attendance-members.csv` is 2026-12-06, the newest past assignment date in the member export. The board gives this data as yearly (2025). U4 (Attendance) settles which date the member lookup shows.
