# Cross-Unit Traceability: US-0405 design overhaul

Taken from `aidlc engine sensor-traceability --stage build-and-test` on 2026-12-08, after all nine units settled; re-run unchanged after loop-backs 1 and 2 (run 3, `9554f88038`).

**Verdict: FAIL.** Two acceptance criteria have no build entry:
- **AC2.1.3** (the coverage floor) is met by this stage's full-suite coverage run instead: 89.31% statements, 80.13% branches, 92% functions and 90.86% lines (run 2), all above 80/70/70/80. See `test-results.md`.
- **AC2.4.2** (approval records for the AI-drafted translations) is a maintainer step before release; no unit builds it.

Each of the nine requirements listed as uncovered (FR1.1–FR1.5, FR2.2, NFR3, NFR4, NFR5) is uncovered only because it traces through one of these two criteria. Every other criterion they trace through is built.

## Requirements

| ID | Covered | Traced through | Not built |
|---|---|---|---|
| FR1.1 | no | AC1.1.1–AC1.1.3, AC2.1.1–AC2.1.3 | AC2.1.3 |
| FR1.2 | no | AC1.1.1–AC1.1.3, AC2.1.1–AC2.1.3 | AC2.1.3 |
| FR1.3 | no | AC1.3.1, AC1.3.2, AC2.1.1–AC2.1.3 | AC2.1.3 |
| FR1.4 | no | AC1.1.1–AC1.1.3, AC2.1.1–AC2.1.3 | AC2.1.3 |
| FR1.5 | no | AC1.2.1–AC1.2.3, AC2.1.1–AC2.1.3 | AC2.1.3 |
| FR1.6 | yes | AC1.1.1–AC1.1.3 | |
| FR2.1 | yes | AC1.4.1–AC1.4.3 | |
| FR2.2 | no | AC2.4.1, AC2.4.2 | AC2.4.2 |
| FR2.3 | yes | AC1.5.1, AC1.5.2 | |
| FR2.4 | yes | AC1.4.1–AC1.4.3 | |
| FR2.5 | yes | AC1.7.1–AC1.7.3 | |
| FR3.1 | yes | AC1.6.1, AC1.6.2 | |
| FR3.2 | yes | AC1.7.1–AC1.7.3 | |
| FR3.3 | yes | AC1.8.1, AC1.8.2 | |
| FR3.4 | yes | AC1.9.1–AC1.9.3 | |
| FR3.5 | yes | AC1.9.1–AC1.9.3 | |
| FR3.6 | yes | AC1.10.1, AC1.10.2 | |
| FR3.7 | yes | AC1.10.1, AC1.10.2 | |
| FR3.8 | yes | AC2.2.1, AC2.2.2 | |
| FR4.1 | yes | AC1.11.1–AC1.11.3 | |
| FR4.2 | yes | AC1.11.1–AC1.11.3 | |
| FR4.3 | yes | AC1.11.1–AC1.11.3 | |
| FR5.1 | yes | AC1.12.1, AC1.12.2 | |
| NFR1 | yes | AC2.3.1–AC2.3.3 | |
| NFR2 | yes | AC1.12.1, AC1.12.2, AC1.11.1–AC1.11.3 | |
| NFR3 | no | AC2.4.1, AC2.4.2 | AC2.4.2 |
| NFR4 | no | AC2.1.1–AC2.1.3 | AC2.1.3 |
| NFR5 | no | AC2.1.1–AC2.1.3, AC1.12.1, AC1.12.2 | AC2.1.3 |
| NFR6 | yes | AC2.3.1–AC2.3.3 | |

NFR1 is traced as built: the Lighthouse batch exists and records scores. Its target (90 or more on every page) is **not met** on the sample (run 3: 15 of 16 pages at 90 or more; political intelligence accepted as an exception by the person): see the Target Verification Matrix in `build-and-test-summary.md`.

## Acceptance criteria

