# Intent Backlog

Prioritized with MoSCoW. Builds on the intent statement (`ideation/intent-capture/intent-statement.md`) and this stage's answers (`SD-Q<n>` in `scope-definition-questions.md`). Each item is a proto-Unit: a piece of this analysis that delivers something on its own.

| # | Item | Delivers | Priority | Depends on | Where in the plan | Source |
|---|------|----------|----------|------------|-------------------|--------|
| B1 | Code map | How the data side, the AI newsroom and the public site are built and connected (Swedish and English pages in depth; other 12 languages listed; articles sampled) | Must | none | Reverse Engineering | Intent: boundary; IC-Q8, IC-Q19, IC-Q20 |
| B2 | Documentation inventory and relevance | Every document in the root and `docs/` listed and judged (relevance; compliance docs against the Hack23 ISMS policies they cite) | Must | none | Reverse Engineering | IC-Q9, IC-Q23 |
| B3 | Practices catalogue | How the project is built, tested, released and run today | Must | B1 | Practices Discovery | Initial description |
| B4 | Scope-and-intent statement | What the project set out to do and what it covers so far, written for a newcomer and approved by the person | Must | B1, B2 | Requirements Analysis | IC-Q4, IC-Q24 |
| B5 | Domain model | The core concepts and their relationships, each checked against the code | Must | B1, B4 | Domain Design | IC-Q4 |
| B6 | Documentation recommendation | What to keep, merge, archive or delete, for every judged document | Must | B2 | Reverse Engineering / Requirements Analysis | IC-Q4 |
| B7 | Documentation changes | The recommendation carried out: clear cases as found, larger changes after approval, compliance docs included | Must | B6 | Final step (not yet in the plan; see the scope document's Open Points) | IC-Q26, SD-Q1, SD-Q2, SD-Q3 |
| B8 | Redesign draft | The redesigned site's purpose, its audiences (citizens and voters, journalists and researchers, teachers and students) and the level of analysis per audience; neutral, explanatory tone; Swedish and English only | Should | B5 | Domain Design (or a later round) | IC-Q11, IC-Q13, IC-Q14, IC-Q16, IC-Q17, SD-Q4, SD-Q7 |
| B9 | Summary report | A short report at the end, to share with others | Must | B5, B7 | End of the work | IC-Q6 |
| B10 | Pricing of the paid offering | How each level of analysis is priced | Won't (this round) | B8 | Later piece of work | IC-Q25 |

## Sequence

Understanding first (SD-Q5): B1 and B2, then B3, then B4, then B5 and B6, then B7, then B8 if time allows, then B9. No fixed deadline (SD-Q6).
