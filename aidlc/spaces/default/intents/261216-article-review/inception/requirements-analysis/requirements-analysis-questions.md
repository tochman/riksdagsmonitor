# Requirements Analysis: Questions

Story US-0209, "Independent review of each article". The story already settles who reviews, what each reviewer reads and how findings are graded. These four questions cover what it leaves open or what does not match the code.

## Q1. [Product owner] What an A finding does to a shared pull request

There is one pull request per date. It can hold several articles, also from earlier runs of the same date. The story says an A finding makes the pull request a draft. Nothing is published before you merge, so the draft only stops a merge by mistake. How should it work?

A. The whole pull request becomes a draft if any article of the newest run has an A finding. You mark it ready when you have decided. Only a later run with a new A finding makes it a draft again.
B. An article with an A finding gets a pull request of its own, as a draft. The other articles are not held back.
C. No draft. The pull request's title and first lines say that there are A findings.
X. Other (please specify)

[Answer]: A (Draft for the whole pull request)

## Q2. [Product owner] When a reviewer gives no report

A review can fail: the run's $4.00 is used up, time runs out, or the answer cannot be read. The story does not say what happens then, and the analysis cannot be started again for the same run.

A. Treat it like an A finding: the article goes on, the pull request is a draft, and it says which review is missing and why.
B. The article goes on and the pull request opens as usual, with a clear line saying which review is missing and why.
C. The article is dropped from the run.
X. Other (please specify)

[Answer]: A (Treat like an A finding)

## Q3. [Developer] Which models the reviewers use

The story wants a different model or a sharply different brief from the writer. Opus 5.5 writes the article. Sonnet 5.5 does the specialists' work and the translation. The costs are the highest possible per article, calculated from the limits and list prices.

A. Sonnet 5.5 for both reviewers: about $0.34 at most. A different model from the writer, but the same as the specialists.
B. Sonnet 5.5 for the cold reader and Opus 5.5 for the source reviewer: about $0.60 at most. The stronger model checks the sources, but it is the writer's model.
C. Haiku 5.5 for the cold reader and Sonnet 5.5 for the source reviewer. The cold reader then shares a model with nobody. Haiku's price has to be added first.
X. Other (please specify)

[Answer]: A (Sonnet for both)

## Q4. [Operations engineer] How the weekly review runs

One reader goes through a week's published articles and reports repeated phrases, a change in tone and uneven treatment of the parties. Nothing exists for it yet. The newsroom has no schedule either, so some weeks have no articles.

A. A workflow of its own that you start by hand for a chosen week. The report is shown on the run's page in GitHub and kept for 90 days. A schedule can be added when the newsroom gets one.
B. The same workflow, but it starts every Monday, does nothing when the week has fewer than two articles, and opens a GitHub issue with the report.
C. Leave the weekly review out of this work and make it a story of its own.
X. Other (please specify)

[Answer]: A (Started by hand)
