# Code Generation Plan: U4 u4-public-pages

## Summary

- Builds: the Direction A homepage (headline, hemicycle with seat list, this week in the chamber, search, how a bill becomes law, subscription band), the restyled news list with counts in its empty state, the article layout with party votes and a related-dashboard link, the language note on articles, the long-text pages and a new privacy page, an open-data page, and Learn with five lessons in English and Swedish.
- Touches: `index.html`, `scripts/generate-homepage/`, `scripts/generate-news-indexes/template/`, `scripts/render-lib/article.ts`, `scripts/political-intelligence/render/`, `scripts/sitemap-html/render/`, `scripts/generate-content-pages/` (privacy, open data), `scripts/generate-learn/`, `content/learn/`, `src/browser/home/`, `src/browser/news/`, locales, `vite.config.js`, `package.json`, the sitemap and Lighthouse lists.
- Tests: about 60 Vitest tests in `tests/public-pages/` plus two Cypress specs, `cypress/e2e/click-paths.cy.js` and `cypress/e2e/public-pages.cy.js`, with updates to the existing homepage, news and dashboard-integrity tests.

**Unit:** U4 `u4-public-pages` (ui). Components: HomePage, NewsCatalogue, ContentPages, LearnSection (`unit-of-work.md`, `components.md`).

**Stories and what this unit delivers of them:**
- US2.1 this week: AC2.1.1, AC2.1.2, AC2.1.3.
- US2.2 seats: AC2.2.1, AC2.2.2, AC2.2.3.
- US2.3 article in two clicks: AC2.3.1, AC2.3.2.
- US2.4 data in three clicks: AC2.4.1 (the search box and the open-data path). AC2.4.2 and AC2.4.3 are met by U3's matcher and shown here.
- US2.5 lesson in two clicks: AC2.5.1.
- US3.1 news list: AC3.1.1, AC3.1.2, AC3.1.3.
- US3.2 other languages: AC3.2.1, AC3.2.2, AC3.2.3.
- US3.3 party votes: AC3.3.1, AC3.3.2.
- US6.1 long pages: AC6.1.1.
- US8.10 privacy: AC8.10.1. AC8.10.2 to AC8.10.4 belong to U1 and U8.
- US8.9: AC8.9.1 for the news, article, homepage and open-data pages (no page in this unit asks for a sign-in).
- US9.1, US9.2, US9.3 Learn: all ACs.
- US1.7: AC1.7.1 (Lighthouse on mobile) for this unit's page types; AC1.7.2 and AC1.7.3 on these pages.

**Change class:** Normal (Hack23 `Change_Management.md`). It rebuilds public pages, adds pages and one dev-time tool run, and edits `lighthouse-ci.yml` (URL list only). It touches no `.github/agents/*`, `copilot-mcp*.json` or `copilot-setup-steps.yml`. It needs human review and a DCO sign-off.

## Approach

### HomePage

- **Generated, no longer hand-maintained.** A new `scripts/generate-homepage/` writes the `<main>` of `index.html` at build time between two markers, keeping the head and the frame that the existing passes own. It runs in `prebuild` after `generate-news-indexes` and `build-search-index`, before `normalize-static-html-chrome`.
- **Order of sections (AC2.1.1, components.md):**
  1. the headline "What Sweden's parliament decided this week" with a one-line explanation;
  2. the hemicycle and seat list;
  3. a tinted band with "This week in the chamber" and "Check the record" (search plus links to dashboards and open data);
  4. "How a bill becomes law" in four steps, each linking to its lesson;
  5. the dark subscription band, "Start a subscription" (€9 a month), linking to `subscribe/` (built by U6).

  Section headings never name an audience (AC2.3.2).
