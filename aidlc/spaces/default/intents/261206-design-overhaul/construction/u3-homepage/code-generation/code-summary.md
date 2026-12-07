# U3 · u3-homepage: code summary

Unit U3 of the US-0405 design overhaul. Method: TDD, as set out in the plan's Testing Contract. Branch `wip/persona-ui-redesign`. Nothing was committed or pushed.

**Status: all 15 plan steps done.** Steps 11 and 12 had no Red to fix; see "Deviations".

## What was built

- **Top section (AC1.6.1, FR3.1).** The first section of `main` holds only the `h1#rm-home-title` and one lead sentence, on the page ground. It has no banner, image, gradient or inline style. The h1 is 34 px on phone and 48 px from the stack breakpoint (600 px), in Source Serif 4 600, at most 16 characters wide.
- **Hemicycle and seat list (AC1.6.2).** They have their own section, `section.rm-home-seats.rm-wrap`. The two sit side by side from 600 px (`minmax(0, 2fr) minmax(16rem, 1fr)`) and stack below that.
  - The SVG keeps `role="img"` and its name from the seat summary ("The 349 seats of the Riksdag, by party: …").
  - Under the arc it shows the total and the word "seats" (`home.seats.unit`, new in all 14 locales; the translations are AI-drafted).
  - The seat list (`renderSeatKey` in `hemicycle.ts`) has an h2, "Seats by party 2022–2026". Each row has a decorative colour dot (`aria-hidden` SVG, with the colour as a presentation attribute), the name, the share of the chamber (for example `30.4%`) and the seats last.
  - A party with seats but no name or colour now fails with `SeatDataError` instead of being drawn as a grey independent.
- **This week and search.** These stay on one tinted band, in two equal columns from 900 px.
  - "This week" is a ruled list as on the board: serif ink titles that underline on hover or focus.
  - Each search link is now a whole ruled row, with the place label on the inline end.
  - The browser hooks, the hidden search texts and the form/results sibling structure that save-search needs are unchanged.
- **Steps.** The step list carries `.rm-card-grid` and no other grid class (it was `.rm-steps`). The step numbers are 36 px serif in the accent colour.
- **Subscribe band.** `section.rm-home-subscribe` is `--rm-color-ink` with `--rm-color-ground` text, and its button uses the reverse pair. So it is dark in the light theme and light in the dark theme, as on the boards, using only existing tokens (17.6:1 and 15.4:1). The `.rm-band--dark` and `.rm-button--on-dark` rules are deleted: only the homepage used them.
- **Test hooks.** Every link, button and field in `main` has a stable `data-testid` (`home-…`).
- **Refactor (Step 9).** The renderers share the `section()`, `heading2()`, `link()` and `lesson()` helpers. The lesson link no longer injects its Swedish twin through the `href` string.

## Files

Changed:

- `scripts/generate-homepage/sections.ts`, `hemicycle.ts` (with their `@module` headers).
- `styles/foundation/pages.css`: only the homepage block and its header comment. `.rm-button` is untouched.
- `index.html`: only between the `rm-home` markers. The sha256 of the part before `rm-home:start` and after `rm-home:end` is identical before and after.
- 14 locale files: only the new `home.seats.unit` key.
- `tests/public-pages/hemicycle.test.ts` (6 new tests).
- `tests/public-pages/homepage-render.test.ts`: two assertions that pinned the old markup were updated on purpose (the heading list now includes the seat-list h2, and the seat rows include the share).

New:

- `tests/public-pages/homepage-hooks.json`
- `tests/public-pages/homepage-layout.test.ts`
- `tests/public-pages/homepage-styles.test.ts`
- `cypress/e2e/homepage-direction-a.cy.js`

The full list is in `source-manifest.json`.

## Tests

