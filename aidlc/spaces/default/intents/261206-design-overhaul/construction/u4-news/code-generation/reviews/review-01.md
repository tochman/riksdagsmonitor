## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T14:01:37Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-design-overhaul/construction/u4-news/code-generation/code-summary.md > Open items (Learn lessons out of step) | The Learn lesson pages are committed with the old vote markup, while the shared vote renderer now emits `rm-table rm-vote-table` with `td[data-label]`. Until a prebuild runs, the committed lessons and the renderer disagree. The summary hands this to "U7 or Build and Test", but no passed contract or plan step names an owner. | Name the owner (U7 or Build and Test) in a verifiable place, or regenerate the lessons in this unit. Approve only if the person accepts the lessons being stale in the interim. | New |
| R-02 | Minor | news/*.html (486 regenerated articles), e.g. news/2026-04-19-month-ahead-en.html: `og:updated_time`, `article:modified_time`, JSON-LD `dateModified` | The regeneration moved the modified time of every article from 2026-12-07T11:03Z to 13:43Z, although the baseline test shows the visible text is unchanged. This is about 486 files of diff noise, and it tells search engines the content changed. | Accept, since the prebuild stamps this by design, or restore the old stamps before merge so the diff holds only the markup change. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-design-overhaul/construction/u4-news/code-generation/code-summary.md > Files (`article.ts`: "all emoji are removed") vs news/2026-04-19-month-ahead-en.html | The TOC summary still renders `<span class="rm-toc-summary-icon" aria-hidden="true">📑</span>`. The claim that all article emoji are removed is not true for the table of contents. | Remove the TOC emoji, or reword the claim and record that it is intentional. | New |
| R-04 | Minor | tests/public-pages/news-baseline.json > generatedArticles | The baseline holds one combined hash (`combinedSha256`) and the baseline commit, not 486 entries. A failure shows that something changed, not which page. The per-page hashes can be recomputed from git with `news-visible-text.ts`. | Accept. Optionally have the test print the per-page diff on a mismatch. | New |
| R-05 | Minor | tests/public-pages/article-votes.test.ts; scripts/render-lib/article-related.ts; Q&A deviations 2, 3, 4 and 5 | The deviations are real and verified. One `sed -i` was used against the brief. `article-related.ts` is a change of one `data-testid` and is not in the plan. Extra prebuild steps were run on the news pages. Two selectors were changed during Red. All are disclosed and low risk. All 23 source paths in the manifest relate to the unit. | Accept. Make sure the plan or summary record the added file and the extra prebuild steps, so the next regeneration does the same. | New |
| R-06 | Minor | cypress/e2e/news-direction-a.cy.js; cypress/fixtures/news-vote-section.html | No real article carries `votes:`, so the vote table is checked only against injected fixture output. A Vitest parity test keeps the fixture equal to the renderer output. This is reasonable, but nothing covers a real article page with votes. | Accept. Add a real-article check when the first article names `votes:`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Unit test command (`npx vitest run tests/public-pages/article-layout.test.ts ... tests/design-foundation/normalize-older-news.test.ts`) | PASS: 16 files, 219 tests passed | Matches the builder's claim of 219 passed in 16 files. |
| Verification command (`npx vitest run tests/design-foundation tests/public-pages`) | PASS: 40 files, 341 tests passed | The recorded verification command is green. |
| Source manifest check | 509 paths: 23 non-news source paths, all in scope, plus the news pages | No unrelated path is claimed. |
| Sampled diff (news/2026-04-19-month-ahead-en.html, `article-related.ts`) | The markup change matches the plan: one column, plain trust badges, no eyebrow. Only the modified-time stamps differ otherwise. | Consistent with the summary, apart from the TOC emoji. |

### Summary

The unit is implemented as planned. Both test commands pass: 219 tests for the unit and 341 for the verification command. The deviations are disclosed and low risk. The person should weigh two points before approving: who regenerates the stale Learn lessons, and the churn in modified-time stamps across 486 articles.