- **Hemicycle** (`scripts/generate-homepage/hemicycle.ts`, pure): seats per party come from `cia-data/view_riksdagen_party_summary_sample.csv` (`currently_active_members`).
  - It draws 349 seats in nine rows as an inline SVG with `role="img"` and an `aria-label` summarising the split (AC2.2.2).
  - The seat list repeats every party's number as text (AC2.2.1).
  - Independents (`-`) are listed as "Independent". Any shortfall from 349 is drawn as grey seats and listed as "Vacant" (AC2.2.3).
  - Party colours come from `src/browser/shared/theme.ts`; parties with no seats are left out.
  - No script is needed in the browser.
- **This week in the chamber:** the newest articles in the "Decisions and votes" kind from the last seven days, in the page's content language (Swedish for `sv`, English otherwise). Each item links to its article (AC2.1.2).
  - With none in the last seven days, the list says "The chamber has no decisions this week" and shows the three most recent instead (AC2.1.3). The newsroom is paused, so today this is what readers will see.
  - The generator writes both the English and the Swedish list; `src/browser/home/` shows the one for the page language.
- **Search** (`src/browser/home/search.ts`): a labelled search form.
  - `data/search-index.json` is fetched on the first focus or submit, never on page load, as the U3 review asked. The query runs through U3's `matchQuery`, and results are listed per kind (members, votes, documents) as links (AC2.4.2).
  - With no match, it says that nothing matched and shows U3's `SEARCH_FALLBACK_LINKS` to the dashboards and open data (AC2.4.3).
  - A failed fetch shows "Search is unavailable right now" with the same links, and logs a warning.
  - `postbuild` copies `data/search-index.json` into `dist/data/`.
- **Open data path (AC2.4.1):** "Download the data as CSV" links to a new `open-data/index.html` that lists every published CSV under `cia-data/` with a direct download link. Homepage → Open data → CSV is two clicks. The footer's Open data link points there too, replacing the API docs link.
- **Interface text:** homepage labels live in `home.*` keys in all 14 locales. English and Swedish are written for the site; the other 12 are AI drafts. The keys join `i18n/text-rules.json`, so the sentence-case and jargon checks cover them.
- **Removed:** the countdown, the stats strip, the coalition loader, the nine dashboard tiles, the capability, data-source and integration sections, and the AI newsroom and political-intelligence calls to action. Dashboards are one click away in the menu.
  - The tests that assert those sections (`tests/dashboard-csv-integrity.test.js` L250–256 and L312–334, `tests/dashboard-pages.test.js` L274–299) move to the dashboard hub `dashboard/index.html`, which already links every dashboard. They are rewritten in the Red step, not deleted.
  - `update-stats-from-cia.ts` and `bake-stats-html.ts` stop targeting `index.html`; their own tests are updated.

### NewsCatalogue

- **News list:** `scripts/generate-news-indexes/template/` is restyled to the Direction A layout: a filter column (search, kind checkboxes with counts, language select with counts) beside a dated ordered list with "Show 20 more". It still builds from the article files and keeps its client runtime.
  - **Kinds (AC3.1.2):** the existing four coarse types, under plain labels in `news.*` keys: "Week ahead" (prospective), "Decisions and votes" (retrospective), "Analysis", "Breaking". The topic filter and sort select are kept but folded under "More filters".
  - **Each item (AC3.1.1):** the date, the kind, the headline and the one-line summary (the existing excerpt). Newest first.
  - **No match (AC3.1.3):** the list says nothing matched and offers a "Clear search" button (the existing `#clear-filters-btn`, relabelled and moved into the empty result).
  - **Other 12 languages (AC3.2.1, AC3.2.2):** the existing empty state stays, and its links now carry the article counts, for example "English articles (519)".
  - The hooks `.article-card`, `#no-articles` and the `?lang=` links stay, so `news-page.cy.js` keeps working. The unused `template/language-notice.ts` is deleted.
