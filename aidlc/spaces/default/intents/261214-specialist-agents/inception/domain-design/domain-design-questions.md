# Domain Design Questions: restart the newsroom with specialist agents

These questions settle the building blocks of the new newsroom pipeline: what each part owns, how the parts hand work to each other, and how much of today's code they reuse. Two of them answer review findings you accepted at the last approval: the order of the budget across an article's steps (R-02) and what the election run writes (R-01).

## Q1. [Product owner] What does the election run write?

Review finding R-01: the requirements say the election run gathers Riksdag documents from election day onward (FR9.2) and writes one article (FR9.3), while a normal run writes one article per document type (FR3.1).

A. Only the election article; the Riksdag documents since election day are context for the specialists, not articles of their own
B. The election article plus the usual per-type articles for the run's window, sharing the run's $4
X. Other (please specify)

[Answer]: A

## Q2. [Architect] In what order does a run spend its budget across an article's steps?

Review finding R-02: the $4 covers specialists, Opus, repairs and the Swedish translation (FR4.1). If every type's English article is written before any translation, the budget can run out after an English article was paid for, and that article is then dropped (FR6.5).

A. Each article runs end to end (specialists, Opus, gate, translation) before the next document type starts; a type is started only if its worst case still fits in what is left
B. All English articles first, with each article's translation cost reserved before its first call
C. Split the $4 equally between the document types before the first call
X. Other (please specify)

[Answer]: A

## Q3. [Architect] Who owns the budget and the cost record?

FR4.2 needs a check before every call, and FR4.5 a record of every call's tokens and cost.

A. A separate budget component that every Claude call goes through: it holds the prices, checks the worst case before a call, records the usage after it, and refuses a call that could cross $4
B. The run coordinator keeps the budget and the record itself, and checks before each step
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How do the parts hand work to each other?

FR7.3 says the steps hand over as workflow artifacts and only the publish step writes to the repository.

A. Through files in the run folder: the bundle, one handoff JSON per specialist, the English and Swedish articles and a `run-log.json`, so each step can run as its own job and any step can be re-run from the files
B. In memory inside one program; only the finished articles and the run log are written out
X. Other (please specify)

[Answer]: A

## Q5. [Architect] How are the specialists defined?

Five specialists run every time, and the election specialist joins once (FR2.1, FR9.1).

A. One generic specialist runner; each role is a definition (its short guide as a Markdown file in the repository, and the list of bundle parts it reads), so the election specialist is one more definition
B. One code module per specialist, each with its own prompt and bundle reading
X. Other (please specify)

[Answer]: A

## Q6. [Developer] How does the new quality gate reuse today's checks?

The gate checks only stubs, the executive brief's structure, `validate-article` and English-only text (FR5.1). Today these live in `scripts/agentic/gate-checks/` (22 checks, used by the old 23-file gate), `scripts/validators/article/` and `scripts/check-analysis-language.ts`.

A. A new small gate that calls those four existing checks as library functions; the old gate and its 23-file rule stay as they are for the old workflows
B. Run the existing scripts as separate commands from the new gate
C. Write the four checks anew for the new gate
X. Other (please specify)

[Answer]: A

## Q7. [Developer] How does a Swedish article get past today's file rules?

Today `article.<lang>.md` is a forbidden file (the file-ownership validator), the renderer takes only the lead from `executive-brief_<lang>.md`, and the translation validator checks only executive briefs.

A. Allow `article.sv.md` in the file-ownership rule, add a new article translation validator beside the executive-brief one, and have the renderer use `article.sv.md` as the Swedish body when it exists
B. Keep the rule and write the Swedish article as translated executive brief plus a translated body file under a new name
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1: the election run writes only the election article; the Riksdag documents since election day are context for its specialists.
- Q2: each article runs end to end (specialists, Opus, gate, translation) before the next document type starts, and a type starts only if its worst case still fits in what is left of the $4.
- Q3: a separate budget component that every Claude call goes through holds the prices, checks the worst case before a call, records the usage after it, and refuses a call that could cross $4.
- Q4: the parts hand over through files in the run folder (bundle, one handoff JSON per specialist, English and Swedish articles, `run-log.json`), so each step can run as its own job and be re-run from the files.
- Q5: one generic specialist runner; each role is a definition (a short guide in a Markdown file plus the bundle parts it reads), and the election specialist is one more definition.
- Q6: a new small gate calls the four existing checks as library functions; the old 23-file gate stays for the old workflows.
- Q7: `article.sv.md` is allowed by the file-ownership rule, a new article translation validator sits beside the executive-brief one, and the renderer uses `article.sv.md` as the Swedish body when it exists.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
