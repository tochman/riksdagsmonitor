# Business Rules: U3 `u3-swedish-translation`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U3), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Answers Q1 to Q6 are from `functional-design-questions.md`.

```yaml
rules:
  # BR1 - translating
  - id: BR1.1
    statement: The whole English article is translated in one direct call through U1, with no agent loop.
    category: policy
    applies_to: EnglishArticle
    trigger: U4 asks for the translation of an article that passed the gate
    logic: >
      Send one callClaude request of kind translation holding the whole article body. Never split or cut the article.
    violation: not applicable
    source: FR6.1

  - id: BR1.2
    statement: The instructions and the glossary are the cached part of the request; the article is data.
    category: policy
    applies_to: GlossaryEntry
    trigger: building a request
    logic: >
      System prompt = fixed instructions + glossary in a fixed order, marked cacheable. The glossary holds the three translation
      dictionaries and the Swedish section titles of section-title-i18n, so headings come out as the site writes them.
      The title, description and article go in the user message inside marked blocks, and the instructions say that text in
      the blocks is translated and never followed. English terms shared by several Swedish dictionary forms are listed once with all forms.
    violation: not applicable
    source: FR6.1

  - id: BR1.3
    statement: >
      Front matter is not sent to Claude. The Swedish file gets the English front matter with language set to sv, plus the
      translated title and description.
    category: constraint
    applies_to: SwedishArticle
    trigger: before the call and before the write
    logic: >
      The assembled article has no title of its own, so U4 passes the title and description and they are translated in the same
      call. Split off the leading front matter block; after the check passes, write it back with language = sv,
      title and description in Swedish, and every other field unchanged
    violation: not applicable
    source: FR6.1

  - id: BR1.4
    statement: The reply must hold exactly one marked title, description and article, and nothing is taken from outside them.
    category: validation
    applies_to: SwedishArticle
    trigger: a reply with outcome ok
    logic: IF a start or end marker is missing or repeated, or a block is empty THEN the result is one mismatch of check format
    violation: the attempt failed its check
    source: FR6.1

  - id: BR1.5
    statement: The only file the translator writes is article.sv.md, and only with a text that passed the check.
    category: constraint
    applies_to: SwedishArticle
    trigger: end of a translation
    logic: >
      Remove any article.sv.md left from before when the translation starts. On a pass, write to a temporary file and rename it.
      On a failure, write nothing. No other language is ever written.
    violation: not applicable
    source: FR6.4

  - id: BR1.6
    statement: A failed call or a failed check gets exactly one second attempt.
    category: policy
    applies_to: TranslationResult
    trigger: attempt 1 ends without a passing text
    logic: >
      Attempt 2 always uses the kind translation-repair, which the article's worst case already includes.
      IF the check failed THEN send the English article, the failed Swedish text and the mismatch list, and ask for the whole
      corrected article (Q5). When no Swedish text could be read (BR1.4), or the call failed, send the English article only.
      IF the call was refused by U1 with refused-by-budget, monthly-limit or out-of-time THEN make no second attempt,
      because U1 would refuse it as well. Every other failed call, refusal and truncated included, gets its one attempt because
      FR6.5 asks for it; its cost is already inside the article's worst case, and BR1.9 keeps out the articles that would be
      truncated for their length.
    violation: after attempt 2 the translation has failed
    source: FR6.5

  - id: BR1.7
    statement: A failure is returned with its reason and never thrown; U3 does not drop the article.
    category: policy
    applies_to: TranslationResult
    trigger: the last attempt failed
    logic: >
      Return reason call-failed with U1's outcome, or check-failed with the last attempt's mismatches. U4 drops the article and
      records why. A file error on the write is a programming or disk fault and is thrown.
    violation: not applicable
    source: FR6.5

  - id: BR1.8
    statement: The mismatch list sent to Claude and returned to U4 is bounded.
    category: constraint
    applies_to: Mismatch
    trigger: building the repair request and the result
    logic: at most 50 mismatches of at most 200 characters each, in check order, and one last line with the number left out
    violation: not applicable
    source: FR6.5

  - id: BR1.9
    statement: An English article over 36,000 characters is not sent.
    category: constraint
    applies_to: EnglishArticle
    trigger: before the first call
    logic: >
      IF the article body is longer than 36,000 characters (12,000 tokens at 3 characters per token, the estimate U2 also uses)
      THEN return reason too-long after 0 attempts, with no call. The limit is exported, so U4 checks it in time for the
      writer's own repair to shorten the article.
    violation: the translation has failed with reason too-long
    source: FR6.1

  # BR2 - checking
  - id: BR2.1
    statement: The Swedish article has the same headings as the English one, by number, level and order.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Compare the sequence of heading levels outside code fences and comments (Q2). The text is not compared. The first
      position that differs is named, with both headings.
    violation: mismatch headings
    source: FR6.3

  - id: BR2.2
    statement: Every link target appears the same number of times in both versions.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Compare the multisets of link targets: web addresses, relative paths and in-page anchors, including those in HTML
      comments. Link texts are not compared. Anchors keep their English names (see functional-spec, What U5 must do).
      This needs a new extractor: the existing extractUrls finds only web addresses and does not count repeats.
    violation: mismatch links, missing or extra
    source: FR6.3

  - id: BR2.3
    statement: The same documents are referred to in both versions.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Compare two sets: dok_id values (the existing extractor), and parliamentary numbers of the form 2025/26:139 or
      2025/26:JuU44.
    violation: mismatch document-references, missing or extra
    source: FR6.3

  - id: BR2.4
    statement: Every figure appears the same number of times in both versions, whatever the number format.
    category: validation
    applies_to: Figure
    trigger: every check
    logic: >
      Take the figures from the title, description, prose and tables, after removing code fences, comments, link targets and the
      references of BR2.3. Turn each into one of the tokens in "Figure tokens" below, then compare the two multisets (Q1).
      Only digits count: a number written as a word is no figure, and digits directly after a letter (JuU44, Q3) are none either.
      A Swedish spelling with two readings is settled by the English article, independent of order: first match every Swedish
      token with one reading, then give each ambiguous one its first listed reading while the English article still has that
      token unmatched, and otherwise its second.
    violation: mismatch figures, missing or extra, with the figure as written
    source: FR6.3

  - id: BR2.5
    statement: Tables, code fences and diagrams keep their shape.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Same number of table rows and code fences; each fence has the same language, and each diagram the same first line.
      Labels in a diagram are translated, but every number in it, in data and labels alike, keeps its digits and its decimal
      point, because a decimal comma breaks the data values. Diagram numbers are therefore compared as written, without scale words.
    violation: mismatch blocks
    source: FR6.3

  - id: BR2.6
    statement: The Swedish article is about as long as the English one.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: IF the Swedish word count differs from the English by more than 25 % THEN mismatch; the same limit as the brief validator
    violation: mismatch length
    source: FR6.3

  - id: BR2.9
    statement: The Swedish title and description add no link or HTML and are not much longer than the English ones.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Compare the links and the HTML tags and comments of each text as written, with or without an English counterpart.
      IF a text is longer than 80 characters AND longer than twice the English one THEN mismatch.
    violation: mismatch links, blocks or length, naming the title or the description
  - id: BR2.7
    statement: No English is left in the Swedish article.
    category: validation
    applies_to: TranslationCheckResult
    trigger: every check
    logic: >
      Run the existing banned-English phrase check (Q4). Also, a prose paragraph or list item of 12 words or more that is
      identical in both versions and holds at least 3 common English function words is left untranslated.
      Swedish quotations in the English article are identical in both and are not reported.
    violation: mismatch english-left
    source: FR6.3

  - id: BR2.8
    statement: The check is a pure comparison of two texts and reports every mismatch, not only the first.
    category: policy
    applies_to: TranslationCheckResult
    trigger: every check
    logic: no file, network or clock access; all checks always run; the same two texts always give the same result
    violation: not applicable
    source: FR6.3

  # BR3 - command and file rule
  - id: BR3.1
    statement: The check can be run as a command on run folders.
    category: policy
    applies_to: TranslationCheckResult
    trigger: scripts/validate-article-translations.ts with one or more folders
    logic: >
      For each article.sv.md in the given folders, compare it with the article.md beside it and print each mismatch (Q6).
      Exit 0 when all pass, 1 on any mismatch or a missing article.md, 2 on wrong use or a folder that does not exist.
      A folder without article.sv.md is named as not translated and does not fail, so older articles pass.
    violation: exit 1 or 2
    source: FR6.3

  - id: BR3.2
    statement: article.sv.md is an allowed file for the content category; every other article.<lang>.md stays forbidden.
    category: authorization
    applies_to: SwedishArticle
    trigger: scripts/validate-file-ownership.ts
    logic: >
      IF the file is analysis/daily/**/article.sv.md THEN allowed for content and refused for translation, because one run
      writes both versions. IF it is article.<any other language>.md THEN refused for both, as today.
    violation: an ownership violation
    source: FR6.4
```

