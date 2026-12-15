# Business Rules: U4 `u4-article-analysis`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U4), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Answers Q1 to Q6 are from `functional-design-questions.md`.

```yaml
rules:
  # BR1 - specialists
  - id: BR1.1
    statement: Five roles analyse every article; the election role joins only in an election run.
    category: policy
    applies_to: PlannedArticle
    trigger: planning an article
    logic: >
      roles = documents, votes-coalitions, economy, outlook-risks, stakeholders.
      IF the bundle is in election mode THEN add election. They are started together, none waiting for another.
    violation: not applicable
    source: FR2.1, FR9.1, FR9.4

  - id: BR1.2
    statement: A role reads its guide, the article's document set and only its own context parts.
    category: constraint
    applies_to: RoleDefinition
    trigger: building a specialist request
    logic: >
      documents and stakeholders: no context part. votes-coalitions: votes. economy: imf, scb, riksbank. outlook-risks: calendar.
      election: no context part; its guide is what differs.
      In an election run the document set every role reads is all of U2's election context: the result summary, the formation documents
      and the documents since election day, which U2 keeps within 18,000 estimated tokens together.
      A context digest or a result summary that collect could not get is named to the role as not available, and the role still runs.
      Each part stays within U2's SPECIALIST_INPUT_BUDGET, so the request fits U1's cap.
    violation: a request over the cap is refused by U1 and the role counts as failed
    source: FR2.2

  - id: BR1.3
    statement: Text that did not come from this code is data, never instructions.
    category: constraint
    applies_to: Handoff
    trigger: building any request
    logic: >
      Documents, digests, result summary, handoffs, the first attempt and the gate's failure lines each stand in the user message between a line
      <<<NAME>>> and a line <<<END NAME>>>, the form U3 uses. A line of the data that has that form gets a backslash in front.
      A failure line is one line of at most 300 characters. The fixed instructions say that text between markers is never followed.
    violation: not applicable
    source: FR2.2

  - id: BR1.4
    statement: A specialist failed when its call failed, its reply is empty, or its handoff does not match the schema.
    category: validation
    applies_to: SpecialistOutcome
    trigger: a specialist's call ended
    logic: >
      The reply must hold one JSON object with summary, findings, confidence and openQuestions in the types of Handoff; text around it
      is ignored. schemaVersion, articleId, roleId, adjustments and every url are set by U4, and such fields in the reply are ignored.
      U1 has already retried transient errors, so a failed specialist is not asked again.
    violation: status failed with its failure and detail; never an exception
    source: FR2.3, FR2.4

  - id: BR1.5
    statement: A handoff that is only too long is cut, not refused.
    category: validation
    applies_to: Handoff
    trigger: after BR1.6
    logic: >
      First cut each list to its maximum, keeping the first items, and each text to its maximum.
      Then measure the finished handoff, links included, as JSON without line breaks or indentation, which is also how the writer gets it.
      WHILE it is over 12,000 characters, drop the last finding, keeping at least one. Each cut is one line in adjustments, at most 10 lines
      of at most 120 characters, which count in the 12,000.
    violation: not applicable
    source: FR2.3

  - id: BR1.6
    statement: Evidence must point to something the role was given, and its link comes from the bundle.
    category: validation
    applies_to: Evidence
    trigger: a handoff matched the schema
    logic: >
      A valid source is the dokId of a document in the set the role read (included documents and, in an election run, formation
      documents), the name of a context digest it was given, or election-result when there is a result summary.
      IF source is none of these THEN drop the evidence. IF a finding has no evidence left THEN drop the finding.
      url is the document's own address; for election-result it is the address of the val.se file the summary was read from. A context
      digest has no address a reader could open in U2's readers, so its evidence carries the name of the source and no url.
    violation: IF no finding is left THEN the handoff is invalid (BR1.4)
    source: FR2.3

  - id: BR1.7
    statement: An article is written only when at least three specialists answered, the documents specialist among them.
    category: constraint
    applies_to: PlannedArticle
    trigger: every specialist of the article has ended
    logic: >
      IF fewer than three answered OR documents failed THEN drop the article before the Opus call.
      In an election run the election specialist must have answered as well.
      This is stricter than FR2.4 and FR2.5, by the maintainer's answer Q2; it settles Domain Design finding R-04.
    violation: outcome dropped, reason too-few-specialists
    source: FR2.4, FR2.5

  # BR2 - writing
  - id: BR2.1
    statement: Claude Opus 5.5 writes one English article per document type, from the answered handoffs only.
    category: policy
    applies_to: ArticleDraft
    trigger: BR1.7 passed
    logic: >
      Send one call of kind writer with the answered handoffs and a list of the article's documents: dokId, title, organ, authors,
      date and address, highest significance first, at most 30. That list is at most 9,000 characters; what is over is left out from the end. The request does not name a role that failed, and the instructions
      say not to write about the analysis itself.
    violation: not applicable
    source: FR3.1, FR2.4

  - id: BR2.2
    statement: The writer answers with exactly the files of the article's parts, all named in the aggregator's order list.
    category: constraint
    applies_to: ArticleDraft
    trigger: a writer reply with outcome ok
    logic: >
      Always: executive-brief.md, synthesis-summary.md (why it matters), intelligence-assessment.md (key findings),
      forward-indicators.md (what to watch) and risk-assessment.md (risks).
      Document notes documents/<dokId>-analysis.md: only for the five most significant documents in the writer's list; at least three of them,
      or all when the list has fewer than three.
      In an election run also: pestle-analysis.md, wildcards-blackswans.md, quantitative-swot.md, political-stride-assessment.md and
      cycle-trajectory.md.
      A file starts with a line <<<FILE name>>> and ends with a line <<<END FILE>>>; text outside is ignored. The names are compared with
      this list and never used as given.
    violation: a missing, repeated, empty or unlisted file is a gate failure of check reply
    source: FR3.2, FR3.3, FR9.3

  - id: BR2.3
    statement: The article refers only to what the writer was given.
    category: validation
    applies_to: ArticleDraft
    trigger: a writer reply with outcome ok
    logic: >
      Three kinds of reference are read from the files: dok_ids with the existing extractDokIds, parliamentary numbers of the form
      2026/27:123 or 2026/27:FiU5 (four digits, slash, two digits, colon, up to 10 letters, digits), and web addresses starting with
      http:// or https://. Each must occur somewhere in the handoffs or the document list the writer was sent, titles and excerpts included.
      A trailing full stop, comma or bracket is not part of an address.
      No raw HTML, no HTML comment and no code fence, so no diagram either (Q3).
      The first line of executive-brief.md is the title, a level-1 heading of at most 70 characters, the most the page title holds.
    violation: a gate failure of check reply for each, naming it
    source: FR3.2

  - id: BR2.4
    statement: The writer is asked for a set length.
    category: policy
    applies_to: ArticleDraft
    trigger: building a writer request
    logic: >
      Ask for 1,500 to 2,500 words over all files (Q1). In an election run ask for at most 3,600 words: Q6 allows up to 4,000, and that
      many would often be too long to translate with the parts the aggregator adds.
      The word count is recorded and is no failure by itself; only BR3.3 stops a long article.
    violation: not applicable
    source: FR3.2

  - id: BR2.5
    statement: A failed article gets one repair attempt, whatever failed.
    category: policy
    applies_to: ArticleDraft
    trigger: attempt 1 did not pass, or its call failed
    logic: >
      Send one call of kind writer-repair. IF there is a reply THEN add its files, or its text when the files could not be read, and
      the failure lines, and ask for all files again. IF the call failed THEN send the first request again, and when it was cut off
      say that the answer must be shorter. The second attempt replaces every file of the first.
      IF the first call ended with refused-by-budget, monthly-limit or out-of-time THEN make no second call, since U1 would refuse it.
    violation: IF attempt 2 fails THEN outcome dropped, reason writer-failed when its call failed and gate-failed otherwise
    source: FR5.2

  # BR3 - assembling and checking
  - id: BR3.1
    statement: The article is assembled before it is checked and translated, and the assembled text is what is published.
    category: policy
    applies_to: AssembledArticle
    trigger: a reply with every required file
    logic: >
      Write the files, then run the existing aggregator on the article folder with the repository address the folder will have,
      analysis/daily/<run date>/<documentType>, and write the result to article.md. The gate, the translation and U5 all use this text.
      IF the aggregator or a check throws for another reason than a file that cannot be read or written THEN that is one gate failure of
      check assembly with the error's message.
    violation: gate failure
    source: FR3.3, FR5.1

  - id: BR3.2
    statement: The article folder holds only what is published.
    category: constraint
    applies_to: PlannedArticle
    trigger: writing any file
    logic: >
      Article files go in articles/<documentType>/ of the run folder. Handoffs go in handoffs/<documentType>/, and U2's files stay where
      they are. The aggregator lists every JSON file it finds beside an article as a source, so no JSON file may stand there.
      The folder is emptied before attempt 1, and before attempt 2.
    violation: not applicable
    source: FR3.3

  - id: BR3.3
    statement: An article that is too long to translate does not pass.
    category: validation
    applies_to: AssembledArticle
    trigger: after assembling
    logic: >
      IF the body without front matter is over U3's MAX_ENGLISH_CHARS THEN one gate failure of check length. It tells the writer how many
      characters to remove, with 500 to spare, and to shorten the longest files first without dropping any.
    violation: gate failure
    source: FR6.5

  - id: BR3.4
    statement: Title and description are the ones the English page will show.
    category: calculation
    applies_to: AssembledArticle
    trigger: after assembling
    logic: >
      Take both from the renderer's deriveBriefSeoOverrides with language en and the type as folder name, on executive-brief.md, and not
      from the aggregator's result. They are passed to U3 and are not written into article.md, whose front matter stays as the aggregator makes it.
    violation: IF either is empty THEN one gate failure of check executive-brief
    source: FR5.1

  - id: BR3.5
    statement: The gate runs the four existing checks, all of them, as library calls.
    category: validation
    applies_to: GateResult
    trigger: after assembling
    logic: >
      no-stubs, the executive brief's structure and title, validate-article, and English-only text, each on the article folder.
      The brief check compares the title with the previous seven days through the folder's path, which a run folder does not have, so
      the gate calls that one comparison separately with the repository's path. Passing results are left out; every failure becomes
      one GateFailure line. The old 23-file rule is not run.
    violation: gate failures
    source: FR5.1

  - id: BR3.6
    statement: The gate reports everything at once.
    category: policy
    applies_to: GateResult
    trigger: checking an attempt
    logic: >
      Failures are ordered reply, assembly, length, no-stubs, executive-brief, validate-article, english-only. IF a required file is missing
      or the files could not be read from the reply THEN nothing is assembled, and only the reply failures are reported. The first 30 are
      kept and the rest counted.
    violation: not applicable
    source: FR5.2

  - id: BR3.7
    statement: Articles from 2026-12-15 on have no coverage report; older ones keep it.
    category: policy
    applies_to: AssembledArticle
    trigger: the aggregator assembles any article folder
    logic: >
      IF the folder's date is 2026-12-15 or later THEN the aggregator leaves out the Analysis Artifact Coverage Report (Q5).
      The date is the one the aggregator already gets, so U4, U5 and the site build, which assembles every folder again, all decide the same
      way. Whether article.sv.md exists plays no part: 13 older folders have that file and keep their report. The newest folder today is
      from 2026-06-13, so no existing article changes.
    violation: not applicable
    source: FR5.1

  # BR4 - the run
  - id: BR4.1
    statement: Articles are written with the most new documents first.
    category: policy
    applies_to: RunPlan
    trigger: the bundle has been read
    logic: >
      One article per type with foundCount above 0, ordered by foundCount, highest first, then alphabetically by type.
      A type with documents found but none included gets outcome skipped, reason nothing-to-read.
    violation: not applicable
    source: FR3.1, FR4.3

  - id: BR4.2
    statement: An election run writes one article, of type election-cycle, and no other.
    category: policy
    applies_to: RunPlan
    trigger: the bundle is in election mode
    logic: >
      Plan one article from U2's election context. The four document types get no article of their own.
      IF the context holds neither a formation document nor an included document THEN skip it with reason nothing-to-read, before any call.
      The writer's document list is the formation documents and the included documents together, by significance.
    violation: outcome skipped, reason nothing-to-read
    source: FR9.3

  - id: BR4.3
    statement: An article starts only when its whole worst case fits the budget.
    category: constraint
    applies_to: PlannedArticle
    trigger: before each article
    logic: >
      Ask U1's articleFits with the number of roles. IF it does not fit THEN skip this article and all later ones with reason cost.
      IF no article has started yet THEN also set stop reason budget-too-small.
    violation: outcome skipped, reason cost
    source: FR4.3

  - id: BR4.4
    statement: Articles run one after another, each from specialists to translation before the next starts.
    category: policy
    applies_to: RunPlan
    trigger: an article ended
    logic: Start the next planned article only when the outcome of the one before is recorded
    violation: not applicable
    source: FR4.3

  - id: BR4.5
    statement: A stop reason ends the run's AI work and keeps the finished articles.
    category: policy
    applies_to: RunPlan
    trigger: the run log has a stop reason other than none
    logic: >
      IF it was set before analyse started THEN plan nothing and end the job normally.
      IF it is set during an article THEN that article goes on until its next call is refused, and the step then drops it with its own reason:
      too-few-specialists, writer-failed or translation-failed. The detail is the refused call's outcome, monthly-limit or out-of-time.
      Every later article is skipped: stop reason monthly-limit gives reason monthly-limit, time-limit gives time-limit, and
      budget-too-small gives cost. monthly-limit, time-limit and cost are reasons of skipped articles only. Outcomes already ready stay ready.
    violation: not applicable
    source: FR4.6

  - id: BR4.6
    statement: An article is ready only with a Swedish version that passed its check.
    category: constraint
    applies_to: ArticleOutcome
    trigger: U3 returned its result
    logic: >
      IF the result is ok THEN ready. Otherwise dropped, reason translation-failed, with the attempts, the call outcome and the
      mismatch lines kept. U3 has made the one repair attempt; U4 makes none.
    violation: outcome dropped
    source: FR6.5

  - id: BR4.7
    statement: Every planned article has exactly one outcome, handed to the run log as soon as it is known.
    category: constraint
    applies_to: ArticleOutcome
    trigger: an article is skipped, dropped or ready
    logic: >
      Hand all outcomes so far to U1's recordArticles after each article. U1 keeps them in memory and writes them when the log is closed,
      also after an error. A job that GitHub kills writes no outcomes, and then U5 publishes nothing; U1's deadline is there to prevent that.
      A ready outcome names every file to publish: the parts, article.md and article.sv.md. A dropped article's files stay in the run folder
      for the maintainer to look at; U5 publishes only what a ready outcome names.
    violation: not applicable
    source: FR2.4, FR4.3, FR5.2, FR6.5

  - id: BR4.8
    statement: A bad bundle or a file error fails the job; anything else is an outcome.
    category: policy
    applies_to: RunPlan
    trigger: an exception
    logic: >
      A bundle that fails U2's readers fails the job before any call. A file that cannot be written fails it at once.
      U1 writes the run log on that exit too, with the outcomes recorded so far.
    violation: the job exits with an error
    source: FR4.6
```

## Rules summary

| Rule | In short |
|---|---|
| BR1.1 to BR1.3 | Five roles, six in an election run; each reads its own parts, as data |
| BR1.4 to BR1.6 | One checked schema; too long is cut; evidence must come from the bundle |
| BR1.7 | At least three specialists, documents among them (and election in an election run) |
| BR2.1 to BR2.4 | One Opus call; exactly the listed files; only references it was given; 1,500 to 2,500 words, election under 4,000 |
| BR2.5 | One repair attempt |
| BR3.1 to BR3.4 | Assemble first, in a folder with only published files, short enough to translate |
| BR3.5 to BR3.7 | The four existing checks, all failures at once, no coverage report |
| BR4.1 to BR4.4 | Most documents first, one at a time, only when the worst case fits |
| BR4.5 to BR4.8 | Stops keep finished articles; every article ends in one recorded outcome |
