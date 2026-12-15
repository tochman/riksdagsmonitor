# Security Design: U3 `u3-swedish-translation`

Upstream: `nfr-requirements/security-requirements.md` (security-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec). Findings R-01 to R-06 are those of `nfr-requirements/reviews/review-01.md`.

Where this file is more exact than `rules.md`, the code plan follows this file. It does so in four places: §1 limits when BR1.6 sends the failed Swedish text, §3 replaces the last sentence of BR2.4, §4 adds image targets to BR2.2 and HTML tags to BR2.5, and §5 makes an exception to BR2.8 for texts over 80,000 characters.

## 1. Requests (NFR1.1, NFR1.2, NFR1.3, NFR4.3, NFR5.1)

- The translator gets U1's gateway as an argument and calls only `callClaude` on it, so tests pass a fake. The lint rule on the SDK import already covers `scripts/newsroom/translate/`.
- `buildRequest(english)` and `buildRepairRequest(english, swedish, mismatches)` are pure. They take the title, description and body only; front matter is split off before, so it cannot be sent.
- The system part is one constant text: instructions, then the glossary in a fixed order, marked cacheable. It holds nothing from the article. A test builds it for two articles and compares them, and checks its size against 10,500 characters.
- **Glossary size.** Measured on 2026-12-15: the three dictionaries give 116 lines and 3,905 characters, the section titles 31 lines and about 1,450. That leaves over 5,000 characters for the instructions. Nothing is trimmed when the program runs: if the text ever outgrows the limit, the test fails and a person decides what goes.
- **Section titles.** `section-title-i18n.ts` exports no list, so `glossary.ts` makes one from what is exported: for each file in `AGGREGATION_ORDER` it takes `titleForArtifact`, the slug that the renderer makes of that title (`github-slugger`), and `localizedSectionTitle(slug, 'sv')`. A title without a Swedish form is left out. The list does not depend on the article, and no site file changes. "Cycle Trajectory" is left out by name, because its Swedish title on the site, "Cykelbana", means bike lane. A test lists the resulting pairs.
- The user message holds the three texts between fixed markers. An article that itself contains a marker line makes the reply ambiguous, so `translateArticle` treats a reply with a repeated marker as a `format` mismatch (BR1.4).
- **Number of calls.** The flow is written as two explicit steps, not a loop. The second step is skipped for `refused-by-budget`, `monthly-limit` and `out-of-time`. A table test covers every `Outcome` of U1 with the expected number of calls (R-05).
- **Cost and time.** U1's contract test already includes `translation` and `translation-repair` in the article's worst case under $4.00. U3 adds a contract test that its own sizes fit those limits: instructions and glossary (3,500 tokens), mismatch list (3,500) and the longest article (12,000), with U1's 5 % margin, against the input caps in `limits.ts`.
- **Size of the second attempt.** That leaves 19,000 tokens for the failed Swedish text in a repair request (38,000 of 38,095 usable). The first reply's `usage.output_tokens` is an upper limit for its size. Above 19,000 the repair sends the English article and the mismatches without the Swedish text. A test covers both sides of the limit, and the contract test covers 19,000.
- **Time** is bounded by U1: 10 minutes per request and no request started that cannot end before the 55-minute deadline (R-05).

## 2. Reading the reply (NFR4.3, NFR8.1)

- `parseReply(text)` finds each marker as a whole line and returns the three texts or a `format` mismatch. Nothing outside the markers is kept or logged.
- The reply is only ever a string that is checked and written. It is never evaluated, used in a path or passed to a shell.
- Every mismatch detail is one line: line breaks and control characters become spaces, and the text is cut at 200 characters. The command prints each one after its kind, as in `figures: …`, so a text from an article can never start a line in a GitHub Actions log and be read as a workflow command.

## 3. Comparing figures (NFR7.2, NFR2.1; R-01)

The tokens are read as BR2.4's tables say. Comparing them replaces the last sentence of BR2.4:

1. Match every Swedish token that has one reading against an equal English token, and remove both. If a token is left without a match, the check has failed: go to step 5 without searching.
2. Group the ambiguous Swedish tokens by how they are written. Tokens written the same way are interchangeable, so only the number that takes the first reading matters, not which ones.
3. Search the groups in order of their text. For each group, try each number of tokens that could take the first reading, the rest taking the second; go on to the next group only when the English tokens that are left cover that choice, and go back otherwise.
4. If every group is placed and no English token is left, the figures agree.
5. If not, make the report with one fixed assignment, separate from the search. Go through the groups in the same order, and for each token take the first reading if an equal English token is left, otherwise the second if all its numbers are left, otherwise the first as a mismatch. Report every Swedish token without a match as extra and every English token left over as missing.

The result and the report do not depend on the order of the figures in the article, because the groups are sorted.

One **tried choice** is one number tried for one group, whether it leads on or not. The search stops after **10,000 tried choices**; the check then fails with the report of step 5 and one more line that says there are too many ambiguous figures. So the check passes when a valid assignment is found within 10,000 choices, and fails closed above that. Articles seldom hold more than a handful of ambiguous forms, so the limit is for hostile input.

Tests: two ambiguous figures competing for one English figure, in both orders; twenty equal ambiguous figures; a wrong figure next to an ambiguous one, where the report names only the wrong one; and an input that reaches the limit.

## 4. Links, images and HTML (NFR4.4; R-02)

- **Link targets** are the targets of Markdown links and images, reference definitions, bare web addresses, and `href` and `src` values in raw HTML. Each is counted, and a difference is a `links` mismatch.
- **HTML tags** are counted by lower-case tag name, opening and closing apart, outside code fences, inline code and comments. A tag starts with `<` or `</` and a letter, and its name is followed by a space, `/` or `>`, so `<https://…>` is not a tag. A difference in any count is a `blocks` mismatch. Tags that the English article has are therefore allowed, and only those.
- Event attributes such as `onclick` on an allowed tag are left to the renderer, whose sanitising schema drops them.

## 5. Bounded work (NFR2.1; R-03)

- The readers go through the text line by line. Their regular expressions have no nested unbounded repeats, and each one that is used on a whole line has a fixed first character or an anchor.
- The check takes at most **80,000 characters** per text. This is more than a reply of 20,000 tokens should give. A longer text gets one `length` mismatch and no further checks, which is an exception to BR2.8.
- The test for time uses an 80,000-character text and a long run of ambiguous figures, with a generous limit of 5 seconds, so that a slow CI machine does not fail it. The 1-second target of NFR2.1 is measured once in the build and noted in the code summary.

## 6. Files (NFR4.1, NFR4.2; R-06)

- `translateArticle` takes the run folder and builds both paths itself: `article.sv.md`, and the temporary `article.sv.md.tmp`. No path comes from an article or a reply.
- At the start it removes both files if they exist. After a pass it writes the temporary file and renames it. If the write or the rename fails, it removes the temporary file and throws.
- A job killed between the write and the rename leaves the temporary file. The next translation removes it, and U5 publishes named files only, never the whole folder (logical-components, Handed to U4 and U5). The ownership check does not know this file and lets it through, as it does any other file name it does not own, so it is no protection here.
- `validate-file-ownership.ts` gets one exception: `article.sv.md` for the content category. Tests cover `article.sv.md` in both categories, and `article.de.md` in the content category, which stays refused.

## 7. The command (NFR7.3, NFR9.1; R-04)

- `validate-article-translations.ts` uses the same check function as the translator.
- It reads the Swedish title and description from the front matter of `article.sv.md`, and the English ones from the same two fields in `article.md`. Today `article.md` does not have them. U4's Functional Design decides whether to add them.
- When the English fields are missing, the Swedish title and description are still checked for leftover English, and the command prints that only the bodies were compared.

## What this design does not cover

A sentence whose meaning changed while its figures, links, references and length stayed right passes the check. The maintainer's review of the pull request is the control for that.