| ID | Owning Unit | Built in |
|---|---|---|
| AC1.1.1 | U1 | `styles/foundation/base.css` |
| AC1.1.2 | U1 | `styles/foundation/layout.css` |
| AC1.1.3 | U1 | `styles/foundation/tokens.css` |
| AC1.2.1 | U1 | `tests/design-foundation/legacy-removed.test.ts` |
| AC1.2.2 | U1 | `styles/foundation/dashboard.css` |
| AC1.2.3 | U1 | `tests/design-foundation/theme-rule.test.ts` |
| AC1.3.1 | U1 | `styles/foundation/layout.css` |
| AC1.3.2 | U1 | `tests/design-foundation/grid-tables.test.ts` |
| AC1.4.1 | U2 | `scripts/render-lib/chrome/header.ts` |
| AC1.4.2 | U2 | `styles/foundation/tokens.css` |
| AC1.4.3 | U2 | `src/browser/i18n/index.ts` |
| AC1.5.1 | U2 | `scripts/render-lib/chrome/footer.ts` |
| AC1.5.2 | U2 | `scripts/render-lib/chrome/footer.ts` |
| AC1.6.1 | U3 | `scripts/generate-homepage/sections.ts` |
| AC1.6.2 | U3 | `scripts/generate-homepage/hemicycle.ts` |
| AC1.7.1 | U4 | `scripts/generate-news-indexes/template/client-script-runtime/rendering.ts` |
| AC1.7.2 | U4 | `scripts/render-lib/article.ts` |
| AC1.7.3 | U2, U4 | `scripts/normalize-static-html-chrome/news/older-frame.ts`, `styles/foundation/pages.css` |
| AC1.8.1 | U5 | `tests/public-pages/dashboard-hub-direction-a.test.ts` |
| AC1.8.2 | U5, U6 | `tests/public-pages/dashboard-pages-direction-a.test.ts`, `src/browser/dashboards/gate.ts` |
| AC1.9.1 | U7 | `cypress/e2e/member-pages-direction-a.cy.js` |
| AC1.9.2 | U7 | `tests/public-pages/sign-in-direction-a.test.ts` |
| AC1.9.3 | U7 | `tests/public-pages/account-members-direction-a.test.ts` |
| AC1.10.1 | U8 | `tests/public-pages/long-text-direction-a.test.ts` |
| AC1.10.2 | U8 | `tests/public-pages/no-board-pages.test.ts` |
| AC1.11.1 | U1 | `js/theme-init.js` |
| AC1.11.2 | U1 | `cypress/e2e/design-foundation.cy.js` |
| AC1.11.3 | U1 | `styles/foundation/tokens.css` |
| AC1.12.1 | U9 | `cypress/e2e/politician-dashboard.cy.js` |
| AC1.12.2 | U9 | `cypress/e2e/design-foundation.cy.js` |
| AC2.1.1 | U9 | `cypress/e2e/design-foundation.cy.js` |
| AC2.1.2 | U9 | U9 diary (`u9-conformance/code-generation/memory.md`) |
| AC2.1.3 | none | **not built**: met by this stage's coverage run |
| AC2.2.1 | U9 | `tests/conformance/side-by-side.test.ts` |
| AC2.2.2 | U9 | N/A: settled in Refined Mockups before any page was built |
| AC2.3.1 | U9 | `tests/conformance/lighthouse-batch.test.ts` |
| AC2.3.2 | U9 | `tests/conformance/lighthouse-result.test.ts` |
| AC2.3.3 | U9 | `cypress/e2e/design-foundation.cy.js` |
| AC2.4.1 | U2 | `scripts/render-lib/chrome/frame-text.ts` |
| AC2.4.2 | none | **not built**: maintainer's translation approval records |

## Uncovered elements

- **AC2.1.3**: no unit owns it. Its evidence is this stage's `npm run test:coverage`.
- **AC2.4.2**: no unit owns it. The maintainer adds approval records for the AI-drafted texts in 13 languages before release.
