# Code Summary: U7 u7-member-pages

U7 moves the member pages into the Direction A layout of their boards: Learn and its 10 lesson pages, Subscribe, sign-in, the account page and the five members' area pages, with every notice state from `A-Account-States`. It covers US1.9 AC1.9.1–AC1.9.3, FR2.4, FR3.4 and FR3.5. All 17 plan steps are done.

## Files

**Modified (generators):**
- `scripts/generate-learn/render-index.ts`: the index is a plain list on the page width. Each row shows the lesson number in the heading font (`aria-hidden`, because the `<ol>` already gives the order), then the title, summary and reading time. The empty state uses `rm-button` instead of the older `btn` / `news-empty-state` classes. Links carry `data-testid`.
- `scripts/generate-learn/render-lesson.ts`: each lesson is `rm-page--long-text`, with a contents list ("In this lesson" / "I den här lektionen") after the header. The list links to the lesson's own headings (ids `rm-lesson-section-N`), the vote, "Read more" and the questions. The previous, all-lessons and next links carry `data-testid`.
- `scripts/generate-content-pages/subscribe.ts`:
  - the plan choice and form come first, then the compare table as `rm-table rm-billing-compare`
  - each compare cell has `data-label`, translated through `data-i18n-attr`
  - a new row, "The interactive subscriber dashboards"
  - Continue is `rm-button--subscribe`
  - new shared `noticeBox()` helper
  - `renderBillingPage` now links the stylesheet as `/styles.css` on pages two folders deep (see Key decisions)
- `scripts/generate-content-pages/sign-in.ts`: the narrow form width (`rm-page--form`, 30rem) and the form under a 4 px ink rule.
- `scripts/generate-content-pages/account.ts`:
  - `rm-account`, with ruled sections
  - Download is the outlined secondary button, and Delete is outlined in the error colour
  - the confirmation's Delete button is `rm-button--danger`
  - the buttons carry `data-testid`
- `scripts/generate-content-pages/members.ts`: "Checking your subscription…" is a status line (`role="status"`, `.rm-members-checking`). The voting table is `rm-table`. The hub links carry `data-testid`.

**Modified (browser code, as the person decided on 2026-12-07):**
- `src/browser/billing/api.ts`: `showNotice` sets `role="alert"` for an error notice and `role="status"` for any other, and `hideNotice` puts back `role="status"`. This one change covers the sign-in, Subscribe, account and members' notices.
- `src/browser/members/voting-history.ts`: each cell built by `voteRow()` has a translated `data-label` taken from `members.history.columns.*`.

**Modified (CSS):** `styles/foundation/pages.css`, the Learn, billing, account and members blocks only:
- **Notices:** billing and members notices share one set of rules:
  - info is the accent rule on `--rm-color-info-ground`
  - error is the error rule on `--rm-color-error-ground`
  - each has a CSS mask icon
  - the single action is shown as a primary button
- **Sign-in field:** the error is in `--rm-color-error` with an icon, and an invalid field gets the error border.
- **Subscribe:** `.rm-button--subscribe`.
- **Account:** ruled sections and square panels; the dialog sits under an error rule, with the danger buttons.
- **Learn:** the list and lesson rules.

The old `.rm-billing-compare` and `.rm-members-table` cell rules, the old members notice rules and a duplicated focus rule are deleted.

**Modified (texts):** `src/browser/i18n/locales/*.json` (14 files, AI-drafted): `billing.subscribe.lead` and `billing.compare.rows.dashboards` changed, and `billing.compare.rows.subscriberDashboards` added.

**Regenerated:** `learn/index.html` and the 10 lesson pages, `subscribe/`, `sign-in/`, `account/` and the 5 `members/**/index.html` pages. The lesson vote tables now carry `rm-table rm-vote-table` and `data-label` from U4's renderer. This resolves U4's open item.

**Tests:**
- New:
  - `tests/public-pages/member-pages-hooks.json`
  - `tests/public-pages/member-pages-test-utils.ts`
  - `tests/public-pages/learn-direction-a.test.ts` (6 tests)
  - `tests/public-pages/subscribe-direction-a.test.ts` (6)
  - `tests/public-pages/sign-in-direction-a.test.ts` (6)
  - `tests/public-pages/account-members-direction-a.test.ts` (9)
  - `tests/billing/notice-role.test.ts` (3)
  - `cypress/e2e/member-pages-direction-a.cy.js` (7 checks × 2 widths × 2 themes = 28 tests, each check covering the page kinds it names)
- Extended: `tests/members/voting-history.test.ts` (+1, the cell labels).

## Key decisions

