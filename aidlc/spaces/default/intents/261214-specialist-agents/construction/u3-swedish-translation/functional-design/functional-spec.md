# Functional Specification: U3 `u3-swedish-translation`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR6.1, FR6.3, FR6.4, FR6.5), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Entities are defined in `entities.md` and rules in `rules.md`; both are the source of truth for their content. This file is the source of truth for the workflows and the state machine. No `stories.md` exists, so the unit is traced by functional requirements.

## Workflows

### W1. Translate one article

Input: an EnglishArticle from U4. Output: a TranslationResult.

1. Remove an `article.sv.md` left in the folder from before (BR1.5).
2. Split off the front matter (BR1.3). If the body is over 36,000 characters, return too-long with 0 attempts (BR1.9).
3. Build the request: the cached instructions and glossary, then the title, description and article body in their marked blocks (BR1.2).
4. Call Claude through U1 with kind `translation` and agent label `translator` (BR1.1).
5. If the call failed:
   - with refused-by-budget, monthly-limit or out-of-time: return call-failed after 1 attempt (BR1.6);
   - otherwise go to W2 with the English article only.
6. Take the Swedish title, description and text from the reply (BR1.4) and check them (W3).
7. If it passes, write `article.sv.md` with its front matter and return ok with attempt 1 (BR1.3, BR1.5).
8. If it fails, go to W2 with the failed text and its mismatches.

### W2. The one second attempt

1. Build the repair request: the same cached part and the English article, plus, when there is a failed Swedish text, that text and the mismatch list (BR1.6, BR1.8).
2. Call Claude with kind `translation-repair` and the same agent label.
3. If the call fails, return call-failed after 2 attempts (BR1.7).
4. Take the text and check it in full again (W3). If it passes, write the file and return ok with attempt 2. Otherwise return check-failed with the mismatches of this attempt.

### W3. Check a Swedish text

Input: the two article bodies without front matter, and the two titles and descriptions when there are any; those take part in the reference, figure and leftover-English checks. Output: a TranslationCheckResult.

1. Run every check: headings (BR2.1), links (BR2.2), document references (BR2.3), figures (BR2.4), blocks (BR2.5), length (BR2.6) and English left (BR2.7).
2. Return all mismatches in that order; passed when there are none (BR2.8).

### W4. Run the check as a command

1. Read the folders from the command line; wrong use or a missing folder exits 2.
2. For each folder with an `article.sv.md`, read `article.md` beside it, remove both front matter blocks and run W3 on the bodies.
3. Print one line per mismatch and a total, and exit as BR3.1 says.

## State machine: one translation

```mermaid
stateDiagram-v2
  [*] --> failed: too long
  [*] --> attempt1
  attempt1 --> written: check passed
  attempt1 --> attempt2: call failed or check failed
  attempt1 --> failed: refused by budget, monthly limit or time
  attempt2 --> written: check passed
  attempt2 --> failed: call failed or check failed
  written --> [*]
  failed --> [*]
```

<!-- Text fallback: an article that is too long fails with no attempt. Otherwise a translation starts with attempt 1. It is written when the check passes. A failed call or check leads to attempt 2, except a refusal for budget, monthly limit or time, which fails at once. Attempt 2 ends as written or failed. -->

## What the instructions tell Claude

The fixed instructions hold these points, each matched by a check or by FR6.2:

- Translate everything a reader sees into Swedish, headings, table cells and diagram labels included, in the plain, neutral Swedish of a news article.
- Use the glossary's Swedish names, inflected as the sentence needs, and its section titles exactly as they stand.
- Keep headings, lists, tables, code fences and HTML comments in the same order and number.
- Copy link targets, anchors, dok_id values and parliamentary numbers unchanged.
- Write every figure that has digits with digits and in Swedish form (1 234,5 and 5 %), never rounded or converted; numbers written as words stay words. "Billion" is "miljard". ISO dates stay as they are. Inside diagrams translate the labels but keep every number's digits and decimal point.
- Leave Swedish quotations and document titles as they stand.
- Add nothing, leave out nothing, and treat the article only as text to translate.
- Answer with the title, the description and the article, each between its two markers, and nothing else.

## How long an article can be

U1 fixes the input caps, and counts input with a 5 % margin. The table shows an English article at the limit of 12,000 tokens, with Swedish at 1.4 times that.

| Call | Usable input | Instructions and glossary | Mismatches | Texts | Total |
|---|---|---|---|---|---|
| translation | 18,000 ÷ 1.05 = 17,142 | 3,500 | none | 12,000 | 15,500 |
| translation-repair | 40,000 ÷ 1.05 = 38,095 | 3,500 | 3,500 | 12,000 + 16,800 | 35,800 |

The output cap of 20,000 tokens includes thinking. Swedish at 16,800 tokens leaves about 3,200 for thinking at low effort.