- **Article layout** (`scripts/render-lib/article.ts`), on the `rm-page--article` column width, in this order (AC3.3.1): the headline; the date and kind; the summary; the body (the existing lead, contents list and sections); "How each party voted"; "Related dashboard". The sources and methods notes come after.
  - **How each party voted:** the renderer reads an optional `votes:` list of vote ids in the article's front matter.
    - It looks the votes up in `view_riksdagen_committee_ballot_decision_party_summary.csv` through U3's `parseBallotPartyRows` and `groupPartyRowsByVote`. U3's `BallotPartyRecord` gains `partyAbstainVotes`, which the CSV has.
    - For each party it renders yes, no and abstain counts as text in a table, with bars marked `aria-hidden` (AC3.3.2), plus the vote title, the date and the result.
    - An unknown vote id fails the build, naming the article and the id.
  - **Related dashboard:** an optional `dashboard:` front-matter key; otherwise a default per article kind (decisions and votes → parties, committee reports → committees, otherwise the hub).
  - **Articles without votes:** the section is left out. Today no article front matter lists votes and the newsroom is paused, so the section first appears when articles name their votes (see Assumptions).
- **Language note (AC3.2.3):** `src/browser/news/article-language.ts` runs on article pages. When the resolved interface language differs from the article's `lang`, it shows a note in the interface language, for example "This article is in English", from `news.articleLanguageNote.*` keys. The frame stays in the interface language and the article text stays as written.

### ContentPages

- **Long-text layout (AC6.1.1):** the political-intelligence and sitemap renderers drop their inline `max-width` styles and use `.rm-page--long-text` from `styles/foundation/layout.css`, with a heading, the existing contents list restyled as `nav.rm-toc` with links to each section, and sections no wider than `--rm-measure`.
- **Privacy page (AC8.10.1):** a new `scripts/generate-content-pages/` writes `privacy.html` (English) and `privacy_sv.html` (Swedish) on the long-text layout. It says:
  - what the site keeps: the email address, the plan, the subscription status and saved searches;
  - why it keeps each one;
  - how long: until the account is deleted, with the 30-day session lifetime and the processor list (Supabase, Stripe, Resend).
  - It links to the account page for download and deletion (built by U8).
- **Open data page:** the same generator writes `open-data/index.html`, a translated page in the 14 languages, listing each CSV with its title, size and download link.
- **Footer:** adds a Privacy link in `scripts/render-lib/chrome/footer.ts` and `frame.footer.privacy` keys. Open data points to `open-data/index.html`. The Accessibility link stays on `CONTRIBUTING.md` (open question carried from U2).

### LearnSection

- **Content as data, not Markdown:** `content/learn/en.json` and `content/learn/sv.json` each hold five lessons, as `{ number, slug, title, summary, readingMinutes, body: [blocks], votes: [voteId], links: [{href,label}], discussionQuestions: [] }`. They are AI-written drafts for the maintainer to approve.
  - Lesson 1: who the 349 members are.
  - Lesson 2: how a bill becomes law.
  - Lesson 3: what a committee does.
  - Lesson 4: how a government is formed.
  - Lesson 5: reading the data yourself.
- **Generator:** `scripts/generate-learn/` writes:
  - `learn/index.html`, a translated page in the 14 languages. For `en` and `sv` it shows the numbered list with title, one-line summary and reading time (AC9.1.1, AC9.1.2). For the other 12 it shows an empty state in the interface language, linking to the English and Swedish lessons (AC9.3.1).
  - `learn/<n>-<slug>-en.html` and `-sv.html` lesson pages on the article column, each ending with "Questions to discuss" (AC9.2.2).
- **Real votes this term (AC9.2.1):** every lesson's `votes` must name a vote in the ballot CSV whose date falls in the current term (U3's `termFor`). Each vote is shown with its party counts and linked to a dashboard or article. The generator fails the build when a lesson has no such vote. Because the CIA export holds few recent votes, Step 7 checks which ones exist before the lessons are written.
- **How a bill becomes law** on the homepage links its four steps to lessons 2, 3 and 4, and "Learn" is in the menu (AC2.5.1: homepage → lesson is one click).

