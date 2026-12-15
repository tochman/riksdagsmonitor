# Code Summary: U3 `u3-swedish-translation`

U3 translates one finished English article to Swedish for U4: one Claude call through U1, a check of the Swedish text against the English, and at most one second attempt. `article.sv.md` is written only with a text that passed the check. The same check runs as a command. It was built test first (TDD), layer by layer, following the approved plan's 17 steps. Change classification: **Normal** (new code with no effect on the live site; human review and DCO sign-off before merge).

## Files created

| File | Holds |
|---|---|
| `scripts/newsroom/translate/types.ts` | Types, limits, and the one place that turns a mismatch into a bounded line of text |
| `scripts/newsroom/translate/glossary.ts` | 116 terms from the dictionaries and 31 Swedish section titles, in a fixed order |
| `scripts/newsroom/translate/front-matter.ts` | Splits the front matter off, and writes it back with `language: sv`, the Swedish title and the description |
| `scripts/newsroom/translate/markdown-readers.ts` | Reads headings, link targets, HTML tags, table rows, fences and text blocks |
| `scripts/newsroom/translate/figures.ts` | Reads figures in English and Swedish form, and compares them |
| `scripts/newsroom/translate/check.ts` | `checkTranslation`: all checks, in a fixed order |
| `scripts/newsroom/translate/prompt.ts` | Instructions, markers, the two requests and the reading of a reply |
| `scripts/newsroom/translate/translator.ts` | `translateArticle`: the two attempts and the file |
| `scripts/validate-article-translations.ts` | The check as a command on run folders |

Tests: `tests/newsroom/translate/` (10 test files and the shared article pair in `articles.ts`) and `tests/newsroom/integration/u3-translate.test.ts`.

## Files modified

- `scripts/validate-file-ownership.ts`: `article.sv.md` is allowed for the content category; every other `article.<lang>.md` stays refused. The comments are corrected.
- `tests/validate-file-ownership-exec-brief.test.ts`: the tests that said `article.sv.md` was forbidden.
- `package.json`: the script `validate-article-translations`.
- `docs/features/epic-05-languages.md`: US-0508 set to 🚧 In progress in its marker and the epic's status line. `docs/FEATURES.md` needed no change: the row of epic 05 is already 🚧 In progress.

## Key implementation decisions

- **Exact figures.** A number is kept as digits and an exponent in text form, so 1.5 billion, 1,5 miljarder and 1 500 miljoner are the same figure `15e8`, with no rounding.
- **When in doubt, a mismatch.** Where Markdown is ambiguous, the readers count a link or tag rather than hide it. An unclear text fails the check; it does not slip through.
- **Bounded work.** Links and tags are read up to a fixed length, and the search for a fit of ambiguous figures is a loop that stops after 10,000 choices. Tests run 14 kinds of hostile text of about 80,000 characters.
- **Marker lines in an article** are escaped with a backslash before they are sent, so the article cannot end its own block.
- **The command checks all folders exist** before it checks any of them, and starts every line with a fixed word.

## Test results (unit-scoped only, per the team rule)

| Check | Result |
|---|---|
| Unit tests, integration test and changed ownership tests | passed: 12 files, 187 tests (161 in `translate/`, 1 integration, 25 ownership) |
| `npx tsc --noEmit -p tsconfig.scripts.json` | clean |
| ESLint on the new and changed files | clean |
| Coverage of `scripts/newsroom/translate/**` | lines 100 %, statements 99.4 %, branches 95.7 %, functions 100 % (target: lines 90 %, branches 85 %) |
| Time of the check on a full-length article (35,350 characters) | 46 ms the first time, 19 to 29 ms after that (target: under 1 second) |
| Size of instructions and glossary | 8,451 characters (limit 10,500) |

The full test suite was not run; it runs once at the end of the intent. No test calls Claude or the network, so the quality of a real translation is not tested.

### Failing first (Red)

| Layer | Failing output before the code |
|---|---|
| 1. Data model | 2 suites: `front-matter.js` and `glossary.js` cannot be resolved |
| 2. Reading | 2 suites: `markdown-readers.js` and `figures.js` cannot be resolved |
| 3. Check | `check.js` cannot be resolved, and 10 tests with "compareFigures is not a function" |
| 4. API boundary | 4 suites: `prompt.js`, `translator.js` and the command cannot be resolved; 2 ownership tests, because `article.sv.md` was refused |

