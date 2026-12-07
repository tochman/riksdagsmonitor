# Code Generation Plan: U7 u7-member-pages

U7 brings the member-facing pages into the Direction A layout of their boards, one page at a time:
- Learn: the lesson index and the 10 lesson pages
- Subscribe: the plan choice and compare table, with the Subscribe button using the dark Subscribe colours in the dark theme
- sign-in: the form, "check your email" and the error state
- account: the plan section and the privacy section with the delete confirmation
- the members' area: the four notices (signed out, session ended, subscription ended, service unavailable) and "checking", as drawn in `A-Account-States`

Billing, alerts, sign-in and account behaviour stay as they are: only markup and styles change, and every script hook stays. It implements US1.9 (AC1.9.1–AC1.9.3) and FR3.4, FR3.5.

## Summary

- Builds: Direction A Learn, Subscribe, sign-in, account and members' area pages, including every notice state, in light and dark
- Touches: `scripts/generate-learn/render-index.ts` and `render-lesson.ts`; `scripts/generate-content-pages/subscribe.ts`, `sign-in.ts`, `account.ts`, `members.ts`; the Learn, billing and members blocks of `styles/foundation/pages.css`; the regenerated `learn/`, `subscribe/`, `sign-in/`, `account/` and `members/` pages; changed labels in the 14 locale files
- Tests: about 30 new Vitest tests in 5 files under `tests/public-pages/`, and a Cypress spec of 7 checks over the five page kinds at 360 and 1600 px in both themes

## Sources