### Build, pages and checks

- **Pages:**
  - `vite.config.js` gets a static page set for `learn/`, `open-data/` and `privacy*.html`, loading `/src/browser/i18n-entry.ts`.
  - `learn/index.html` and `open-data/index.html` join `UI_PAGES` in `scripts/i18n-static-pages.ts`. `privacy*.html` and the lesson pages join `contentPages()`.
  - `index.html` loads `src/browser/home/` from `main.ts`.
  - `scripts/sitemap-xml/render/sitemap.ts` adds the new pages.
- **Lighthouse (AC1.7.1):** `lighthouse-ci.yml` audits `/`, `/news/`, one article, `/learn/` and `/privacy.html`, replacing the deleted `index_sv.html`. That is a URL list change only, with no new action. Step 18 runs Lighthouse locally on mobile against `vite preview` for the same five pages with `npx --yes lighthouse@12` and records the scores and the `budget.json` result.

## Files

New:
- `scripts/generate-homepage/` (`hemicycle.ts`, `seats.ts`, `this-week.ts`, `sections.ts`, `render.ts`, `cli.ts`, `index.ts`) and the shim `scripts/generate-homepage.ts`
- `scripts/generate-content-pages/` (`privacy.ts`, `open-data.ts`, `cli.ts`, `index.ts`) and the shim `scripts/generate-content-pages.ts`
- `scripts/generate-learn/` (`lessons.ts`, `validate.ts`, `render-index.ts`, `render-lesson.ts`, `cli.ts`, `index.ts`) and the shim `scripts/generate-learn.ts`
- `content/learn/en.json`, `content/learn/sv.json`
- `src/browser/home/` (`index.ts`, `search.ts`, `this-week.ts`), `src/browser/news/article-language.ts`
- `styles/foundation/pages.css` (homepage bands, hemicycle, news list, article votes, Learn list, all from `--rm-*` tokens)
- Tests in `tests/public-pages/`:
  - homepage: `hemicycle.test.ts`, `seats.test.ts`, `this-week.test.ts`, `homepage-render.test.ts`, `home-search.test.ts`;
  - news and articles: `news-list.test.ts`, `article-votes.test.ts`, `article-layout.test.ts`, `article-language.test.ts`;
  - other pages: `long-text-pages.test.ts`, `privacy.test.ts`, `open-data.test.ts`;
  - Learn: `learn-content.test.ts`, `learn-render.test.ts`.
- Fixtures in `tests/fixtures/public-pages/`
- `cypress/e2e/click-paths.cy.js`, `cypress/e2e/public-pages.cy.js`

Changed:
- `index.html` (the `<main>` becomes generated between markers); `src/browser/main.ts` (starts `home/`, drops the coalition loader on the homepage)
- `scripts/generate-news-indexes/template/` (`index.ts`, `hero.ts`, `filters.ts`, `article-grid.ts`, `client-script-runtime/rendering.ts`); `template/language-notice.ts` deleted
- `scripts/render-lib/article.ts` (order, votes, dashboard link), `scripts/render-articles.ts` (passes ballot data); `src/browser/shared/analytics/records.ts` (`partyAbstainVotes`)
- `scripts/political-intelligence/render/page.ts`, `render/style.ts`; `scripts/sitemap-html/render/page.ts`
- `scripts/render-lib/chrome/footer.ts` and `frame-text.ts` (Privacy, Open data)
- `src/browser/i18n/locales/*.json` (14 files: `home.*`, `news.*` additions, `learn.*`, `openData.*`, `frame.footer.privacy`); `i18n/text-rules.json`
- `scripts/i18n-static-pages.ts`, `scripts/sitemap-xml/render/sitemap.ts`, `vite.config.js`, `package.json` (prebuild steps `generate-homepage`, `generate-content-pages`, `generate-learn`; `postbuild` copies `data/search-index.json`), `.github/workflows/lighthouse-ci.yml` (URL list)
- `scripts/update-stats-from-cia.ts`, `scripts/bake-stats-html.ts` (stop targeting the homepage)
- Existing tests updated in their Red steps: `tests/dashboard-csv-integrity.test.js`, `tests/dashboard-pages.test.js`, `tests/generate-news-indexes/**`, `tests/render-lib*.test.ts`, `tests/generate-political-intelligence.test.ts`, `tests/generate-sitemap-html.test.ts`, `tests/design-foundation/footer.test.ts`, `tests/analytics/records.test.ts`, the stats tests, `cypress/e2e/homepage.cy.js`, `cypress/e2e/frame.cy.js` (Privacy in the footer list)