The integration test came after the code it joins together, as the plan orders, and passed the first time.

### Tried on real text

The check was run by hand on the 205 pairs of English and Swedish executive briefs in `analysis/daily/`. 109 had no figure mismatch. In the sample that was read, the reported differences were real: dates written out in words, figures left out, links dropped, and "BLUF" left in English in 111 briefs. The last one led to a line in the instructions. One form was misread: "MSEK" (see open issues).

## Deviations from the plan and the design

1. **"Cycle Trajectory" is in the glossary**, as "Valcykelns utveckling". This replaces "leave out Cycle Trajectory" in plan Step 3 and security-design §1. The site's wrong title was fixed in commit 77302bff47, and the coordinator asked for this change. Those files are not part of U3.
2. **`front-matter.ts` uses `js-yaml`** to read the title and description, though logical-components lists no dependency for it. The package is already in the project.
3. **The result has a `leftOut` number** beside the mismatches. BR1.8 asks for a last line with the number left out, and U4 needs it too.
4. **The check is called `checkTranslation`**, as in logical-components. functional-spec calls it `checkArticleTranslation`.
5. **The line about too many ambiguous figures comes first** among the figure mismatches, not last, so the limit of 50 cannot cut it off.
6. **A few more figure forms are read** than the tables list: digits right after a currency code (SEK500), a no-break space as group separator in English, and inflected scale words (miljonerna). Without them a correct translation would fail.
7. **Numbers are compared in every code fence**, not only in diagrams, and a diagram's title is not part of its first line, because it is translated.
8. **Only a `mermaid` fence counts as a diagram** whose first line is compared. Other fences are compared by language and numbers.
9. **An article line that looks like a marker is escaped.** security-design §1 would have let it make the reply ambiguous and fail.
10. **More tests than planned**: about 160 instead of about 80. The extra ones are mostly table rows, one for each outcome and for each kind of hostile text.

## Handed to U4 and U5

| Unit | What |
|---|---|
| U4 | Hand over the **assembled** article, the same text U5 publishes, and decide which parts of it count toward the 36,000 characters. |
| U4 | Pass the title and description that the English page will use. |
| U4 | Keep the article within `MAX_ENGLISH_CHARS`: ask the writer for at most 4,500 words, and check the length before translating. |
| U4 | Drop the article on a failed result, and record the reason, the attempts, the mismatches and `leftOut`. |
| U4 | Decide whether `article.md` gets `title` and `description` in its front matter, so that the command can compare them. |
| U5 | Give the Swedish page the English heading anchors by position, and fail the render if the number of headings differs. |
| U5 | Take the Swedish page's title and description from the front matter of `article.sv.md`. |
| U5 | Publish named files only, never the whole run folder, so that a left-over `article.sv.md.tmp` cannot reach the pull request. |

## Open issues

- **MSEK is not read as a scale word.** "SEK 300 M" against "300 MSEK" gives a false mismatch. The approved table does not list it. The second attempt may repair it; otherwise add it to the table with a test.
- **Numbers in quotations kept in Swedish.** A decimal comma or a space in a number inside a Swedish quotation in the English article is read in the English way there, and can give a false mismatch.
- **Clock ranges** such as "kl. 14–16" are not in the table: only the first number is read as a time.
- **Long titles.** The repair request fits U1's cap with a title of 100 characters and a description of 200. Much longer ones, with everything else at its limit, could be refused as `input-too-large`.
- **Two assumptions to check in the first measured runs**: 3 characters per token, and Swedish at 1.4 times the English tokens.
- **Old names in the shared dictionaries**, which the glossary passes on: "Ministry of Climate and Enterprise = miljödepartementet" and "county council = landsting". They are used by the site too, so they were left for the maintainer.

## Changed after the code review (2026-12-15)

The maintainer asked for two of the review's findings to be fixed:

- **R-01**: the check now compares the links, HTML and length of the Swedish title and description with the English ones (BR2.9).
- **R-02**: the dictionaries now say "klimat- och näringslivsdepartementet" for the Ministry of Climate and Enterprise, and "region" for county council. In the repository only the translator's glossary imports these dictionaries, so no page on the site changes.

Findings R-03 to R-07 are still open. Tests for hostile titles and descriptions, part of R-07, came with R-01.
