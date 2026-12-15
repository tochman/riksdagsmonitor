# Functional Design Questions: U3 `u3-swedish-translation`

U3 translates each English article that passed the gate into `article.sv.md` with Claude Sonnet 5.5 in one direct call, checks it against the English source, repairs once, and allows `article.sv.md` in the file-ownership rule (FR6.1, FR6.3 to FR6.5; ADR-007). The existing executive-brief translation validator already has reusable pieces: `extractDokIds`, `extractUrls`, `countHeadings`, `countTableRows`, `countCodeFences`, `countMermaidBlocks` and `findBannedEnglishPhrases`.

## Q1. [Architect] How are figures compared between English and Swedish? Swedish writes 1 234,5 and 5 % where English writes 1,234.5 and 5%.

A. Normalise both sides (thousands separators, decimal comma or point, percent spacing, minus signs) and compare the multiset of numbers; every number missing or extra is a mismatch (Recommended)
B. Compare the numbers as written, character for character
C. Compare only how many numbers each side has
X. Other (please specify)

[Answer]: A
## Q2. [Architect] How are headings compared?

A. The same number of headings at the same levels in the same order; the heading text is not compared, because it is translated (Recommended)
B. Only the same number of headings
X. Other (please specify)

[Answer]: A
## Q3. [Product owner] Does the translator get a glossary?

A. Yes: the party, committee and political-term names from the existing translation dictionaries go into the cached system prompt, so names come out the way the site already uses them (Recommended)
B. No: the article alone
X. Other (please specify)

[Answer]: A
## Q4. [Product owner] Does the check also look for English left in the Swedish article?

A. Yes: the existing banned-English phrase check runs on the Swedish article, and every hit is a mismatch (Recommended)
B. No: only structure, links, references and figures
X. Other (please specify)

[Answer]: A
## Q5. [Architect] What does the one repair attempt send?

A. The English article, the failed Swedish article and the list of mismatches, asking for the whole corrected article (Recommended; within the 40,000-token repair input cap)
B. The English article and the mismatch list only, asking for a fresh translation
X. Other (please specify)

[Answer]: A
## Q6. [Developer] How is the validator run as a command?

A. A new `scripts/validate-article-translations.ts` beside the brief validator: given run folders, it checks every `article.sv.md` against its `article.md`, prints each mismatch and exits 1 on any (Recommended)
B. A new option on the existing `validate-executive-brief-translations.ts`
X. Other (please specify)

[Answer]: A