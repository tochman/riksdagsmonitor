# Test results: US-0106 dashboard value review

Run on 2026-12-11, on branch `feat/us-0106-dashboard-review` after all 17 units were committed (last unit commit `e00352d56c`). Each per-unit unit-test command already ran and passed at its own unit check (`bolt checkpoint --action verify`, recorded per unit in `.aidlc-construction-checkpoints/<unit>/unit.json`). This stage ran the project-wide checks once.

## Build

| Check | Command | Result |
|---|---|---|
| Full build | `npm run build` | ✅ exit 0 in 396 s (the CI limit is 90 min) |
| Profile pages | `npx tsx scripts/generate-content-pages.ts` (part of the build, re-run alone to read its count) | ✅ "Wrote 373 profile pages (349 members, 24 ministers)" |
| Interface texts, 14 languages | `scripts/check-interface-text.ts` (in `prebuild`) | ✅ passed (the build exits on a missing text) |

## Unit tests and coverage (Node, Happy DOM)

**Command:** `npm run test:coverage` (v8, `all: true`, thresholds in `vitest.config.js`), the one full run of the work. Exit code 1, because of one failed test (below); the coverage thresholds were met.

| Files | Tests |
|---|---|
| 457 passed, 1 failed, 1 skipped (459) | 6,607 passed, 1 failed, 1 skipped (6,609) |

**The failure:** `tests/public-pages/politician-page.test.ts:108` "describes the new content in the title, meta description and JSON-LD".
- **Cause:** the build step `normalize-static-html-chrome` rewrites the Politician page's keywords from `scripts/static-pages-seo-head.ts`, which still held the old "politician analytics, MP productivity…" set. So the fix made in U12 held only until the next build.
- **Fix (in-stage, attempt 1):** the politician keywords and JSON-LD "about" text in `scripts/static-pages-seo-head.ts` now describe what each member does (7 tokens, English and Swedish).
- **Re-run of the failing step (targeted):** `npx vitest run tests/public-pages/politician-page.test.ts tests/static-pages-seo.test.ts`: 2 files, 21 tests passed. Running the build step again leaves the page with the new keywords.

**Coverage** (report `builds/coverage/`, `lcov.info`, `coverage-final.json`):

| Measure | Result | Floor |
|---|---|---|
| Statements | 90.93 % (15,224 / 16,741) | 80 % |
| Branches | 80.82 % (8,845 / 10,943) | 70 % |
| Functions | 94.30 % (3,729 / 3,954) | 70 % |
| Lines | 92.56 % (13,310 / 14,379) | 80 % |

