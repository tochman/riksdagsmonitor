# Units Generation Questions: restart the newsroom with specialist agents

These questions group the eleven building blocks from Domain Design into units of work: pieces that are built, tested and reviewed one at a time in Construction. The team practice is no walking skeleton, so no unit has to be a thin end-to-end slice first.

## Q1. [Architect] How are the building blocks grouped into units?

A. By pipeline step, five units: (1) the Claude and budget foundation (ClaudeGateway, BudgetGuard, RunLog); (2) collecting (BundleCollector); (3) Swedish translation (ArticleTranslator, ArticleTranslationValidator, the `article.sv.md` file rule); (4) article analysis (SpecialistRunner with the role guides, ArticleWriter, ArticleGate, RunCoordinator); (5) publishing and the workflow (ArticlePublisher, the aggregator and renderer changes, the new workflow, the old schedules removed)
B. Coarser, three units: (1) foundation and collecting; (2) analysis and translation; (3) publishing and the workflow
C. One unit per building block, eleven units
X. Other (please specify)

[Answer]: A

## Q2. [Architect] How does the pipeline run in GitHub Actions?

A. One TypeScript program with one entry point per step (`collect`, `analyse`, `publish`), run as three jobs of one workflow that hand over through workflow artifacts; only the publish job has write permission
B. One job that runs all three steps in sequence
X. Other (please specify)

[Answer]: A

## Q3. [Architect] Where do the two Major findings from the Domain Design review get fixed?

R-01: BudgetGuard must reserve a call's worst case so parallel specialist calls cannot together pass $4. R-02: no `max_tokens` values are set, so it is unknown whether one article's worst case fits in $4.

A. In the foundation unit's Functional Design: the reservation rule, the `max_tokens` per role, Opus and translation, and a worked worst case of one article under $4, with "first article does not fit" as a stop reason
B. Fix them now in Domain Design's files before going on
C. Leave them as accepted risk
X. Other (please specify)

[Answer]: A

## Q4. [Architect] May units with no dependency between them be built at the same time?

A. Yes: the collecting unit and the translation unit depend only on the foundation and can be built side by side; the order is left to Delivery Planning
B. No: build strictly one unit after another
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

The decomposition plan, from Q1 to Q4:

- Five units, grouped by pipeline step (Q1):
  - U1 `u1-claude-budget` (library, S/M): ClaudeGateway, BudgetGuard, RunLog. No dependency.
  - U2 `u2-bundle-collector` (service, M): BundleCollector and the `collect` entry point. Depends on U1.
  - U3 `u3-swedish-translation` (library, M): ArticleTranslator, ArticleTranslationValidator, and `article.sv.md` allowed by the file-ownership rule. Depends on U1.
  - U4 `u4-article-analysis` (service, L): SpecialistRunner with the six role guides, ArticleWriter, ArticleGate, RunCoordinator and the `analyse` entry point. Depends on U1, U2 and U3.
  - U5 `u5-publish-workflow` (service, M): ArticlePublisher and the `publish` entry point, the aggregator limited to its order list, the renderer using `article.sv.md`, the new newsroom workflow, and the schedules removed from the old workflows. Depends on U1 and U4.
- One TypeScript program with the entry points `collect`, `analyse` and `publish`, run as three jobs of one workflow that hand over through workflow artifacts; only the publish job can write (Q2).
- R-01 (reserve a call's worst case) and R-02 (`max_tokens` and a worked worst case of one article under $4, plus a "first article does not fit" stop reason) are fixed in U1's Functional Design (Q3).
- U2 and U3 may be built at the same time; the order is left to Delivery Planning (Q4).

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