## Steps

- [x] **Step 1** Project structure and configuration: the empty generator folders, shims, browser modules and content files; `package.json` prebuild and postbuild entries; the `vite.config.js` page set; the `UI_PAGES` and `contentPages()` entries. (all)
- [x] **Step 2** Verify the test runner and record the exact unit-scoped command from `unit-test-instructions.md`; it runs with zero matching tests before Step 3. (all)
- [x] **Step 3** Data model, Red: `seats.test.ts`, `hemicycle.test.ts`, `learn-content.test.ts`, and the `records.test.ts` addition.
  - Seats: party rows give each party's seats; independents are listed; seats short of 349 come out as vacant; the total is always 349 (AC2.2.3).
  - Hemicycle: it draws exactly 349 seats in party order, plus grey vacant seats. The `aria-label` names every party with its count. A party with zero seats is left out (AC2.2.1, AC2.2.2).
  - Lessons: both files have five numbered lessons with the five required titles, a summary, reading minutes, at least one vote and at least one discussion question. A lesson with no vote, or with a vote outside the current term, is rejected with the lesson named (AC9.1.1, AC9.1.2, AC9.2.1, AC9.2.2).
  - Ballot records carry `partyAbstainVotes`.

  Record the failing output. (US2.2, US9.1, US9.2, US3.3)
- [x] **Step 4** Data model, Green.
- [x] **Step 5** Data model, Refactor while green.
- [x] **Step 6** Data access, Red: `this-week.test.ts`, `article-votes.test.ts`, `open-data.test.ts`.
  - This week: decision articles from the last seven days, newest first; an empty week gives the "no decisions this week" flag plus the three most recent; English and Swedish lists are separate (AC2.1.1, AC2.1.3).
  - Article votes: front-matter vote ids resolve to per-party yes, no and abstain counts with the title, date and result; an unknown id throws, naming the article and the id; no `votes:` key gives no section (AC3.3.2).
  - Open data: every CSV under `cia-data/` is listed with its title, size and link; a missing folder fails with the path named (AC2.4.1).

  Record the failing output. (US2.1, US3.3, US2.4)
- [x] **Step 7** Data access, Green. Before writing the lessons, list the ballot CSV's votes in the current term and pick real ones for each lesson; record the vote ids chosen.
- [x] **Step 8** Data access, Refactor while green.
- [x] **Step 9** Business logic, Red: `homepage-render.test.ts`, `news-list.test.ts`, `article-layout.test.ts`, `long-text-pages.test.ts`, `privacy.test.ts`, `learn-render.test.ts`, plus the updated existing tests.
  - Homepage: the sections come in the agreed order, with one `h1`, an `h2` per section and an `h3` per step. No heading names an audience. Every "This week" item links to its article. The four steps link to lessons. The subscription band links to `subscribe/` (AC2.1.1, AC2.1.2, AC2.3.2, AC2.5.1).
  - News list: items show the date, kind, headline and summary, newest first. Kind checkboxes carry counts. The empty state links carry the English and Swedish counts. The no-match state has "Clear search" (AC3.1.1–AC3.1.3, AC3.2.1, AC3.2.2).
  - Article: the parts come in order: headline, date and kind, summary, body, party votes, related dashboard. The vote table gives counts as text. The dashboard default follows the kind (AC3.3.1, AC3.3.2).
  - Long pages: political intelligence and the sitemap have an `h1`, a `nav.rm-toc` linking every section id, and the long-text class, with no inline `max-width` (AC6.1.1).
  - Privacy: it names the email address, plan, status and saved searches, says why and for how long, and the footer links to it (AC8.10.1).
  - Learn: the index has five numbered lessons for `en` and `sv`, plus an empty state with links for the other languages. Each lesson page shows its real vote with a link and ends with discussion questions (AC9.1.1, AC9.2.1, AC9.2.2, AC9.3.1).
  - Existing homepage assertions move to the dashboard hub.

  Record the failing output.