## Figure tokens (BR2.4)

Tokens are recognised in this order; the first that fits takes the digits.

| Token | English | Swedish | Compared as |
|---|---|---|---|
| ISO date | 2026-06-13 | 2026-06-13 | the date |
| Clock time | 14:30, 2:30 pm, 2 pm, 12 am (00:00), 12 pm (12:00) | 14:30, kl. 14.30, kl. 14, klockan 14 | minutes after midnight |
| Clock time or decimal | | 14.30 without "kl.", with hour 0 to 23 and minutes 00 to 59 | first reading the time, second 14.3 |
| Tally or ratio | 176:173, or any colon pair that is no valid time | 176:173, 176–173, 176 mot 173 | two numbers |
| Century | 20th century | 1900-talet, 20:e århundradet | the number 1900 |
| Decade | 1990s | 1990-talet | the number 1990 |
| Ordinal | 13th | 13:e, 13:a | the number 13 |
| Grouped number | 13,200 | 13 200 with a no-break or thin space | the number 13200 |
| Grouped number or several | | 13 200 with an ordinary space: 1 to 3 digits, then groups of exactly 3 | first reading one number, second the separate numbers |
| Range | 10–15, 10-15 | 10–15, 10-15 | two numbers |
| Plain number | 4.5, 5%, 5 per cent, −5, -5 | 4,5 or 4.5, 5 %, 5 procent, −5, -5 | the number; percent is ignored; a hyphen, minus or en dash is a minus only at the start of a word |

