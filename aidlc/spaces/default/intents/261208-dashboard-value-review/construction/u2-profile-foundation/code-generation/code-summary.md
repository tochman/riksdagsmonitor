# Code summary: U2 Profile foundation (u2-profile-foundation)

U2 builds one static profile page per current member of the Riksdag and per current minister, from the shared Profile board. The maintainer approved it on the local previews (free view and subscribed view) on 2026-12-09, in plan Step 16. All 17 plan steps are done.

## Files

**Created**
- `scripts/build-dashboard-summaries/modules/profiles.ts`: the builder module. It writes `profile-index.csv` (one row per page) and `profile-roles.csv` (members' committees and roles, ministers' offices).
- `src/browser/dashboard-views/summaries/profiles.ts`: the file names, row types and `profilePath(kind, personId)`, which later units use for links.
- `scripts/generate-content-pages/profiles.ts`: the page generator. It writes `profiles/members/<id>.html` and `profiles/ministers/<id>.html` through `renderBillingPage` and `prepareUiPage`, and logs the page count.
- `src/browser/profiles/profile-view.ts`, `votes-tab.ts` and `page.ts`: the subscriber part, the members' Votes tab, and the page entry.
- `styles/components/profile.css`: the profile layout, imported from `styles.css`.
- Tests:
  - `tests/dashboard-summaries/profiles-module.test.ts`
  - `tests/generate-content-pages/profiles.test.ts`
  - `tests/profiles/profile-view.test.ts`
  - `tests/profiles/profile-gate.test.ts`
  - `tests/profiles/fixtures.ts`
  - Fixture CSVs under `tests/fixtures/public-pages/profiles/` and `tests/fixtures/analytics/`.
- Cypress: `cypress/e2e/profiles.cy.js` (11 tests).

**Generated (committed, by the maintainer's decision)**
- `cia-data/summaries/profile-index.csv` (373 rows) and `cia-data/summaries/profile-roles.csv` (5,255 rows), with their entries in `data-dates.json`.
- 373 pages: 349 in `profiles/members/` and 24 in `profiles/ministers/`.
- `sitemap.xml` is not committed. The build now writes 373 profile URLs into it, but the local build also rewrote about 3,000 other entries that have nothing to do with this unit, so it is left to the deploy build, as in earlier units.

**Modified**
- `src/browser/dashboards/access-policy.ts`: `PROFILE_ACCESS` with `profile-member` and `profile-minister`, beside the dashboard list.
- `src/browser/dashboards/gate.ts`: an optional locked panel with its sign-in link, and texts per page for "ended" and "unavailable".
- `src/browser/main.ts`: two lazy entries.
- `src/browser/members/voting-history.ts`: the parser is exported for reuse; its behaviour is unchanged.
- `scripts/generate-content-pages/cli.ts` and `index.ts`.
- `scripts/sitemap-xml/render/sitemap.ts` and `vite.config.js`: the `profiles` page set.
- All 14 locale files: the same 113 `profiles.*` keys in each. English and Swedish are written properly; the other 12 are drafts marked for review.
- Tests that list modules, page sets, sitemap entries, pages or access entries, in those entries only.
- `docs/features/epic-01-parliament-dashboards.md`: Profile foundation is marked approved. US-0106 stays 🚧 In progress.

## Key decisions

**From plan approval (the maintainer's five decisions):**
- Profiles go to the 349 members with `active_parliament = t` and the 24 ministers with `active = t`. Nobody is both.
- Members show "Days in the Riksdag".
- Roles come from `roles_json`, with total days and the note that dates are not in the data.
- The free figure is filled now.
- Swedish titles get text keys, falling back to their Swedish text.

**Real data:**
- 18 members are not in the risk summary, so their attendance shows "n/a" with the reason.
- 9 members sit for no party. They are shown with a neutral colour.

**Minister bills:** the board's 17 matches `total_propositions`, not `total_government_bills` (2). Per open point 4, the minister's free figure shows "n/a" with the reason `bills-unverified`. U11 settles which figure to use.

**Accepted at review:**
- The breadcrumb uses the hub name "Members".
- Committees use the short Committees names, and bodies with no key show their code.
- Labels say "this member", not the name.
- On the preview, the Votes tab finds no record, because the preview answers every members-file request with "not found".

**Subscriber part before U11 and U12:** subscribers see the basics, the free figure and, for members, the Votes tab. The figure sections stay hidden until the person figure files exist.

## Build

- **Pages:** "Wrote 373 profile pages (349 members, 24 ministers)".
- **Generator step:** 1.19 s.
- **Full `npm run build`:** 397 s, inside the 90-minute timeout (NFR6).

## Tests

- **TDD:** every Red step failed first (Steps 2, 5, 6, 8, 9 and 12).
- **Unit Vitest files and other affected tests:** green. The unit command and the sitemap, CLI, page-set, frame and voting-history tests ran 13 files, 138 tests. The gate, access, i18n, style and conformance tests also passed.
- **Static checks:** tsc (browser and scripts), ESLint, HTMLHint on two pages and `npm run check:interface-text` are clean.
- **Cypress:** `cypress/e2e/profiles.cy.js` passed 11 of 11 on the preview.
- **Unit checkpoint:** from U2 on, it runs only the unit's new and edited test files (the maintainer's hard rule of 2026-12-09).

## Tests written or changed but not run here

- **The full suite:** not run. By the maintainer's hard rule it runs once, at the end of the intent.
- **Other Cypress specs:** not run. They run in CI and in the final full run.

## Deviations

- **Files outside the plan's file table:** `gate.ts` (the locked panel), `voting-history.ts` (the parser export), the test fixtures, and the frame-page-set and cli-runners test entries. Each was needed for the plan's own steps.
- **One forbidden command:** the developer ran one `sed -i` on a test file. It was an identity replacement and changed nothing.
