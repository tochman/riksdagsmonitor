<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-05T07:22:00Z — [unit u3-parliament-analytics] Step 5 refactor kept to naming; `SESSION_START_MONTH_DAY` and `MINISTER_TITLE` became named constants, with the real role-code evidence in a comment. Minister roles match `/minist/i` plus `Statsråd`, because the export holds many titled ministers.
- 2026-12-05T07:30:00Z — [unit u3-parliament-analytics] Close votes are counted per vote (ballot plus concern), not per `ballot_id`; one ballot can hold two votes. With one concern per ballot the result is the same as the plan.
- 2026-12-05T09:50:00Z — [unit u2-design-foundation] "Every page type" in Step 18 was read as the generated and static pages the normaliser rewrites; the 558 hand-written news articles from Feb–Apr 2026 keep their legacy header (487 of 1,045 news pages carry the frame).
- 2026-12-05T12:40:00Z — [unit u4-public-pages] AC1.7.3 "panel below on phones" is met by putting the news filter panel after the list in the HTML, with CSS placing it beside the list from 600 px; reading and tab order are list first.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-05T07:25:00Z — [unit u3-parliament-analytics] `parseCSV`'s dynamic typing drops the leading zero from Riksdag person ids, which would break member links. Fixed locally in `records.ts` (restore one `0`, since ids vary in length) and driven by the Step 6 Red; the proper fix is a text-column option in the shared `parseCSV`, outside this plan.
- 2026-12-05T07:27:00Z — [unit u3-parliament-analytics] Step 4 left a tsc error in `parseRows` (generic narrowing) that vitest did not catch; fixed in the Step 8 refactor with an `isSkipped` type guard.
- 2026-12-05T07:40:00Z — [unit u3-parliament-analytics] Added `tests/analytics/index.test.ts` (not in the plan's file list) to cover "`index.ts` exports every figure and the matcher"; three hardening tests added after Green in Step 14 passed at once.
- 2026-12-05T09:40:00Z — [unit u2-design-foundation] `cypress-axe` not installed: its peer range stops at Cypress 15 and the project runs 16. A `checkFrameA11y` command injects `axe-core` from `node_modules` as an inline script, because the site's CSP allows inline scripts but not `eval`.
- 2026-12-05T09:45:00Z — [unit u2-design-foundation] Fonts copied to `public/fonts/` rather than `fonts/`; the frame starts from the three existing entries rather than a new Vite entry; a plain `{signedIn:false}` logs no warning (only failures and `{signedIn:false, error}` do); the footer language row and header tagline were removed.
- 2026-12-05T10:15:00Z — [unit u2-design-foundation] The prebuild re-rendered the news pages and dropped the 12 non-English/Swedish executive briefs still embedded in them since #2 (article content EN/SV only), accounting for most of the ~509k deleted lines.
- 2026-12-05T12:40:00Z — [unit u4-public-pages] Lighthouse 12 dropped `--budget-path`, so `budget.json` was compared by hand against the report numbers. The lesson votes come from the 2022–2026 term because the ballot export has nothing after 2025-02-26; the lesson check uses the newest vote's term and says so in the build output. `privacy.html` is listed as `monthly` in the sitemap, because yearly is not allowed.
- 2026-12-05T12:40:00Z — [unit u4-public-pages] The builder wrote some files through the shell (`sed -i`, `python3`, a heredoc), which the brief forbids; the final results come from clean reruns.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-05T07:29:00Z — [unit u3-parliament-analytics] Search result URLs point to `data.riksdagen.se` because the site has no member, vote or document pages yet; held in one constant (`RIKSDAGEN_URLS`) for U4 and U5 to replace.
- 2026-12-05T10:00:00Z — [unit u2-design-foundation] Frame selectors start with `:root` to outrank the old `styles.css` until U4 and U5 retire it; `transition: none` on the frame lost to an old global transition rule, so the axe test finishes running transitions before measuring instead.
- 2026-12-05T12:40:00Z — [unit u4-public-pages] The vote bars use theme colours instead of green and red: the counts are text, so colour carries no meaning, and the tokens test forbids raw colours in `pages.css`. The U2 contrast gaps are fixed on the homepage bands (field border 7.6:1; focus on the dark band uses the band text colour).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-05T07:36:00Z — [unit u3-parliament-analytics] The real search index is about 1 MB (829 members, 48 votes, 2,701 documents), which works against keeping the homepage light; U4 should load it on first use of the search box, or documents need trimming.
- 2026-12-05T07:36:00Z — [unit u3-parliament-analytics] The CIA ballot export has only 48 ballots on or after 2018-09-24 (dense for 2002–2014), so current-term alignment, close votes and party attendance rest on little data; U5 should show the vote counts the results carry.
- 2026-12-05T10:10:00Z — [unit u2-design-foundation] `render-lib/chrome` is excluded from coverage; should it be counted permanently? Also open: the footer Accessibility link target, and two light-mode contrast gaps for U4 (input border on the band 2.71:1, focus colour on the dark band 2.16:1).
- 2026-12-05T12:40:00Z — [unit u4-public-pages] The article page scores 85–93 on Lighthouse mobile performance against a target of 90 (style and layout on the large document); the news list document is 112 KiB against a 70 KiB budget and the article 71 KiB. Fix in U4 or carry forward? The CI Lighthouse action may not enforce budgets either if it runs Lighthouse 12.
- 2026-12-05T12:40:00Z — [unit u4-public-pages] When the first 2026–2030 vote arrives in the daily CIA refresh, the lesson check will fail the build until the five lessons are rewritten around new-term votes.