- [x] **Step 10** Business logic, Green, including writing the five lessons in English and Swedish and the privacy text.
- [x] **Step 11** Business logic, Refactor while green.
- [x] **Step 12** API, Red: `home-search.test.ts`, `article-language.test.ts`.
  - Search: the index is not fetched on page load, is fetched once on first focus, and member, vote and document queries list the matching links (AC2.4.2). No match shows "nothing matched" with the dashboard and open-data links (AC2.4.3). A failed fetch shows the unavailable message with the same links and logs one warning.
  - Language note: an English article with an Arabic interface shows the Arabic note; a matching language shows none; an unknown language shows none (AC3.2.3).

  Record the failing output.
- [x] **Step 13** API, Green.
- [x] **Step 14** API, Refactor while green.
- [x] **Step 15** Frontend behaviour, Red: `cypress/e2e/click-paths.cy.js` and `cypress/e2e/public-pages.cy.js` against `vite preview`.
  - Click paths, each counted from the homepage including the click that opens the target:
    - the latest article in at most two clicks (AC2.3.1);
    - a CSV download in at most three clicks, through Open data, and a member found through search (AC2.4.1);
    - a lesson in at most two clicks, through Learn and through "How a bill becomes law" (AC2.5.1).
  - Pages: the homepage hemicycle and seat list are visible and add up to 349 (AC2.2.1, AC2.2.3). The news list in `sv` filters by kind (AC3.1.2). `?lang=ja` on the news list and on Learn shows the empty state with links (AC3.2.1, AC3.2.2, AC9.3.1). An English article with `?lang=ar` shows the Arabic note (AC3.2.3).
  - Layout: at 360 px there is no sideways scrolling on the homepage, news list, an article, Learn and privacy, and side panels stack below the content (AC1.7.2, AC1.7.3).
  - axe reports no violations on these pages.
  - Not signed in: every page here shows its full content (AC8.9.1).

  Record the failing output.
- [x] **Step 16** Frontend behaviour, Green: `styles/foundation/pages.css` and the browser modules wired in.
- [x] **Step 17** Frontend behaviour, Refactor while green.
- [x] **Step 18** Environment and build configuration:
  - Run `npm run prebuild` and `npm run build`, and confirm the new pages and the homepage in `dist/`.
  - Run Lighthouse on mobile (`npx --yes lighthouse@12 <url> --form-factor=mobile --only-categories=performance,accessibility --budget-path=budget.json`) on the five pages against `vite preview`, and record the scores and any budget overrun (AC1.7.1).
  - Run `npm run check:interface-text` (build mode).
  - Run both `tsc` configs, and `npx eslint` on this unit's script, browser and test paths.
- [x] **Step 19** Documentation and traceability: `@module` headers on every new module; extend `TRANSLATION_GUIDE.md` (Learn content files and who approves them) and `ARCHITECTURE.md` (the homepage, Learn and content-page generators in the prebuild); write `code-summary.md`, `source-manifest.json` and `traceability.json`.

## Story traceability

