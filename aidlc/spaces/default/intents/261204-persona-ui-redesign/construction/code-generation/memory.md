<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-05T07:22:00Z — [unit u3-parliament-analytics] Step 5 refactor kept to naming; `SESSION_START_MONTH_DAY` and `MINISTER_TITLE` became named constants, with the real role-code evidence in a comment. Minister roles match `/minist/i` plus `Statsråd`, because the export holds many titled ministers.
- 2026-12-05T07:30:00Z — [unit u3-parliament-analytics] Close votes are counted per vote (ballot plus concern), not per `ballot_id`; one ballot can hold two votes. With one concern per ballot the result is the same as the plan.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-05T07:25:00Z — [unit u3-parliament-analytics] `parseCSV`'s dynamic typing drops the leading zero from Riksdag person ids, which would break member links. Fixed locally in `records.ts` (restore one `0`, since ids vary in length) and driven by the Step 6 Red; the proper fix is a text-column option in the shared `parseCSV`, outside this plan.
- 2026-12-05T07:27:00Z — [unit u3-parliament-analytics] Step 4 left a tsc error in `parseRows` (generic narrowing) that vitest did not catch; fixed in the Step 8 refactor with an `isSkipped` type guard.
- 2026-12-05T07:40:00Z — [unit u3-parliament-analytics] Added `tests/analytics/index.test.ts` (not in the plan's file list) to cover "`index.ts` exports every figure and the matcher"; three hardening tests added after Green in Step 14 passed at once.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-05T07:29:00Z — [unit u3-parliament-analytics] Search result URLs point to `data.riksdagen.se` because the site has no member, vote or document pages yet; held in one constant (`RIKSDAGEN_URLS`) for U4 and U5 to replace.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-05T07:36:00Z — [unit u3-parliament-analytics] The real search index is about 1 MB (829 members, 48 votes, 2,701 documents), which works against keeping the homepage light; U4 should load it on first use of the search box, or documents need trimming.
- 2026-12-05T07:36:00Z — [unit u3-parliament-analytics] The CIA ballot export has only 48 ballots on or after 2018-09-24 (dense for 2002–2014), so current-term alignment, close votes and party attendance rest on little data; U5 should show the vote counts the results carry.
