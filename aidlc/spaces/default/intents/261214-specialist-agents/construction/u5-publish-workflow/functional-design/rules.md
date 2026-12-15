# Business Rules: U5 `u5-publish-workflow`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U5), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Answers Q1 to Q6 are from `functional-design-questions.md`.

```yaml
rules:
  # BR1 - what is published
  - id: BR1.1
    statement: The articles with status ready in the run log are the publish list; nothing else is published.
    category: policy
    applies_to: PublishPlan
    trigger: the publish job starts
    logic: >
      Read `articles` with U4's readArticleOutcomes. U4 owns the outcome; U5 only reads it (Domain Design review finding R-03).
      IF no outcome is ready THEN open no pull request, change nothing in the repository, record nothing-to-publish with the stop reason,
      or "no article was ready", and end normally.
    violation: a run log or an outcome that fails its guard fails the job; nothing is published
    source: FR7.1, FR7.4

  - id: BR1.2
    statement: Exactly the files a ready outcome names are copied, and the target folder then holds nothing else.
    category: constraint
    applies_to: PublishArticle
    trigger: preparing an article
    logic: >
      Every named file must be a regular file inside the outcome's folder, not a link. Empty the target folder, then copy the named files.
      Other files in the run folder, such as handoffs, dropped articles and article.sv.md.tmp, are never copied.
    violation: the article is left out, files-invalid
    source: FR7.1, FR5.3

  - id: BR1.3
    statement: An article is published only when the site build will make the same English text from it.
    category: validation
    applies_to: PublishArticle
    trigger: the files are copied
    logic: >
      Run the existing aggregator on the target folder with the run date. IF its body differs from the body of the copied article.md THEN
      leave the article out. The front matter may differ only in generated_at. The copied article.md is what is committed.
    violation: the article is left out, assembly-differs, and its folder is put back as it was
    source: FR7.1, FR6.2

  - id: BR1.4
    statement: A new article replaces an existing one of the same date and type, whole.
    category: policy
    applies_to: PublishArticle
    trigger: the target folder or a page exists already
    logic: >
      The old folder and both old pages go and the new ones take their place. The summary says what was replaced.
      A left-out article replaces nothing.
    violation: not applicable
    source: FR7.1, Q2

  - id: BR1.5
    statement: Output made with a test stand-in is never published.
    category: constraint
    applies_to: OriginMark
    trigger: at least one outcome is ready, before anything is prepared
    logic: >
      The factory of the real collect clients and the factory createGateway in claude/client.ts each carry a property origin with the value
      live. Any other factory counts as stand-in, also one without the property. Collect writes sourcesFrom and analyse writes claudeFrom
      from the factory it was given, right after opening the run log, before any stop reason is looked at and before a gateway is made.
      Publish looks at the marks only after BR1.1 found a ready article. IF either mark is missing or not live THEN publish nothing.
      A run without a ready article, such as one with no new documents, ends normally whatever its marks are.
    violation: the job fails before any file is changed
    source: FR7.1, Q4

  - id: BR1.6
    statement: One article that cannot be published does not stop the others.
    category: policy
    applies_to: PublishPlan
    trigger: an article is left out
    logic: >
      Go on with the next. IF at least one article is prepared THEN the pull request is made and its summary names the left-out ones.
      IF every ready article was left out THEN open no pull request and fail the job, so that the maintainer sees it.
    violation: not applicable
    source: FR7.1, FR7.4

  # BR2 - the site's existing code
  - id: BR2.1
    statement: For articles dated 2026-12-15 or later the aggregator publishes only the files in its order list.
    category: constraint
    applies_to: PublishArticle
    trigger: an article is assembled, by the newsroom or by the site build
    logic: >
      IF the date is 2026-12-15 or later THEN a root Markdown file outside AGGREGATION_ORDER is neither a section, nor in the reader guide,
      nor in the sources. The notes in documents/ are still published, at their place in the order. Earlier dates are assembled as today.
      The same date constant also decides about the coverage report (a rule of U4) and BR2.5; it stands in one place.
    violation: not applicable
    source: FR5.3, Q1

  - id: BR2.2
    statement: When article.sv.md exists, the Swedish page is made from it alone.
    category: policy
    applies_to: PublishArticle
    trigger: rendering a Swedish page
    logic: >
      Body, title and description come from article.sv.md: its text and its front matter. Nothing is taken from the English brief, and no
      note says that the rest is in English. Without article.sv.md the page is made as today.
      The renderer's own marks for confidence words, source codes and T+ days are not set on such a page, because their hidden texts are English.
    violation: a missing title or description in the front matter fails the render, naming the file
    source: FR6.2

  - id: BR2.3
    statement: The Swedish page has the same heading anchors as the English page, given by position.
    category: constraint
    applies_to: PublishArticle
    trigger: rendering a Swedish page from article.sv.md
    logic: >
      The n-th Swedish heading gets the id of the n-th English heading. Table of contents, reader guide and links to anchors then work.
      First the headings of both Markdown bodies are listed with U3's reader, all levels, in order, without those in code blocks. The lists
      must have the same length and the same level at every position; a passing translation has that (U3 BR2.1).
      The renderer makes two sections itself, in the page's language, and leaves them out of the body: those whose English level 2 heading is
      Reader Intelligence Guide or Article Sources. If such a heading is number k in the English list, the Swedish section that starts at
      heading number k is left out, up to the next level 2 heading or the end. A section the English body lacks is not looked for.
      Then both remaining bodies are rendered, the English one exactly as for the English page. The ids of the h1 to h6 elements of its
      rendered body, in document order, go to the Swedish elements in the same order.
    violation: lists that differ, before or after rendering, fail the render, naming the file and the first position that differs
    source: FR6.2

  - id: BR2.4
    statement: Both pages of an article are checked before the pull request is made.
    category: validation
    applies_to: PublishArticle
    trigger: both pages are rendered
    logic: >
      Both files exist; each has its language on the html element, one h1 with text, and a description; no two ids are the same; every link
      to an anchor has its target; the Swedish page has as many headings in the article text as the English one; HTMLHint, with the
      repository's rules, reports no error.
      This stands in for the checks that do not start by themselves on a pull request opened with the built-in token (Q3).
    violation: the article is left out, page-check-failed
    source: FR7.1, FR6.2

  - id: BR2.5
    statement: Articles dated 2026-12-15 or later get none of the fixed political facts.
    category: policy
    applies_to: PublishArticle
    trigger: rendering a page, by the newsroom or by the site build
    logic: >
      IF the date is 2026-12-15 or later THEN the renderer adds no party facts or term explanations to the text and no political context box,
      in either language. Earlier articles keep them.
    violation: not applicable
    source: FR6.2, Q5

  # BR3 - the pull request
  - id: BR3.1
    statement: A date has at most one open newsroom pull request.
    category: constraint
    applies_to: OpenPullRequest
    trigger: at least one article is prepared
    logic: >
      The branch is newsroom/<run date>. Look for an open pull request from that branch in this repository into main, opened by the workflow.
      A pull request from a fork with the same branch name is not it. IF found THEN update it. Otherwise open a new one.
      A closed or merged pull request is never opened again. A branch without an open pull request, left after a merge, a close or a run whose
      pull request GitHub refused, is replaced whole under BR3.4, and nothing is kept from it.
    violation: an open pull request from that branch by someone else fails the job before anything is pushed
    source: FR7.1, Q2, Q4

  - id: BR3.2
    statement: An update keeps the articles of earlier runs that the new run does not replace.
    category: policy
    applies_to: KeptArticle
    trigger: the date's pull request is open
    logic: >
      For each of the unit's five types that this run has not prepared: IF its folder for the date or one of its two pages on the branch differs
      from the branch's own starting point on main THEN take the folder and both pages as they stand there, the maintainer's changes included.
      A removed folder counts as a change and stays removed. Every other changed file on the branch is not taken, also one in another
      folder of the date; the summary names those files, so that nothing disappears unseen.
    violation: not applicable
    source: FR7.1, Q2

  - id: BR3.3
    statement: The pull request changes only article folders of the run date and their pages.
    category: constraint
    applies_to: PublishPlan
    trigger: before the commit
    logic: >
      Allowed are analysis/daily/<run date>/<type>/ and news/<run date>-<type>-en.html and -sv.html, for the types of this unit.
      IF any other path is changed THEN stop. The news index is not among them: every deploy makes it again from all articles (Q6, which
      changes FR7.1). No step above should change another path; this is a last check in case the code has a fault.
    violation: the job fails before the commit
    source: FR7.1, FR7.3, Q6

  - id: BR3.4
    statement: A push replaces only the branch state that was read.
    category: constraint
    applies_to: OpenPullRequest
    trigger: pushing the branch
    logic: >
      At the start of the job, read where the remote branch newsroom/<run date> stands: a commit, or absent. This is read always, also without
      an open pull request. The branch is made as one commit on the run's base commit and pushed with the condition that the remote branch
      still stands where it was read. The workflow pushes to no other branch and never merges, approves or turns on automatic merging.
    violation: when someone pushed in between, the job fails and changes nothing; starting the publish job again reads the new state
    source: FR7.3, FR7.5

  - id: BR3.5
    statement: Publishing can be repeated without spending money or making a second pull request.
    category: constraint
    applies_to: PublishPlan
    trigger: the publish job is started again for the same run
    logic: >
      Three cases. "Re-run failed jobs" after a failed publish: publish takes analyse's finished folder, so no Claude call is made, and it
      updates the date's pull request or opens it when there is none. "Re-run all jobs", or re-running analyse: analyse refuses to call Claude
      (U1), so nothing is published. A new start of the workflow: a new run that spends money and replaces articles of the same date (BR1.4).
    violation: not applicable
    source: FR7.1, FR7.3

  # BR4 - the summary
  - id: BR4.1
    statement: The summary gives the cost, the specialists and everything that was not published.
    category: policy
    applies_to: PullRequestSummary
    trigger: the pull request is opened or updated
    logic: >
      From the run log: calls, tokens and cost per agent and in total, marked as estimates from list prices; per article its title,
      the specialists that answered and those that did not, attempts and cost; every skipped, dropped or left-out article with reason and
      detail; the window, the documents per type and the sources that failed. It also links to the run, says what was replaced and kept,
      gives the change classification (Normal), and says that AI wrote the text and that a person must review it before it is merged.
      It tells the maintainer that a correction belongs in the part files and in article.sv.md, because the build makes article.md again.
    violation: not applicable
    source: FR7.2, NFR6

  - id: BR4.2
    statement: Text from outside this code is shown as plain text.
    category: constraint
    applies_to: PullRequestSummary
    trigger: building the summary
    logic: >
      Titles, reasons, details and notes go through U4's markdownCell. The pull request's title holds only the date and the number of articles in
      the pull request, kept ones included. The commit message holds only the types, the date, the run and a Signed-off-by line for
      github-actions[bot]; the maintainer's review and merge is the human sign-off. No such text is part of a command line.
    violation: not applicable
    source: FR7.2

  - id: BR4.3
    statement: Each run has its own section, newest first.
    category: policy
    applies_to: PullRequestSummary
    trigger: an open pull request is updated
    logic: >
      The run's section stands between two hidden marks that hold the run id. A section with the same run id is replaced; others stay below.
      Text outside the marks, which the maintainer wrote, is kept as it is, below the newest section.
      The text is at most 60,000 characters; the oldest sections are left out first, and one line says so. The newest section alone is cut in
      its detail texts, never in the cost totals.
    violation: not applicable
    source: FR7.2, Q2

  # BR5 - the workflow
  - id: BR5.1
    statement: The run is started by hand, with an optional date and an election choice.
    category: policy
    applies_to: PublishPlan
    trigger: the maintainer starts the workflow
    logic: >
      Inputs: date (text, may be empty) and election (yes or no, default no). Their values reach collect as environment variables
      (NEWSROOM_TRIGGER, NEWSROOM_DATE, NEWSROOM_ELECTION) and collect checks them (U2). They never stand in a shell line.
      The jobs run only from main.
    violation: a bad date fails collect before any fetch
    source: FR8.1

  - id: BR5.2
    statement: The first version has no schedule; it comes in a second pull request after three measured runs under $4 each.
    category: policy
    applies_to: PublishPlan
    trigger: merging this unit
    logic: >
      The workflow file has no schedule trigger, and its opening comment gives the line to add: 06:00 UTC, Monday to Friday, cron 0 6 * * 1-5.
      A test fails when a schedule is there. The second pull request adds that line and changes the test to expect exactly it.
      A scheduled start sets NEWSROOM_TRIGGER to scheduled and has no date and no election, and that is built and tested now.
    violation: not applicable
    source: FR8.2, FR8.3

  - id: BR5.3
    statement: Runs wait for each other and never overlap.
    category: constraint
    applies_to: PublishPlan
    trigger: a second run is started
    logic: one concurrency group for the whole workflow, without cancelling the running one. GitHub keeps one waiting run; a newer one takes its place.
    violation: not applicable
    source: FR8.5

  - id: BR5.4
    statement: Three jobs hand over the run folder as an artifact, and each runs only when the one before succeeded.
    category: policy
    applies_to: PublishPlan
    trigger: a job ends
    logic: >
      collect, then analyse, then publish. Each job uploads the whole run folder, also when it failed, so the run log is always kept, for 90
      days. The artifacts are named newsroom-collect, newsroom-analyse and newsroom-publish, and a repeated job overwrites its own.
      Analyse downloads newsroom-collect and publish downloads newsroom-analyse, in a first and in a repeated attempt, so a repeated publish
      starts from what analyse left and not from its own failed attempt. Every job sets NEWSROOM_RUN_DIR, and analyse and publish use the commit
      collect used. Each job stops after at most 60 minutes.
    violation: a failed job ends the run; nothing is published
    source: FR7.3

  - id: BR5.5
    statement: Only the publish job can write to the repository.
    category: constraint
    applies_to: PublishPlan
    trigger: always
    logic: >
      The workflow gives no permission by default. collect and analyse get read access to the contents. publish gets write access to contents
      and pull requests, through GitHub's built-in token (Q3), which only the steps for git and pull requests receive.
    violation: a workflow test fails
    source: FR7.3, FR10.3, Q3, Q4

  - id: BR5.6
    statement: Only the analyse job sees the Anthropic key, and only from the environment newsroom.
    category: constraint
    applies_to: PublishPlan
    trigger: always
    logic: >
      The analyse job names the environment newsroom, and its one step that runs analyse gets ANTHROPIC_API_KEY from it. No other job names
      the environment or a secret. Installing packages happens without the key.
    violation: a workflow test fails
    source: FR10.2

  - id: BR5.7
    statement: Every job pins its actions, starts with harden-runner and reaches only listed hosts.
    category: constraint
    applies_to: PublishPlan
    trigger: always
    logic: >
      Every action is pinned to a full commit SHA with the version beside it; harden-runner is the first step and blocks every host that is not listed
      for that job. Checkout keeps no token on disk.
    violation: a workflow test fails
    source: FR10.3

  - id: BR5.8
    statement: The old newsroom workflows lose their schedules and stay in the repository.
    category: policy
    applies_to: PublishPlan
    trigger: merging this unit
    logic: >
      Remove the schedule from the source and the compiled file of the 13 workflows that have one: committee-reports, evening-analysis,
      interpellations, month-ahead, monthly-review, motions, propositions, quarter-ahead, realtime-monitor, translate, week-ahead,
      weekly-review and year-ahead. election-cycle has none. A start by hand stays possible in the files. The workflow README says so.
      A test checks that no news-*.md or news-*.lock.yml has a schedule.
    violation: not applicable
    source: FR8.4

  - id: BR5.9
    statement: The newsroom's instructions ask only for English and Swedish.
    category: constraint
    applies_to: PublishPlan
    trigger: always
    logic: a test reads the role guides and every fixed instruction text of scripts/newsroom and fails when one names another of the site's 14 languages or asks for 14 languages.
    violation: the test fails
    source: FR6.2, Q4, NFR9
```

## Rules summary

| Rule | In short |
|---|---|
| BR1.1 to BR1.4 | Only ready articles, only their named files, only when the build makes the same text; a new one replaces the old one |
| BR1.5, BR1.6 | Never anything from a test stand-in; one bad article does not stop the others |
| BR2.1, BR2.5 | From 2026-12-15: only the order list's files, and no fixed political facts |
| BR2.2 to BR2.4 | A wholly Swedish page with the English anchors; both pages checked |
| BR3.1 to BR3.5 | One open pull request per date, only article files, never a merge, safe to repeat |
| BR4.1 to BR4.3 | Cost, specialists and reasons, as plain text, newest run first |
| BR5.1 to BR5.4 | Started by hand, no schedule yet, one at a time, three jobs |
| BR5.5 to BR5.9 | Least permission, one job with the key, pinned actions, old schedules gone, two languages |
