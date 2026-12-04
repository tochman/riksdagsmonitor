# Test Results: Documentation Changes

Run on 2026-12-04, local workspace, Node v22.23.5, npm 10.9.9. Working tree as left by Code Generation (19 documents modified, 7 files deleted); nothing committed.

## Build status

| Command | Exit | Result |
|---|---|---|
| `npm ci --no-audit --no-fund` | 0 | 786 packages added; `EBADENGINE` warning (Node 22 < 26); no tracked file changed |
| `tsc --project tsconfig.browser.json --noEmit` | 0 | No type errors |
| `tsc --project tsconfig.scripts.json --noEmit` | 0 | No type errors |
| `npx eslint . --ignore-pattern '.claude/**'` | 0 | 0 errors, 1 warning (unused `eslint-disable` in `scripts/build-csv-contracts-fixture.ts:45`, unchanged since 2026-05-13) |
| `npm run lint` (as written) | 1 | 127 errors, all in the untracked `.claude/hooks` (8) and `.claude/tools` (35 files) AI-DLC tooling; not part of this change or CI |
| `npm run build` | not run | `prebuild` rewrites tracked generated files; no input changed (see build-instructions.md) |

## Unit tests: this step's document checks

Commands from `construction/code-generation/unit-test-instructions.md`, each run once.

| Check | Result | Output |
|---|---|---|
| 1. No cited code path missing | Pass | No output |
| 2. No link to a removed ISMS file | Pass | No output, exit 1 |
| 3a. Deleted and archived files gone | Pass | "No such file or directory" for all 7 paths |
| 3b. Nothing links to them | Pass with known exception | As written: 83 lines (79 under `analysis/daily/**`, 3 under `docs/api/**`, 1 in `ARCHITECTURE.md`). The 82 are same-name links in generated trees (C3) that point at daily artifacts, not the archived root file. With those trees left out, 1 line: `ARCHITECTURE.md:115`, the summary report's plain-text list of deleted files, not a link. Recorded as Code Generation deviation 3. |
| 4. Corrected facts gone | Pass | Both greps print nothing; no `Skills-91`, `91 total` or `91 Specialised` left in `AGENTS.md`, `SKILLS.md`, `README.md` |
| 5. Protected documents exist | Pass | All 4 listed, exit 0 |
| 6a. No new Markdown file | Pass | 19 `M`, 6 `D`, 0 `??` (the 7th deletion is the `.txt` file) |
| 6b. Nothing outside documentation changed | Pass | No output (also after `npm ci`) |
| 6c. Generated block untouched | Pass | `Article-Generation.md` hunks at 82, 612, 620, 759, 782, 991, 1049, 1416, 1462, 1468, 1661; none in 178 to 197 |
| 7. README statement and summary report | Pass | Both counts `1` |

## Full existing suite with coverage (project-wide floor)

Command: `npm run test:coverage` (`vitest run --coverage`, the project's own `vitest.config.js`). Exit code **0**.

| Measure | Value |
|---|---|
| Test files | 249 (0 failed) |
| Tests | 7,605 total: 7,571 passed, 0 failed, 34 skipped, 0 todo |
| Report | `builds/test-results/vitest-results.json` (`success: true`), coverage in `builds/coverage/` |

| Coverage | Actual | Floor | Verdict |
|---|---|---|---|
| Statements | 86.83% (5692/6555) | 80% | Met |
| Branches | 77.27% (3424/4431) | 70% | Met |
| Functions | 91.30% (956/1047) | 70% | Met |
| Lines | 87.89% (5256/5980) | 80% | Met |

No threshold or exclusion was changed. `tests/render-lib.test.ts` (footer links to `THREAT_MODEL.md`, `TRANSLATION_GUIDE.md`, `CONTRIBUTING.md`) passed within this run.

## Integration, performance, security tests

None generated: the test strategy is Minimal, and no NFR performance or security target applies to a documentation change.

## Browser (Cypress E2E)

Not run here. Cypress needs `npm run build` and `vite preview`, and the build would rewrite tracked generated files. The three E2E workflows are path-filtered to `index*.html`, `styles.css`, `src/browser/**`, `dashboard/**`, `news/**` and `sitemap*.html`; none of the changed files is in those paths, so CI will not run them on this pull request either. `release.yml` runs the sharded suite on the next release. No real browser engine ran anything in this stage.

## Failures

None. No command failed, apart from the plain `npm run lint` explained above, whose errors are all outside this change.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-CHK-1..7 | `unit-test-instructions.md` checks 1-7 | All 7 checks pass | All pass; 3b with the recorded generated-tree exception | Table above | build-and-test | Met |
| T-COV-FLOOR | `team.md` Testing Posture; `project.md` Mandated; `vitest.config.js` thresholds | Lines >= 80, statements >= 80, functions >= 70, branches >= 70 on the full suite | 87.89 / 86.83 / 91.30 / 77.27 | `npm run test:coverage`, exit 0, `builds/coverage/` | build-and-test | Met |
| T-SUITE-GREEN | Testing Contract `scope_floor` ("Keep the existing test suite green") | 0 failing tests | 7,571 passed, 0 failed, 34 skipped (Node) | `builds/test-results/vitest-results.json` | build-and-test | Met |
| T-TYPECHECK | `team.md` Type checks; `javascript-testing.yml` | `tsc --noEmit` exit 0 for browser and scripts | Exit 0 and 0 | Build status table | build-and-test | Met |
| T-LINT | `team.md` Linter; `quality-checks.yml` | ESLint 0 errors on the project | 0 errors, 1 old warning (`.claude/**` ignored) | Build status table | build-and-test | Met |
| T-E2E | `team.md` End-to-end (Cypress 16) | Existing E2E specs stay green | Not run; no real browser engine ran here; changed files are outside every E2E path filter | Browser section above | build-and-test | Unverified (browser engine only; said at the gate) |
| T-CI-MERGE | Testing Contract / org default "CI execution before merge" | Selected tests run in CI before merge | Not applicable here | `aidlc-state.md`: `ci-pipeline — SKIP` | ci-pipeline | N/A (the plan runs no CI Pipeline) |
| T-NFR | `nfr-requirements/`, `nfr-design/` | — | No artifacts: both stages skipped in this plan | `aidlc-state.md` | — | N/A (no measurable NFR target in scope for this step) |