| Step | Stories |
|---|---|
| 1, 2 | all (setup) |
| 3–5 | US2.2 (AC2.2.1–AC2.2.3), US9.1 (AC9.1.1, AC9.1.2), US9.2 (AC9.2.1, AC9.2.2), US3.3 (data) |
| 6–8 | US2.1 (AC2.1.1, AC2.1.3), US3.3 (AC3.3.2), US2.4 (AC2.4.1) |
| 9–11 | US2.1 (AC2.1.2), US2.3 (AC2.3.2), US2.5, US3.1 (AC3.1.1–AC3.1.3), US3.2 (AC3.2.1, AC3.2.2), US3.3 (AC3.3.1), US6.1, US8.10 (AC8.10.1), US9.1–US9.3 |
| 12–14 | US2.4 (AC2.4.2, AC2.4.3), US3.2 (AC3.2.3) |
| 15–17 | US2.2–US2.5 click paths and seats, US3.1, US3.2, US9.3, US1.7 (AC1.7.2, AC1.7.3), US8.9 (AC8.9.1) |
| 18, 19 | US1.7 (AC1.7.1), all |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "bugfix",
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
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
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
  "input_sha256": "sha256:38b2b4bc870b124bb4b4eb3996038ea4590e45ca861d9d9aa11e746b4d7dc32c",
  "contract_sha256": "sha256:d308174cb9dd79d018fd809aa12a3ba277e80ce92cbc3f9c73e3036047adae67"
}
```

## Sources

- `unit-of-work.md` (U4: the homepage with hemicycle, this week, search entry and audience paths; the news list and article layout with empty states; the long-text and privacy pages; Learn with five lessons in English and Swedish; Cypress click paths), `unit-of-work-story-map.md` (14 stories), `components.md` (HomePage, NewsCatalogue, ContentPages, LearnSection; Article and Lesson entities), `stories.md` (US1.7, US2.1–US2.5, US3.1–US3.3, US6.1, US8.9, US8.10, US9.1–US9.3)
- `ideation/rough-mockups/wireframes.md` and `canvas/Main.dc.html`, `A-News.dc.html`, `A-Learn.dc.html`, `A-Home-Arabic.dc.html`: homepage order, click paths per audience, news filter column, numbered lesson list
- Workspace:
  - `index.html` (hand-maintained, 656 lines);
  - `scripts/generate-news-indexes/` (client-side list from the article files, existing empty state for the other languages);
  - `scripts/render-lib/article.ts` (no vote section, no dashboard link);
  - `cia-data/view_riksdagen_party_summary_sample.csv` (seats) and `view_riksdagen_committee_ballot_decision_party_summary.csv` (party votes, including abstentions);
  - `data/search-index.json` from U3 (not yet read in the browser or copied to `dist/`);
  - `lighthouse-ci.yml` (still audits the deleted `index_sv.html`);
  - `budget.json`.

## Assumptions & Open Questions

- [assumption] **The party-vote section shows only when an article names its votes** in a new `votes:` front-matter key. No existing article does, and the newsroom is paused, so no current article shows the section until the newsroom or an editor adds vote ids. Matching free-text vote tables in old articles is out of scope.
- [assumption] **"This week in the chamber" lists decision articles, not raw votes**, because AC2.1.2 opens an article. With the newsroom paused, the homepage will show the recess message and the three most recent until publishing restarts.
- [assumption] **A new open-data page** (`open-data/index.html`) gives the two-click CSV path. The footer's Open data link moves there from the API docs.
- [assumption] **The homepage shows English article headlines for the 12 interface languages without articles**, marked `lang="en"`. Swedish pages show Swedish headlines.
- [assumption] **Lessons and the privacy text are AI drafts in English and Swedish** for the maintainer to approve. They are kept as JSON data, not Markdown files, because the project forbids new Markdown files unless asked.
- [assumption] **The homepage sections removed by this unit are not lost.** The dashboard tiles live on in the dashboard hub, and the tests that asserted them move there. The stats strip and countdown are dropped.
- [assumption] **Lighthouse runs locally with `npx --yes lighthouse@12`**, a one-off download that is not added to `package.json`.