- `inception/units-generation/unit-of-work.md` (U7), `inception/domain-design/components.md` (PageRenderers), `inception/user-stories/stories.md` (US1.9), `inception/requirements-analysis/requirements.md` (FR2.4, FR3.4, FR3.5, FR5, FR5.1, NFR2, NFR3, NFR6)
- `inception/refined-mockups/canvas/A-Account-States.dc.html`, `A-Home-Dark.dc.html` (dark Subscribe button), the Learn, Subscribe, sign-in and account boards from Rough Mockups, `design-system-mapping.md` (control border `#858e9b`, error `#a4161a` on `#fbeeee`), `interaction-spec.md` (notices), `accessibility-checklist.md`
- U1 and U2 `code-summary.md`: the tokens, `--rm-color-subscribe` / `--rm-color-on-subscribe` (dark `#8fb0ff` / `#15191f`, already in `styles/foundation/tokens.css`) and the frame's Subscribe link.
- Checked in the repo on 2026-12-07:
  - Every page is one file for all 14 languages, with `data-i18n` keys; lessons exist in English and Swedish only (`learn/N-slug-{en,sv}.html`).
  - Learn: `scripts/generate-learn/` (`render-index.ts`, `render-lesson.ts`); hooks `[data-rm-learn-list="en"|"sv"]`, `[data-rm-learn-empty]`; styles `.rm-lesson-*` in `pages.css` (about lines 645–730).
  - Subscribe, sign-in, account and members are written by `scripts/generate-content-pages/` (`subscribe.ts` `renderBillingPage`, `sign-in.ts`, `account.ts`, `members.ts` with 5 pages). The same CLI also writes privacy and open data, which U8 owns.
  - Script hooks to keep: Subscribe (`#billing-subscribe`, `[data-rm-billing-notice]`, `[data-rm-billing-form]`, `#billing-email`, `#billing-email-error`, `[data-rm-billing-continue]`, `input[name="plan"]`, `[data-rm-billing-price]`, `[data-rm-price-eur]`, `[data-rm-price-key]`); sign-in (`#sign-in`, `[data-rm-signin-form]`, `#signin-email`, `#signin-email-error`, `[data-rm-signin-notice]`, `[data-rm-signin-submit]`); account (the `[data-rm-billing-plan-*]` hooks, `[data-rm-privacy-*]`, `<dialog data-rm-privacy-dialog>`, `#privacy-confirm`); members (`#members-*` containers, `[data-rm-members-loading]`, `[data-rm-members-notice]`, `[data-rm-members-content]` and each page's own hooks).
  - Styles: `.rm-billing*` and `.rm-members*` in `pages.css` (about lines 737–1119); `.rm-billing-form .rm-button` does not yet use the Subscribe tokens.
  - Existing tests: `tests/public-pages/learn-content.test.ts`, `learn-render.test.ts`, `tests/billing/subscribe.test.ts`, `account.test.ts`, `account-privacy.test.ts`, `tests/sign-in/sign-in.test.ts`, `tests/members/*.test.ts`; Cypress `members.cy.js`, `subscribe.cy.js`, `public-pages.cy.js`.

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

Layers that do not apply to U7: data model, repository and API (billing, sign-in and account code is unchanged). U7's testable layers are business logic (the page generators and styles) and frontend behaviour (rendered pages).

## Steps

- [x] **Step 1. Structure and baseline.** Record in `tests/public-pages/member-pages-hooks.json` every script hook listed under Sources, per page, read from the current generated pages. No product code changes.
- [x] **Step 2. Runner.** Verify that `npx vitest run tests/public-pages/learn-content.test.ts tests/public-pages/learn-render.test.ts tests/billing tests/sign-in tests/members` runs green today, and record the command in `unit-test-instructions.md`.
- [x] **Step 3. Business logic, Red: Learn (AC1.9.1).** New `tests/public-pages/learn-direction-a.test.ts`, 6 tests:
  - the index lists the lessons as a plain list on the page width, with number, title, summary and reading time
  - the lesson page uses the long-text reading column with a contents list
  - English and Swedish lists keep their `data-rm-learn-list` hooks and the empty state its hook
  - lesson vote tables keep their caption and row headers
  - no inline `style` attribute and no `<style>` element
  - lesson links and the next/previous links carry `data-testid`
- [x] **Step 4. Business logic, Green: Learn.** Change `render-index.ts`, `render-lesson.ts` and the `.rm-lesson-*` / Learn block of `pages.css`.
- [x] **Step 5. Business logic, Red: Subscribe (AC1.9.1, FR2.4).** New `tests/public-pages/subscribe-direction-a.test.ts`, 6 tests:
  - the two plans show as a choice with price and period, then the compare table as a ruled `.rm-table` with `data-label` on each cell
  - every Subscribe hook in `member-pages-hooks.json` is present exactly once
  - the Continue button uses `--rm-color-subscribe` and `--rm-color-on-subscribe`, so dark mode gives `#8fb0ff` on `#15191f`
  - the copy describes the interactive dashboards and never claims exclusive or private data (ADR-002)
  - the e-mail field has a visible label, help text tied with `aria-describedby`, and a 3:1 control border
  - Continue and the plan choices carry `data-testid`
- [x] **Step 6. Business logic, Green: Subscribe.** Change `subscribe.ts` (`renderSubscribeBody`) and the `.rm-billing*` rules. Change the visible labels that the board changes in all 14 locale files, AI-drafted.
- [x] **Step 7. Business logic, Red: sign-in (AC1.9.2).** New `tests/public-pages/sign-in-direction-a.test.ts`, 6 tests:
  - the form has one labelled e-mail field and one submit button, on the narrow form width
  - the field error shows below the field in the error colours, tied to the field with `aria-describedby`, with words and an icon, never colour alone
  - "check your email" is an info notice with `role="status"`
  - the link-expired and unavailable errors are error notices with `role="alert"`
  - every sign-in hook is present exactly once
  - the form still submits through `src/browser/sign-in/sign-in.ts`: an address without "@" shows the error, as `tests/sign-in/sign-in.test.ts` checks today
- [x] **Step 8. Business logic, Green: sign-in.** Change `sign-in.ts` (`renderSignInBody`) and the related rules. As the person decided on 2026-12-07, also change `showNotice` and `hideNotice` in `src/browser/billing/api.ts` so an error notice gets `role="alert"` and every other notice `role="status"` (as `src/browser/dashboards/gate.ts` does), with a failing test in `tests/billing` first. This one change covers the sign-in, Subscribe, account and members' area notices.
- [x] **Step 9. Business logic, Red: account and members' area (AC1.9.3, `A-Account-States`).** New `tests/public-pages/account-members-direction-a.test.ts`, 8 tests:
  - the account page shows the plan section and the privacy section as ruled sections, with square panels
  - the delete dialog keeps its title, help text, the typed DELETE confirmation and the disabled Delete button until it matches
  - download and delete keep every `[data-rm-privacy-*]` hook
  - each members' page shows "checking" as a status line before content
  - signed out, session ended and subscription ended show as info notices with their single action (Sign in, Sign in again, Renew)
  - service unavailable shows as an error notice with `role="alert"`
  - every members' hook is present exactly once on each of the 5 pages
  - the members' tables use `.rm-table` with `data-label`
- [x] **Step 10. Business logic, Green: account and members' area.** Change `account.ts`, `members.ts` and the `.rm-members*` and account rules in `pages.css`. Do not change `src/browser/members/gate.ts` or `src/browser/billing/*` beyond the Step 8 `showNotice`/`hideNotice` role change: the notices are styled through their existing elements. As the person decided on 2026-12-07, also give each of the four cells built by `voteRow()` in `src/browser/members/voting-history.ts` a translated `data-label` (`members.history.columns.*`), with a failing test in `tests/members/voting-history.test.ts` first; no other change to that file.
- [x] **Step 11. Business logic, Refactor.** Remove duplication between the page bodies and styles, then re-run Steps 3–10 tests.
- [x] **Step 12. Regenerate the member pages.** Run `npx tsx scripts/generate-learn.ts` and `npx tsx scripts/generate-content-pages.ts`, then `npx tsx scripts/normalize-static-html-chrome.ts` and `npx tsx scripts/i18n-static-pages.ts`. Keep only the changes to `learn/`, `subscribe/`, `sign-in/`, `account/` and `members/`. Discard any change the shared steps make to privacy, open data or any other page, which other units own.
- [x] **Step 13. Frontend behaviour, Red: rendered pages (AC1.9.1–AC1.9.3, NFR2).** New `cypress/e2e/member-pages-direction-a.cy.js` over Learn, a lesson, Subscribe, sign-in, account and a members' page, at 360 and 1600 px, in light and dark, with `/api/session` and `/api/subscription-status` stubbed as in `members.cy.js`:
  - headings compute to Source Serif 4 and body text to Public Sans, and every section shares the page edges
  - in dark mode the Subscribe and Continue buttons compute to `#8fb0ff` fill and `#15191f` text
  - an address without "@" shows the sign-in error as drawn, and a valid address still shows "check your email"
  - each members' state (signed out, session ended, subscription ended, unavailable) shows its notice, and an active subscriber sees the content
  - account download works and the delete confirmation still needs DELETE
  - nothing scrolls sideways at 360 px, and touch targets are at least 44 px
  - axe reports no contrast, form or landmark issue in either theme

  Run it against `vite preview` and record the failure.
- [x] **Step 14. Frontend behaviour, Green.** Fix what the spec finds, in the generator files and style blocks of Steps 4–10 only. Regenerate as in Step 12.
- [x] **Step 15. Frontend behaviour, Refactor.** Re-run the Steps 3–14 tests, plus the existing `members.cy.js`, `subscribe.cy.js` and `public-pages.cy.js`.
- [x] **Step 16. Build configuration.** Confirm `npx tsx scripts/check-interface-text.ts` passes and `npx vite build` succeeds.
- [x] **Step 17. Documentation and traceability.** Update the `@module` headers of the changed generator files. Write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story to step map

| Story | Steps |
|---|---|
| US1.9 AC1.9.1 (Learn, Subscribe) | 3, 4, 5, 6, 12, 13, 14 |
| US1.9 AC1.9.2 (sign-in) | 7, 8, 12, 13, 14 |
| US1.9 AC1.9.3 (account, members' area) | 9, 10, 12, 13, 14 |
| FR2.4 (dark Subscribe) | 5, 6, 13 |
| FR5.1 (hooks kept) | 1, 5, 7, 9 |

## Files this unit changes

- **Changed:**
  - `scripts/generate-learn/render-index.ts`, `render-lesson.ts`
  - `scripts/generate-content-pages/subscribe.ts`, `sign-in.ts`, `account.ts`, `members.ts`
  - `styles/foundation/pages.css` (the Learn, billing and members blocks only)
  - `learn/*.html`, `subscribe/index.html`, `sign-in/index.html`, `account/index.html`, `members/**/index.html`, regenerated
  - `src/browser/i18n/locales/*.json` (14 files, only the `learn.*`, `billing.*`, `signIn.*`, `members.*` and `privacy.account.*` labels the boards change)
  - existing tests that pin today's markup of these pages, updated on purpose
- **New:**
  - `tests/public-pages/member-pages-hooks.json`, `learn-direction-a.test.ts`, `subscribe-direction-a.test.ts`, `sign-in-direction-a.test.ts`, `account-members-direction-a.test.ts`
  - `cypress/e2e/member-pages-direction-a.cy.js`
- **No new Markdown files.** No change to `src/browser/billing/*` (except the Step 8 notice role in `api.ts`), `src/browser/sign-in/*`, `src/browser/members/*` (except the Step 10 `data-label` cells in `voting-history.ts`) or the server.

## Risks

- **Merge conflicts with the other units of the batch.** `pages.css` and the locale files are shared with U3, U4, U6 and U8. U7 edits only its own blocks and keys.
- **The content-pages generator also writes U8's pages.** Step 12 keeps only U7's output and discards changes to privacy and open data.
- **Shared vote renderer.** U4 changes the lesson vote tables through `renderVoteSection`; U7's regenerated lessons use today's renderer, and the next prebuild brings them in line.
- **Behaviour regressions.** The existing billing, sign-in and members tests run on every step, and Step 13 exercises each flow in the browser.