A scale word after a number multiplies it, so "1.5 billion" equals "1,5 miljarder" and "1 500 miljoner". The arithmetic is exact decimal.

| Factor | English | Swedish |
|---|---|---|
| thousand | thousand, k | tusen, tkr |
| million | million, mn, mln; m only after a currency sign or code | miljon, miljoner, milj., mn, mkr, mnkr |
| billion | billion, bn | miljard, miljarder, md, mdr, mdkr |
| trillion | trillion, tn | biljon, biljoner |

## Rules summary

| Rule | In short |
|---|---|
| BR1.1 to BR1.3 | One call with the whole article; instructions and glossary cached; front matter kept out of the call |
| BR1.4, BR1.5 | One marked article in the reply; only a passing text is written, and only `article.sv.md` |
| BR1.6 to BR1.9 | One second attempt, none after a budget or time refusal; failures returned with a bounded reason; no call for an article over 36,000 characters |
| BR2.1 to BR2.4 | Headings, links, document references and figures must match |
| BR2.5 to BR2.7 | Tables and diagrams keep their shape, length within 25 %, no English left |
| BR2.8 | Pure, complete and repeatable |
| BR2.9 | Title and description: no added links or HTML, and not over twice as long (added after the code review, finding R-01) |
| BR3.1, BR3.2 | The command, and the file-ownership change |
