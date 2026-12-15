# Tech Stack Decisions: U3 `u3-swedish-translation`

Upstream: `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`, `inception/requirements-analysis/requirements.md`, `construction/u3-swedish-translation/functional-design/functional-spec.md` and `rules.md`.

U3 adds no dependency.

## Decisions

| Area | Decision | Why | Alternatives rejected |
|---|---|---|---|
| Language and runtime | TypeScript (strict, ES modules with `.js` imports) on Node 26, under `scripts/newsroom/translate/`; the command is `scripts/validate-article-translations.ts`. | Same stack as U1 and U2. | None considered. |
| Claude calls | U1's `callClaude` with the kinds `translation` and `translation-repair`: Sonnet 5.5, effort `low`, limits from `scripts/newsroom/claude/limits.ts`. | Decided in requirements (FR6.1) and in U1; one way to the API. | A client of its own (bypasses the budget). |
| Reply format | Plain text between fixed markers, one pair each for title, description and article. | A long Markdown article needs no escaping this way, and a cut-off reply is recognised by its missing end marker. | Structured JSON output (a whole article as one escaped string). |
| Reading Markdown | Small line-based readers for headings, fences, tables, links and comments, in the style of the existing extractors. | The checks need counts and order, not a syntax tree, and work on broken replies too. | A full Markdown parser such as the renderer's remark pipeline (slower, and it normalises some of what should be compared). |
| Figures | A hand-written tokenizer that follows the two token tables of BR2.4. Values are held as integer digits plus a decimal exponent, so the arithmetic is exact. | JavaScript floating point would make equal amounts differ (1.1 billion against 1 100 miljoner). | `Intl.NumberFormat` (it formats but does not parse); a decimal library (a new dependency for a small need). |
| Matching ambiguous figures | Tokens with one reading are matched first; the rest are settled by a backtracking search with a fixed step limit. When the limit is reached, the figures are reported as a mismatch. | Gives the order-independent result of NFR7.2 in bounded time (NFR2.1). | Taking the first reading that fits (depends on order). |
| Reused code | `extractDokIds`, `findBannedEnglishPhrases`, `countWords`, the three translation dictionaries and `section-title-i18n`. | They exist and are tested; names match the site. | Copies of the lists. |
| Link extraction | A new extractor that counts targets, with relative paths and anchors. | The existing `extractUrls` finds only web addresses and drops repeats. | Changing `extractUrls` (the brief validator depends on it). |
| File checks | Hand-written type guards and string checks, as in U1 and U2. | No new dependency. | A schema library. |
| Tests | Vitest 5 under `tests/newsroom/translate/`, with a fake gateway; the ownership tests are extended where they are. | Team testing posture, and the approved unit check covers the folder. | Tests with recorded Claude replies (none exist before the first measured run). |

## Risks

- **Token estimate**: 3 characters per token and Swedish at 1.4 times the English are assumptions. If the first measured runs show `truncated` or `input-too-large`, the character limit of BR1.9 is lowered.
- **Translation quality at `low` effort**: if the run log shows many second attempts, raise the effort. The output limit includes thinking, so the 36,000-character limit has to be checked again at the same time.
