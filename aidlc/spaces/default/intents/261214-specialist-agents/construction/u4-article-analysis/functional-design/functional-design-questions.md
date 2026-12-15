# Functional Design Questions: U4 `u4-article-analysis`

U4 is the `analyse` job. For each article it runs the specialists, has Claude Opus 5.5 write the English article, checks it, has it translated, and records the outcome (FR2.1 to FR2.5, FR3.1 to FR3.3, FR4.3, FR4.6, FR5.1, FR5.2, FR6.5, FR9.1, FR9.3, FR9.4).

Facts these questions build on:

- The archived article `analysis/daily/2026-05-29/propositions/article.md` is about 88,000 characters in 24 sections, for one government document.
- U3 translates an article body of at most 36,000 characters, about 4,500 words.
- The aggregator adds three parts of its own: the Reader Intelligence Guide, the Analysis Artifact Coverage Report and the Article Sources. `validate-article` requires the first and the last.
- The existing article type `election-cycle` requires five extra files (PESTLE, wildcards, quantitative SWOT, STRIDE, cycle trajectory), and `validate-article` fails an article without them.

## Q1. [Product owner] How long should an article be?

A. 1,500 to 2,500 words (Recommended)
B. 3,000 to 4,500 words, close to the most that can be translated
C. 800 to 1,200 words
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] How many of the five specialists must answer for an article to be written? (Domain Design review finding R-04)

A. At least three, and the documents specialist must be one of them (Recommended)
B. At least one, as FR2.4 and FR2.5 say today
C. All five
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Should the new articles have diagrams?

A. No diagrams (Recommended)
B. At most one diagram per article
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Which article type does the one election article use?

A. A new type, `election-2026`, with only the six parts every new article has (Recommended)
B. The existing type `election-cycle`, with its five extra files
X. Other (please specify)

[Answer]: B

## Q5. [Product owner] Should the new articles include the aggregator's Analysis Artifact Coverage Report?

A. No: leave it out of the new articles; older articles keep it (Recommended)
B. Yes: keep it, as in today's articles
X. Other (please specify)

[Answer]: A

## Q6. [Product owner] With `election-cycle` chosen in Q4, who writes its five extra files (PESTLE, wildcards, quantitative SWOT, STRIDE, cycle trajectory), and how long may the election article be?

A. Opus writes all five in the same call, each short, and the election article may be up to 4,000 words (Recommended)
B. Opus writes all five in the same call, and the election article keeps the 1,500 to 2,500 words of the others
X. Other (please specify)

[Answer]: A
