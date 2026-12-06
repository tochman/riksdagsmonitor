# Build and Test Summary: 261204-persona-ui-redesign

**Status after run 2 (2026-12-06): passed.** The build and every test command pass, and every target is Met except NFR7 and NFR11, which are Unverified because they belong to the maintainer. Run 1 failed NFR2 on three dashboard pages. Loop-back 1 fixed U5 (commit `ea2f1e9c79`), and run 2 measured it as Met (see `test-results.md`).

## Prerequisites and build

- **Install and build:** `npm ci` then `npm run build`, which exits 0 (see `build-instructions.md`).
- **Services:** none needed for the tests. Deploying needs the Supabase, Stripe and Resend secrets listed in each unit's `code-summary.md`.

## Test types generated and run

| Type | Where it ran | Result |
|---|---|---|
| Unit and integration (Vitest) | Node and Happy DOM | 5,997 passed, 1 skipped |
| End-to-end and accessibility (Cypress with axe) | real browser: Electron 146 (Chromium) | 816 of 816 passed |
| Performance and accessibility (Lighthouse 12, mobile) | real browser: headless Chromium | accessibility 100 everywhere; performance 90 to 98 on all 15 pages |
| Static checks (tsc, ESLint, HTMLHint, interface text) | Node | all exit 0 |

Integration boundaries are listed in `integration-test-instructions.md`. The Standard strategy calls for no performance or security instruction files: the plan has no NFR stages, and Lighthouse runs as part of this stage.

## Coverage

- **Project floor:** lines 80, statements 80, functions 70, branches 70. Actual: 90.77 / 89.16 / 92.31 / 79.68, so it is met.
- **Units:** every unit meets its own target of at least 90% lines and 80% branches. The figures are in `test-results.md`: U1 97.8/86.1, U2 98.6/89.7, U3 99.1/91.4, U4 98.4/83.6, U5 97.1/84.8, U6 93.6/84.6, U7 94.3/81.2, U8 95.8/82.6.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-COV-FLOOR | `vitest.config.js` | 80/80/70/70 | 90.77/89.16/92.31/79.68 | `npm run test:coverage` | build-and-test | Met |
| T-COV-U1…U8 | each unit's `unit-test-instructions.md` | at least 90% lines, 80% branches | all met (see `test-results.md`) | coverage summary per unit | build-and-test | Met |
| T-CI | Testing Contract | CI before merge | — | `ci-pipeline` skipped | — | N/A: the plan runs no CI Pipeline |
| NFR1 | requirements | WCAG 2.1 AA | axe passes, Lighthouse accessibility 100 | Cypress, Lighthouse (real browser) | build-and-test | Met |
| NFR2 | requirements | performance and accessibility at least 90 on every page | performance 90 to 98 on all 15 pages (hub 90, attendance 95, committee workload 94) | Lighthouse (real browser) | build-and-test | Met |
| NFR3 | requirements | 360–1440 px | passes | Cypress (real browser) | build-and-test | Met |
| NFR4 | requirements | 14 languages, RTL | passes | Cypress, key parity | build-and-test | Met |
| NFR5 | requirements | members' content protected | passes | Vitest, Cypress | build-and-test | Met |
| NFR6 | requirements | card data at Stripe only; minimal data | passes | migration, export and delete tests | build-and-test | Met |
| NFR7 | requirements | tax correct worldwide | `automatic_tax` sent; per-country amounts unchecked | U6 tests | maintainer's Stripe test-mode check | Unverified |
| NFR8 | requirements | free site survives outages | passes | Vitest, Cypress | build-and-test | Met |
| NFR9 | requirements | health and error signals | passes | U1, U6 and U7 tests | build-and-test | Met |
| NFR10 | requirements | TDD, floor, click paths | passes | Red-then-Green records, coverage, Cypress | build-and-test | Met |
| NFR11 | requirements | Hack23 classification, DCO, maintainer review | classified, signed off; review pending | `git log` | maintainer at merge | Unverified |

## Readiness

- **Build-ready:** yes.
- **Test-ready:** yes. All suites pass.
- **Deployment-ready:** not yet.
  - NFR7 needs the maintainer's Stripe test-mode tax check.
  - NFR11 needs the maintainer's review of the pull request.
  - The production deploy and release stay with the maintainer.

## Known limitations and open items

- The 12 interface languages other than English and Swedish are AI drafts, awaiting native checks.
- `news/*.html` is still uncommitted and needs the maintainer's check: the rebuild dropped content.
- The hub has the least performance margin (90 to 93 over four runs). A smaller mobile banner is the next lever.
- Lighthouse 12 no longer reads `budget.json`. The budget is checked by the Lighthouse CI workflow (`lighthouse-ci.yml`) against production.
- Minor review findings carried forward:
  - U6: a stale replay re-saves old state; a webhook for a deleted account gets a 500.
  - U7: no retry on 429 [fixed]; a lapsed owner can't delete searches; the 25-search limit can be exceeded by one.
  - U8: the paging stop rule, failed members kept in the index, the delete-retry message, the broad egress rule.
- The design overhaul (US-0405) follows this intent.