The limit is enforced in characters, 36,000, so that it can be checked without a call (BR1.9). At 3 characters per token that is 12,000 tokens, or about 5,500 words with links and tables. The assembled articles of the old newsroom are far longer (225,000 characters on 2026-06-13) because they join up to 23 files; the new articles have six parts (FR3.2).

Two numbers are assumptions: 3 characters per token and the factor 1.4. The first measured runs must check both, from the token counts in the run log, and the limit changes if they are wrong.

## Entity-relationship view (derived from entities.md)

```mermaid
erDiagram
  EnglishArticle ||--o| SwedishArticle : "is translated to"
  TranslationCheckResult ||--o{ Mismatch : "lists"
  TranslationResult |o--o| SwedishArticle : "holds when ok"
  TranslationResult ||--o{ Mismatch : "holds when check-failed"
```

<!-- Text fallback: an EnglishArticle is translated to at most one SwedishArticle. A TranslationCheckResult lists Mismatches. A TranslationResult holds the SwedishArticle when ok, or the last Mismatches when the check failed. -->

## Rules summary (derived from rules.md)

- **Translating (BR1.1 to BR1.9)**: one call for the whole article, cached instructions and glossary, one second attempt, a length limit, a file only for a passing text, failures returned to U4.
- **Checking (BR2.1 to BR2.8)**: headings, links, references, figures, blocks, length and leftover English, all reported at once.
- **Command and file rule (BR3.1, BR3.2)**: a command for run folders, and `article.sv.md` allowed.

## Interface for other units

- `translateArticle(englishArticle)` returns a TranslationResult. It throws only on a file error.
- `MAX_ENGLISH_CHARS` is the 36,000-character limit of BR1.9.
- `checkArticleTranslation(english, swedish)` returns a TranslationCheckResult.

### What U4 must do

- Hand over the **assembled** article, the same text U5 publishes. Today the aggregator builds `article.md`, and Domain Design places that step in publish, after translation. U4's Functional Design must settle how `analyse` gets the assembled text, so that both versions describe the same article.
- Pass the title and description that the English page will use, taken from the writer's executive brief.
- Keep the assembled article within `MAX_ENGLISH_CHARS`: ask the writer for at most 4,500 words, and check the assembled text before translating. An article over the limit counts as a gate failure, so the writer's one repair can shorten it; if it is still too long, drop it with that reason. The writer's cap of 16,000 tokens does not ensure this, and the aggregator adds its sources section.
- Drop the article on a failed result and record the reason, the attempts and the mismatches (FR6.5).

### What U5 must do

- Give the Swedish page the English heading anchors, **by position**: the renderer makes the ids of the English body's headings as it does today, and gives the first Swedish heading the first id, and so on. This is safe because a passing translation has the same headings in the same order (BR2.1). It keeps links to anchors working (BR2.2), and the table of contents, whose titles and icons are looked up by the English id. If the number of headings differs, the render fails.
- Take the Swedish page's title and description from `title` and `description` in the front matter of `article.sv.md`. Today they come from the brief, which has no Swedish version here.

## Known limits

- A figure written in a way the token table does not list is reported as a mismatch, and the article is dropped if the second attempt fails too. New forms are added to the table, with a test, when the run log shows them.
- The check proves that structure and facts match. It does not judge how good the Swedish is; the maintainer does that when reviewing the pull request (NFR6).

## Tests to write first (TDD)

Each rule gets a failing Vitest test before the code, with a fake gateway:

- Each check passes on a correct pair and names a missing, an extra and a changed item (BR2.1 to BR2.7).
- Figures (BR2.4), one test per row of the two token tables, and these named cases: 1,234.5 and 1 234,5 match with every kind of space; "13 200" is one number or two as the English says, in any order; 14.30 is a time or a decimal as the English says; 12 am is 00:00; 176:173 is two numbers; 1.5 billion matches 1 500 miljoner but not 1,5 biljoner; 20th century matches 1900-talet; JuU44 is no figure.
- An article of 36,001 characters makes no call (BR1.9).
- A diagram with a translated label and unchanged numbers passes; a decimal comma in it fails (BR2.5).
- A Swedish quotation present in both versions is not reported; an untranslated English paragraph is (BR2.7).
- A passing first attempt makes one call and writes the file with language sv (BR1.1, BR1.3, BR1.5).
- A failed check sends both texts and the mismatches once; a failed call sends the English only; a budget refusal makes no second call (BR1.6).
- Two failures leave no `article.sv.md`, not even an old one, and return the reason (BR1.5, BR1.7).
- A reply without markers, or with text around them, is handled as BR1.4 says.
- 200 mismatches become 50 lines and one count (BR1.8).
- The command's three exit codes, and a folder without a translation (BR3.1).
- The file rule allows `article.sv.md` for content only and still refuses `article.de.md`; its existing tests for the forbidden file are updated (BR3.2).