| Step | Command scope | Result |
|---|---|---|
| 2 baseline | 6 existing files | 50 passed |
| 3 Red | + `homepage-layout.test.ts` | 5 failed, 52 passed (of the 7 new tests, 5 failed and 2 passed: "no banner/gradient/style" and "hooks kept" already held) |
| 4 Green | 7 files | 57 passed (after updating the heading list in `homepage-render.test.ts` on purpose) |
| 5 Red | + 6 tests in `hemicycle.test.ts` | the file did not load (`renderSeatKey is not a function`); 48 passed in the other 6 files |
| 6 Green | 7 files | 63 passed (after updating the seat-row text in `homepage-render.test.ts` on purpose) |
| 7 Red | + `homepage-styles.test.ts` | 2 failed, 67 passed (side by side at the breakpoint, h1 34/48 px; the token, gradient, radius and CSS-bytes checks already held) |
| 8 Green, 9 Refactor, 13 | 8 files, the full unit-scoped command | 69 passed |

- **Cypress `homepage-direction-a.cy.js` (Step 11):** 24 of 24 passed on the first run (6 checks × 2 widths × 2 themes); see "Deviations".
- **Regression (Step 13), one spec at a time:** `homepage.cy.js` 13/13, `save-search.cy.js` 3/3, `public-pages.cy.js` 32/32, `accessibility.cy.js` 28/28.
- **Step 14:** `npx tsx scripts/check-interface-text.ts` reported "Interface texts: build checks passed". `npx vite build` succeeded.
- **Lint and types:** `npx tsc --noEmit -p tsconfig.scripts.json` and `npx eslint` on the changed generator and test files are clean.
- **Not run, by instruction:** the full suite and coverage (`npm run test:coverage`), and other Cypress specs that touch the homepage: `design-foundation.cy.js`, which uses `.rm-home-hero.rm-wrap`, still present, and `click-paths.cy.js`, which uses `.rm-week-title`, `.rm-home-search-links a`, `.rm-home-steps h3 a`, all still present. The design-foundation Vitest files that read `pages.css` (`legacy-removed`, `grid-tables`) were not run either. The full suite runs once before merge.

## Deviations and interpretations

1. **No Red in Steps 11–12.** The plan regenerates the homepage in Step 10, before the Cypress spec is written in Step 11. So the spec ran against the finished page, and all 24 checks passed at once. There was nothing for Step 12 to fix. I did not build the pre-U3 page to show a Red, because that needs checking out the old files over the working tree.
2. **"This week" is not on the card grid.** The plan's layout test names "steps, This week items" as card groups. On the board, "This week" is a single ruled list. In a half-width column, `.rm-card-grid` would turn it into two columns of cards, so the board wins. The test checks that the steps use `.rm-card-grid` and that no other grid class is used anywhere in `main`.
3. **"A party missing from the data".** I read this as a party whose name or colour is missing: it would be drawn grey under its bare code. A party missing from the seat data is still a legitimate case, because a party can leave the Riksdag. Its seats then go to the others or to vacant, as AC2.2.3 already handles. Real data is not affected: NYD and PP have 0 seats and are left out.
4. **No Sign-in link on the homepage.** The plan's test-hook check mentions "Subscribe and Sign-in links". The board's homepage `main` has no sign-in link; sign-in lives in the frame from U2. So none was added.
5. **The h1 phone size has no token of its own.** 34 px is written as `calc(var(--rm-font-size-2xl) - 0.125rem)`, because `tokens.css` (U1) has no 34 px step and is outside this unit's files. A `--rm-font-size-h1-phone` token could replace it later.
6. **Board details left out.**
   - The line "Government: M, KD and L, with SD support" under the seat list. It is a political claim with no data source in the generator.
   - The board's 52 px h1. The design-system mapping says 48 px.
   - 4 px corners on the search field and button. U1 set `--rm-radius: 0` for every button, and `.rm-button` is shared with other pages.
7. **Shell-written edit.** One edit to `tests/public-pages/homepage-render.test.ts` (Step 4) was made with a short script instead of the file tool. The content is the intended change.

## Open items

- Run the full suite and the remaining homepage-related Cypress specs (`design-foundation.cy.js`, `click-paths.cy.js`) before merge.
- AI-drafted translation of `home.seats.unit` in 13 languages: the maintainer adds the approval records before release (NFR3).
