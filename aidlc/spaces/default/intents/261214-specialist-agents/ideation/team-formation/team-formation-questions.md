# Team Formation: questions

Context: team practice says AI-assisted sessions author most changes and one human maintainer reviews, merges, deploys and releases (team.md, Way of Working). The scope is seven parts in one first pull request plus a later schedule pull request.

## Q1. Who does the work?

A. As the team practice says: Claude writes the code in AI-assisted sessions; you review, merge, set the API key and spend limit, start the measured runs and judge the articles
B. As A, plus a second human reviewer for the prompts and the first articles (name them)
C. You write parts of the code yourself (name which)
X. Other (please specify)

[Answer]: A

## Q2. How should the build run in Construction?

A. One part at a time, in the backlog order, each checked before the next
B. Parts that do not depend on each other built in parallel by several agents (for example P4 Translate beside P2)
X. Other (please specify)

[Answer]: B

## Q3. Who judges whether an article is good enough? (review finding R-05)

A. You alone, comparing each of the 3 measured runs' articles with an archived article of your choice on a similar day
B. You, with a short checklist agreed in requirements (facts linked to sources, all five aspects covered, no stubs)
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1: Claude writes the code in AI-assisted sessions; the maintainer reviews and merges, sets the Anthropic API key and the Console spend limit, starts the measured runs and judges the articles.
- Q2: in Construction, parts that do not depend on each other are built in parallel by several agents (for example P4 Translate beside P2); dependent parts wait for their inputs.
- Q3: the maintainer alone judges article quality, comparing each measured run's article with an archived article of their choice on a similar day.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
