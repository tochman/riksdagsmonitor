# Build and Test Summary: US-0405 design overhaul

All nine units (U1–U9) assembled on `wip/persona-ui-redesign`, tested on 2026-12-08. Standard test strategy, scope `ui-redesign`, TDD. This is run 3, at `9554f88038`, after loop-back 1 fixed the header layout shift in U2 and loop-back 2 fixed the web-font re-wrap in U1.

## Overall status

- **Build:** succeeds (`npm run build`, 1,089 pages in `dist/`).
- **Tests:** every command passes. 6,369 Vitest tests (0 failed) and 1,192 Cypress tests in a real browser (0 failed). Coverage is above the floor.
- **Stage result: PASSED with one accepted exception.** Lighthouse mobile performance is 93–100 on 15 of 16 sampled pages. `/political-intelligence.html` scores 82 (80 on `main`); the person accepted it as an existing problem for its own story (`test-results.md`, Run 2 decision).

## Test types

| Type | Instructions | Run here |
|---|---|---|
| Unit and integration (Vitest, Node and Happy DOM) | each unit's `unit-test-instructions.md`; `integration-test-instructions.md` | yes: full suite with coverage, and every per-unit command |
| End-to-end and rendered design checks (Cypress, Chromium) | `integration-test-instructions.md` | yes: all 36 specs |
| Accessibility (axe in Cypress; Lighthouse accessibility) | `integration-test-instructions.md`; U9 | yes |
| Performance (Lighthouse mobile) | U9 `unit-test-instructions.md` | yes: the 16-page sample; the full batch is a manual workflow |
| Static checks (ESLint, `tsc`, copy rules) | `build-instructions.md` | yes |

Standard strategy writes no separate performance or security instruction files; the Lighthouse batch is U9's deliverable.

## Coverage expectations

- **Project:** lines 80, statements 80, functions 70, branches 70 (`vitest.config.js`), on the full suite. No unit has its own coverage target.
- **Per unit:** each unit's tests run green on its own command. No per-unit floor is set.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-COV-PROJECT | `team.md` Testing Posture; `vitest.config.js`; AC2.1.3 | lines ≥80, statements ≥80, functions ≥70, branches ≥70 on the full suite | run 3: 90.85 / 89.3 / 92 / 80.1 | `npm run test:coverage`, `test-results.md` § Full suite | build-and-test | Met |
| T-SUITE-GREEN | Testing Contract scope floor ("keep the existing test suite green") | every existing test passes | run 3: 6,368 passed, 0 failed, 1 skipped | `test-results.md` § Run 3 | build-and-test | Met |
| T-UNIT-CMDS | each unit's `unit-test-instructions.md` | every unit command passes | 11 commands, all exit 0 | `test-results.md` § Per-unit commands | build-and-test | Met |
| T-E2E | US1.12 AC1.12.1; Testing Contract | existing and new Cypress specs pass, with only deliberate markup updates | run 3: 1,192 / 1,192 in Chromium | `test-results.md` § End-to-end | build-and-test | Met |
| T-CONFORMANCE | US2.1 AC2.1.1; NFR4; FR1.1–FR1.5, FR2.2, FR4.2 | 16 page kinds at 360 and 1600 px: fonts, edges, card grid, no old decorations, theme rule | `design-foundation.cy.js` 211 / 211 in Chromium (3 recorded gaps allowed while open in `side-by-side.json`) | Cypress run | build-and-test | Met |
| T-A11Y | NFR2 (WCAG 2.1 AA), US1.12 AC1.12.2 | no axe issues; visible focus; keyboard reach; Lighthouse accessibility ≥90 | axe clean in all Direction A specs; Lighthouse accessibility 99–100 on 16 pages | Cypress run; Lighthouse sample | build-and-test | Met |
| T-LH-PERF | NFR1; US2.3 AC2.3.2 | mobile performance ≥90 on every HTML page, any page below listed | run 3: 15 of 16 at 93–100, none below its `main` baseline; political intelligence 82 (6 MB HTML; 80 on `main`) | `npm run lighthouse:batch -- --sample`; `test-results.md` § Run 3 | build-and-test | Met, except `/political-intelligence.html` |
| T-LH-PERF-PI | NFR1; AC2.3.2; Run 2 decision | `/political-intelligence.html` mobile performance ≥90 | 82 (80 on `main`) | `test-results.md` § Run 2 diagnosis | separate story (accepted by the person, 2026-12-08) | Not Met (accepted exception) |
| T-LH-RECORD | NFR1; US2.3 AC2.3.1 | each page's mobile performance and accessibility recorded, with a baseline | sample of 16 recorded, baseline from `main` (9 comparable kinds); full batch over about 1,090 pages not run | `builds/lighthouse/results.json`; `tests/design-foundation/lighthouse-baseline.json` | build-and-test | Unverified |
| T-CSS-BYTES | NFR6; US2.3 AC2.3.3 | CSS per page at or below `css-baseline.json`; no new font or third-party CSS | within baseline on every page kind checked | `design-foundation.cy.js`; `tests/design-foundation/*` | build-and-test | Met |
| T-COPY | NFR3; FR2.2 | interface texts pass the copy rules, including the groups added in U9 | `check-interface-text.ts` passes in the prebuild | build log | build-and-test | Met |
| T-I18N-APPROVAL | AC2.4.2 | approval records for the AI-drafted texts in 13 languages | none yet | — | release (maintainer) | Unverified |
| T-TYPES | `team.md` Type checks | `tsc --noEmit` clean for browser and scripts | both clean | `test-results.md` § Static checks | build-and-test | Met |
| T-LINT | `team.md` Code Style (ESLint blocking in CI) | no ESLint errors in tracked files | 0 errors in tracked files (1 in a git-ignored scratch file; 1 warning) | `test-results.md` § Static checks | build-and-test | Met |
| T-CI-BEFORE-MERGE | org Testing Posture "CI execution before merge" | — | — | the plan runs no CI Pipeline (`ci-pipeline` is SKIP) | — | N/A |

## Readiness

- **Build-ready:** yes.
- **Test-ready:** yes. Every command passes.
- **Deployment-ready:** **no**, for two reasons:
  - the full Lighthouse batch over every page has not been run (T-LH-RECORD); on the sample only the accepted political intelligence page is below 90
  - the maintainer's translation approvals are not yet recorded (T-I18N-APPROVAL)

## Known limitations and outstanding items

1. **Lighthouse performance.** The header shift (loop-back 1) and the web-font re-wrap (loop-back 2) are fixed. Political intelligence (82; 6 MB page, 80 on `main`) is an accepted exception for its own story. Android visitors still see a small font shift (no matching local fallback).
2. **Full Lighthouse batch** (`lighthouse-batch.yml`, about 4.5 hours) is still to be started by hand before release.
3. **Type errors outside this work.** `tsconfig.lib.json` and `tsconfig.npm-scripts.json` have 3 errors in `supabase/functions/_shared/` files from an earlier piece of work on this branch (`b908811df4`). They would stop `npm run build:lib` and the npm-publish job in `release.yml`.
4. **25 open side-by-side differences** in `tests/design-foundation/side-by-side.json` to agree or reject, including 3 the conformance spec lets through while they stay open.
5. **Members' area status line** sits about 34 px in from the page edge at 360 px while "Checking your subscription…" shows (transient; seen in run 2).
6. **AI-drafted translations** in 13 languages for every new text: maintainer review and approval records (AC2.4.2).
7. **Regenerated pages.** The build rewrote 700+ committed generated pages (timestamps, and the hidden hero banner removed from news pages). They are not committed yet.