- **Notice icons in CSS.** The browser code writes only the words into the notice, so the icon is a `::before` with an SVG mask in `currentColor` or the accent colour. The words still carry the meaning.
- **Notice role in the shared helper.** `showNotice` sets the role, as `src/browser/dashboards/gate.ts` does. The plan was edited for this.
- **Stylesheet on deep pages.** The build's static-pages step (`scripts/vite-plugin-static-pages.js`) rewrites only `styles.css`, `../styles.css` and `/styles.css`. The four members' pages two folders deep linked `../../styles.css`, which was never rewritten, so they were served unstyled in the built site. This happened before U7 as well. `renderBillingPage` now writes `/styles.css` there. The pages already load `/src/browser/main.ts` from the site root, and the build rewrites both.
- **Subscribe copy.** The copy names "the interactive subscriber dashboards" and makes no claim of exclusive or private data (ADR-002).

## Test results

| Step | Command | Result |
|---|---|---|
| 2 baseline | learn-content, learn-render, tests/billing, tests/sign-in, tests/members | 84 passed, 10 files |
| 3 Red | + learn-direction-a | 3 failed, 3 passed (of the 6 new) |
| 4 Green | same | 90 passed |
| 5 Red | + subscribe-direction-a | 4 failed, 2 passed |
| 6 Green | same | 96 passed |
| 7 Red | + sign-in-direction-a | 4 failed, 2 passed |
| 8 first Green | same | 1 failed (`role="alert"`), 101 passed; stopped and reported |
| 8 notice Red | tests/billing/notice-role.test.ts | 1 failed, 2 passed |
| 8 Green | unit-scoped | 105 passed, 14 files |
| 9 Red | + account-members-direction-a | 7 failed, 1 passed |
| 10 first Green | unit-scoped | 1 failed (`data-label`), 112 passed; stopped and reported |
| 10 label Red | tests/members/voting-history.test.ts | 1 failed, 5 passed |
| 10 Green | unit-scoped | 114 passed, 15 files |
| 11 Refactor | unit-scoped; tsc (scripts) | 114 passed; tsc clean |
| 13 Red | member-pages-direction-a.cy.js against a build made before the Step 12 regeneration | 19 failed, 9 passed of 28 |
| 14 first re-run | after regeneration | 13 failed, 15 passed |
| 14 Green | same spec | 28 passed |
| 15 | unit-scoped | 115 passed, 15 files |
| 15 | members.cy.js / subscribe.cy.js / public-pages.cy.js | 5/5, 5/5, 32/32 passed |
| 16 | check-interface-text; vite build | passed (build: 22/22 public pages get the stylesheet rewrite, was 18/22) |

What Step 14 fixed:
- The four members' pages two folders deep had no stylesheet in the build. This caused the members h1 font failures (`Times New Roman`), the axe contrast failures on those pages in the dark theme, and the 44 px and sideways-scroll failures.
- The spec's sign-in check clicked before the lazy-loaded sign-in module ran. The spec now waits for the module.

The deep-stylesheet test in `account-members-direction-a.test.ts` (test 9 of that file) was written together with the fix, so it had no Red run of its own.

**Not run:** the full Vitest suite, coverage, the full Cypress suite, and other units' style tests (`tests/design-foundation`, `homepage-styles`, `news-styles`), as the brief says. The 80/80/70/70 coverage floor and a full run are left to Build and Test. The minified CSS bundle (Lightning CSS, from source) is 69,998 bytes after U7, up from 67,002 before. The recorded baseline is 307,755 bytes.

## Deviations

1. **Two browser-code changes, both decided by the person and added to the plan.** `src/browser/billing/api.ts` (notice role, Step 8) and `src/browser/members/voting-history.ts` (cell labels, Step 10).
2. **Extra test files.**
   - A helper file, `tests/public-pages/member-pages-test-utils.ts`, which is not in the plan's file list (accepted).
   - `tests/billing/notice-role.test.ts` holds the Step 8 test.
   - The account and members file has 9 tests instead of 8, because of the deep-stylesheet test.
3. **Board elements left out or changed.**
   - The sign-in board's side note "What an account is for" is not built. It would need new texts in 14 languages, and no plan test asks for it (accepted).
   - The compare table lost its `.rm-table-scroll` wrapper, because `.rm-table` stacks its rows on phones (accepted).
4. **Step order.** The Step 13 Red ran before the Step 12 regeneration, so that the Red was honest. Step 14 then re-ran the content generator and `i18n-static-pages` after the deep-stylesheet fix.
5. **Other units' pages touched by Step 12.** `privacy.html`, `privacy_sv.html` and `open-data/index.html` (U8's) changed only in their `og:updated_time` stamp. They are not reverted and not in `source-manifest.json`; the coordinator handles them.

## Open items

- The 14-language text changes are AI-drafted. The maintainer adds approval records before release (US2.4).
