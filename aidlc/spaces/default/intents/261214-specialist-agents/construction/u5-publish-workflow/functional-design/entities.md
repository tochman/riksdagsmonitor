# Entities: U5 `u5-publish-workflow`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U5), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements: FR5.3, FR6.2, FR7.1 to FR7.5, FR8.1 to FR8.5, FR10.2, FR10.3) and `inception/domain-design/components.md` (components: ArticlePublisher). Answers Q1 to Q6 are from `functional-design-questions.md`. ArticleOutcome belongs to U4, the run log to U1 and the collect report to U2; they are only used here.

```yaml
entities:
  - name: PublishPlan
    owner: ArticlePublisher
    description: What this run publishes, worked out from the run log before anything is written.
    attributes:
      - { name: runId, type: text, required: true }
      - { name: runDate, type: date, required: true, description: "the bundle's run date, in Europe/Stockholm; the date of every article" }
      - { name: branch, type: text, required: true, constraints: "always newsroom/<runDate> (BR3.1)" }
      - { name: remoteTip, type: text, required: false, description: "the commit the remote branch stood at when the job started; absent when there was no branch (BR3.4)" }
      - { name: articles, type: list<PublishArticle>, required: true, min: 1, description: "one per ready outcome, in the run log's order; a run without one makes no plan (BR1.1)" }

  - name: PublishArticle
    owner: ArticlePublisher
    description: One ready article on its way into the pull request.
    attributes:
      - { name: articleId, type: text, required: true, unique: true }
      - { name: documentType, type: enum, required: true, allowed: [propositions, motions, committeeReports, interpellations, election-cycle] }
      - { name: source, type: path, required: true, description: "the outcome's folder in the run folder" }
      - { name: target, type: path, required: true, constraints: "always analysis/daily/<runDate>/<documentType>" }
      - { name: files, type: list<path>, required: true, description: "the outcome's files, and nothing else (BR1.2)" }
      - { name: pages, type: list<path>, required: true, constraints: "exactly news/<runDate>-<documentType>-en.html and -sv.html" }
      - { name: replaces, type: enum, required: true, allowed: [nothing, published-article, open-pull-request], description: "what stood there before (BR1.4)" }
      - { name: status, type: enum, required: true, allowed: [prepared, left-out] }
      - { name: leftOutReason, type: enum, required: false, allowed: [files-invalid, assembly-differs, render-failed, page-check-failed], constraints: "present exactly when left-out" }
      - { name: detail, type: text, required: false, max: 200 }
    relationships:
      - { to: ArticleOutcome, cardinality: one-to-one, direction: "made from a ready outcome of U4" }

  - name: KeptArticle
    owner: ArticlePublisher
    description: An article of an earlier run that is already in the date's open pull request and that this run does not replace (BR3.2).
    attributes:
      - { name: documentType, type: enum, required: true }
      - { name: target, type: path, required: true }
      - { name: pages, type: list<path>, required: true }

  - name: OpenPullRequest
    owner: ArticlePublisher
    description: The date's open newsroom pull request, when there is one.
    attributes:
      - { name: number, type: integer, required: true }
      - { name: body, type: text, required: true }
    constraints:
      - from this repository, not a fork; head branch is the plan's branch; base branch is main; opened by the workflow (BR3.1)

  - name: PullRequestSummary
    owner: ArticlePublisher
    description: What the maintainer reads first in the pull request (FR7.2).
    attributes:
      - { name: runId, type: text, required: true, description: "marks the run's section, so a repeated publish replaces it (BR4.3)" }
      - { name: articles, type: table, required: true, description: "type, title, status, reason, specialists that answered, attempts, cost" }
      - { name: costs, type: table, required: true, description: "calls, tokens and cost per agent, and the total" }
      - { name: notPublished, type: list<text>, required: true, description: "skipped, dropped and left-out articles with their reason and detail" }
      - { name: kept, type: list<KeptArticle>, required: true }
      - { name: collected, type: text, required: true, description: "window, documents per type, sources that failed" }
    relationships:
      - { to: PublishArticle, cardinality: one-to-many }

  - name: PublishReport
    owner: ArticlePublisher
    description: How publishing ended; the field `publish` in the run log.
    attributes:
      - { name: outcome, type: enum, required: true, allowed: [opened, updated, nothing-to-publish, failed] }
      - { name: pullRequest, type: integer, required: false, description: "present when opened or updated" }
      - { name: articles, type: list<PublishArticle>, required: true, description: "id, status and reason only" }
      - { name: reason, type: text, required: false, max: 200, description: "why nothing was published, or the error type" }

  - name: OriginMark
    owner: RunCoordinator
    description: Whether a job used the real outside services; written into the run log at the start of collect (`sourcesFrom`) and analyse (`claudeFrom`) (BR1.5).
    attributes:
      - { name: value, type: enum, required: true, allowed: [live, stand-in] }
```

## Summary

A PublishPlan holds one PublishArticle per ready ArticleOutcome. Each is prepared or left out with a reason. The prepared ones, with any KeptArticles from the date's OpenPullRequest, make the branch. The PullRequestSummary tells the maintainer what the run did and cost, and the PublishReport records it in the run log. The OriginMarks say that nothing in the run came from a test stand-in.
