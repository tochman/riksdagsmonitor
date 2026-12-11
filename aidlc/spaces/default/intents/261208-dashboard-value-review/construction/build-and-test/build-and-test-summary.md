# Build and Test summary: US-0106 dashboard value review

## Overall status

**Build-ready, test-ready.** The site builds in 396 s. Every unit test and every Cypress spec passes after four in-stage fixes, all of them to tests or build configuration, with no change to the dashboards themselves. Coverage is above the floor. Every requirement and acceptance criterion is covered. Deployment is out of this plan's scope: the maintainer deploys by hand (`deploy-s3.yml`), after the PR is reviewed and merged.

**Prerequisites:** Node per `.nvmrc`, `npm ci`, the committed `cia-data/`. No secrets are needed.

## Test types

| Type | Where | Generated or run here |
|---|---|---|
| Unit and integration | Vitest 5, Node with Happy DOM | Written per unit (TDD); full suite with coverage run here |
| End to end, accessibility, phone width, right to left | Cypress 16.5, Electron 150 (Chromium) | Written per unit; full suite run here |
| Type checks, lint, HTML | `tsc`, ESLint, HTMLHint | Run here |
| Integration boundaries | see `integration-test-instructions.md` | Instructions generated (Standard strategy) |

No performance or security instruction files: the strategy is Standard, and the plan has no NFR stages.

## Coverage expectations

- **Project:** lines 80, statements 80, functions 70, branches 70 (`vitest.config.js`). Actual: 92.56 / 90.93 / 94.30 / 80.82.
- **Each unit:** its new and changed files are measured by its own tests (checked at each unit's check). No unit has a separate threshold.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-COV | Testing Contract; `team.md`; `vitest.config.js` | Coverage ≥ 80/80/70/70, never lowered | 92.56 / 90.93 / 94.30 / 80.82 | `npm run test:coverage` | build-and-test | Met |
| TC-SUITE | Testing Contract scope floor | Existing suite green | Green after fixes and targeted re-runs | `test-results.md` | build-and-test | Met |
| TC-CI | Testing Contract / `org.md` | Tests in CI before merge | The plan runs no CI Pipeline | `aidlc-state.md` | — | N/A |
| NFR1 | requirements.md | 0 axe violations, light and dark | 0 | Cypress (Chromium) | build-and-test | Met |
| NFR2 | requirements.md | 14 languages, RTL, text check passes | Passes | build, Cypress | build-and-test | Met |
| NFR3 | requirements.md | 360 px, no sideways scroll | Passes | Cypress (Chromium) | build-and-test | Met |
| NFR4 | requirements.md | No file > 1 MB; Lighthouse unchanged | 555 KB max; unchanged | `test-results.md` | build-and-test | Met |
| NFR5 | requirements.md | TDD, changed files measured, one full run | Met | `test-results.md` | build-and-test | Met |
| NFR6 | requirements.md | Build < 90 min, profile count reported | 396 s, 373 pages | build | build-and-test | Met |
| NFR7 | requirements.md | Subscriber-only parts; server-checked voting record | Gate verified in Chromium; record read only via the server API | Cypress, Vitest | build-and-test | Met |
| XU-TRACE | Step 10 | All IDs covered | PASS | `cross-unit-traceability.md` | build-and-test | Met |

## Fixes made in this stage

1. **Coverage gap (NFR5, at the maintainer's request):** `vitest.config.js` now excludes only the two untouched dashboard loaders, so `gate.ts` and `access-policy.ts` are measured.
2. **Politician keywords:** `scripts/static-pages-seo-head.ts` held the old "MP productivity" keywords, which the build wrote back over U12's fix. They now describe what each member does.
3. **`dashboards-no-scroll.cy.js`:** expected `window.d3`, which framework pages don't load.
4. **`dashboards.cy.js`:** looked for the Parties canvases removed in U8 and for `.sr-only` text; it now checks the framework bars, their pressed state and the values table.
5. **Record repair:** U3's traceability pointed AC2.1.3 at the deleted `risk-dashboard.ts`; it now points at `tests/public-pages/risk-page.test.ts`.
6. **Progress record:** `runtime-graph.json` showed Code Generation as not completed, although the audit log records it as approved and completed; it was rebuilt with `aidlc engine runtime compile`. U6's and U3's traceability checks were re-run on their current files and pass.

## Readiness

- **Build-ready:** yes.
- **Test-ready:** yes; all suites green.
- **Deployment-ready:** ready for the maintainer's review and merge. Production deploys stay with the maintainer.

## Known limitations

- **Translations:** 12 of the 14 languages are drafted and need a native review. English and Swedish are final.
- **Data:** the Risk page's explainer describes "discipline" from the data, because the export does not define it.
- **Old CSS and locale keys:** CSS rules for removed Risk containers, and the old `dashboards.risk.*` keys, are left for a later clean-up.
- **ESLint scratch file:** `.cache/u1-foundation/legacy-usage.ts`, git-ignored, can be deleted.
- **Process:** U17's build ran 5 shared test files it had not edited during the unit, against the targeted-tests rule (all passed).