- **Exclusion narrowed (NFR5, at the maintainer's request):** before the run, the exclusion `src/browser/dashboards/**` was narrowed to the two untouched loaders (`coalition-loader.ts`, `stats-loader.ts`), so `gate.ts` and `access-policy.ts`, which this work changed, are measured. `src/browser/dashboards/` overall: 95.65 % statements, 80.32 % branches. `gate.ts`: 95.2 / 78.94 / 95.65 / 98.14; `access-policy.ts`: fully covered. No threshold was changed.
- **A first full run** was stopped before it finished, to apply that setting, so the work has one full run.

## Type checks, lint and HTML

| Check | Command | Result |
|---|---|---|
| Browser types | `npx tsc --noEmit -p tsconfig.browser.json` | ✅ clean |
| Script types | `npx tsc --noEmit -p tsconfig.scripts.json` | ✅ clean |
| ESLint | `npx eslint .` | ✅ no finding in the repository's files. It reports 1 error in `.cache/u1-foundation/legacy-usage.ts`, a git-ignored scratch file that CI never sees, and 1 warning (an unused disable comment) in `scripts/build-csv-contracts-fixture.ts`, which this work did not change |
| HTMLHint | `npx htmlhint dashboards/*.html politician-dashboard.html dashboards.html` | ✅ 14 files, no errors |
| Type-check sensor | fired on two Cypress `.js` edits | `could-not-run` twice: the sensor reads TypeScript only; the full `tsc` runs above are the evidence |

## End-to-end (Cypress 16.5, Electron 150, a real Chromium engine, against `vite preview` on port 4173)

**Command:** `npx cypress run --config video=false`, all 37 specs, once.

| Specs | Tests | Passing | Failing | Pending |
|---|---|---|---|---|
| 36 passed, 1 failed | 968 | 959 | 3 | 6 |

- **Two specs outdated by earlier units were fixed before the run** (test code only):
  - `dashboards-no-scroll.cy.js` expected `window.d3`, which framework pages never load. It now passes 27 of 27.
  - `dashboards.cy.js` looked for the four Parties canvases removed in U8.
- **The 3 failures**, all in `dashboards.cy.js`, were in the checks rewritten for it: they looked for a canvas in the Parties main view, which draws its bars as buttons, and for `.sr-only` text, a check that already failed before this stage. They now check the bars, their `aria-pressed` state and the values table, as `dashboards-per-chart/parties.cy.js` does.
- **Re-run of the failing spec** (targeted): `npx cypress run --spec cypress/e2e/dashboards.cy.js`: 25 of 25 passed.
- **Dashboard and profile specs, all green:** the 13 per-chart dashboard specs (axe in light and dark, 360 px, right to left, free and subscriber views), `dashboard-framework.cy.js` (56 passed, 6 pending; the Risk failure open since U9 is gone), `dashboard-page.cy.js`, `dashboards-direction-a.cy.js`, `all-dashboards.cy.js`, `accessibility.cy.js`, `profiles.cy.js`, `member-pages-direction-a.cy.js`.

## Cross-unit traceability

`aidlc engine sensor-traceability --stage build-and-test`: PASS after one record repair (see `cross-unit-traceability.md`).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-COV | Testing Contract (all units); `team.md` Testing Posture; `vitest.config.js` | Project coverage ≥ lines 80, statements 80, functions 70, branches 70; never lowered | 92.56 / 90.93 / 94.30 / 80.82; thresholds unchanged | `npm run test:coverage`, `builds/coverage/` | build-and-test | Met |
| TC-SUITE | Testing Contract scope floor | Existing suite stays green | Vitest: 1 failure, fixed and re-run green (21/21); Cypress: 3 failures in a spec rewritten here, fixed and re-run green (25/25) | runs above | build-and-test | Met |
| TC-CI | Testing Contract / `org.md` CI before merge | Selected tests run in CI before merge | N/A: the plan runs no CI Pipeline (`ci-pipeline` SKIP in `aidlc-state.md`); the existing workflows still run on the PR | `aidlc-state.md` | — | N/A |
| NFR1 | requirements.md NFR1 | Zero axe violations on every changed page in light and dark | 0 violations; every per-chart, framework, page and profile spec passes | Cypress (Electron/Chromium) | build-and-test | Met |
| NFR2 | requirements.md NFR2 | All texts in 14 languages, RTL for ar/he, `check-interface-text` passes | Passes in the build; RTL checked in the per-chart specs | `prebuild`, Cypress | build-and-test | Met |
| NFR3 | requirements.md NFR3 | Every changed page works at 360 px with no sideways scroll | Passes in every per-chart spec | Cypress (Electron/Chromium) | build-and-test | Met |
| NFR4 | requirements.md NFR4 | No row-level export in the browser; no fetched data file > 1 MB; Lighthouse thresholds unchanged | Largest prepared file 555 KB (`coalitions-splits.csv`); builders fail a file over 1 MB; `.github/workflows/lighthouse-*.yml` unchanged since `main` | `ls -la cia-data/summaries`, `git diff --stat main`, builder tests | build-and-test | Met |
| NFR5 | requirements.md NFR5 | TDD; changed dashboard files in coverage at the floor; full suite once before merge | Floor met; `gate.ts` and `access-policy.ts` now measured; one full run of each suite | runs above; unit diaries record each Red run | build-and-test | Met |
| NFR6 | requirements.md NFR6 | Build inside 90 min; profile step reports a count and fails naming the person id | 396 s; "Wrote 373 profile pages"; failure naming the id tested in `tests/generate-content-pages/profiles.test.ts` | build, script run, Vitest | build-and-test | Met |
| NFR7 | requirements.md NFR7 | Subscriber parts only for subscribers; voting record checked on the server | Free visitors see only the locked view on every subscriber page (Cypress); profiles read the voting record only through `/api/members-file` with credentials and handle `401 not_signed_in` (`tests/profiles/profile-view.test.ts`); the server endpoint is outside this repository and unchanged | Cypress (Electron/Chromium), Vitest (Happy DOM) | build-and-test | Met |
| XU-TRACE | build-and-test Step 10 | Every requirement and criterion covered | PASS, nothing uncovered | `cross-unit-traceability.md` | build-and-test | Met |
