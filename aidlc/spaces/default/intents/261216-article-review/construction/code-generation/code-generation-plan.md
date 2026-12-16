# Code Generation Plan: Independent Review of Each Article (US-0209)

## Summary

- Builds: two AI reviewers for each newsroom article, their findings in the pull request, draft pull requests, and a weekly review started by hand
- Touches: a new folder `scripts/newsroom/review/`, the newsroom's analyse, claude and publish code, and a new workflow `newsroom-weekly-review.yml`
- Tests: about 45 unit and contract tests, with fakes and no AI cost, plus updates to the existing newsroom tests

Requirements: `../../inception/requirements-analysis/requirements.md`. Code knowledge: `../../inception/reverse-engineering/developer-scan.md`. The whole plan implements story US-0209.

## Design decisions

### D1. The reviews run in `translate()`, after the translation has passed

`analyse/article.ts` calls one function, `reviewArticle`, after `evidence.json` is written. It starts both reviewers at once and waits for both. It never stops the article: every end of a call is an outcome. Only a file error or a fault in the code throws, as in the rest of analyse. Not chosen: a separate job, because it needs the Claude key in a second job and a change to `newsroom.yml`.

### D2. New code goes in `scripts/newsroom/review/`

| File | What it holds |
|---|---|
| `outcome.ts` | Types, closed lists, maximum sizes and guards of a review outcome, and the one question the publish job asks: does this outcome need a draft? Imports only other light guard and text modules, because the push step loads it |
| `guides.ts`, `guides/*.md` | Reads and checks the guides `cold-reader.md`, `source-reviewer.md` and `weekly-reader.md`, the same way as the specialists' guides, before the first call |
| `request.ts` | Builds the two requests. Everything from outside stands in `dataBlock`s |
| `report.ts` | Reads a reply: one JSON object, known fields only, capped texts, redacted |
| `review.ts` | Runs both reviewers and writes `reviews/<type>/<reviewer>.json` in the run folder |
| `weekly/week.ts`, `weekly/articles.ts`, `weekly/report.ts`, `weekly/job.ts` | The weekly review |

Entry file: `scripts/newsroom/weekly-review.ts`.

### D3. A review outcome travels in the run log

`ArticleOutcome` gets `reviews`, a list with one entry per reviewer:

- `reviewer`: `cold-reader` or `source-reviewer`
- `status`: `reported` or `missing`; `detail` says why it is missing
- `understood`: the cold reader's account (at most 800 characters)
- `findings`: each with `grade` (A, B, C), `kind`, `quote` (at most 300), `quoteFound`, `explanation` (at most 400)
- `leftOut`: how many findings went beyond the maximum of 15, per grade

Kinds: `unsupported`, `cannot-be-checked`, `smoothed-disagreement`, `judges-politics`, `cannot-be-false`, `unclear`, `hesitation`, `other`.

A `ready` article must have exactly one entry per reviewer, so a forgotten review can never pass for a clean one. Findings are sorted A, B, C before the cut to 15, so an A finding is the last to be cut. If one reviewer has more than 15 A findings, the pull request says how many more there are and where they are kept (`reviews/` in the run folder). This is the only case where an A finding is not written out, and the pull request is a draft then anyway.

Rules made by code and not left to the model:

- `cannot-be-checked` with grade A becomes B (FR3.2).
- A quotation is compared with the article without regard to line breaks, repeated spaces and Markdown marks. If it is not there, `quoteFound` is false and the finding stays (FR2.6).
- A reply without a valid list of findings is a missing review, never "no findings".

### D4. Two new call kinds, and one for the weekly review

| Kind | Model | Most input | Most output | Worst case |
|---|---|---|---|---|
| `cold-review` | Sonnet 5.5 | 18,000 | 6,000 | about $0.11 |
| `source-review` | Sonnet 5.5 | 70,000 | 8,000 | about $0.26 |
| `weekly-review` | Sonnet 5.5 | 160,000 | 8,000 | about $0.48 |

The first two join the fixed list in `articleWorstCaseMicros`. An article's worst case becomes about $2.72, and $2.86 in the election run, under the $2.90 of NFR1. A contract test, like `limits.contract.test.ts`, shows that the largest possible input fits each cap. If 70,000 is too small, it may be raised as long as NFR1 holds. The material is never cut to make it fit. The agents are named `cold-reader`, `source-reviewer` and `weekly-reader`, which puts their cost in the run log and the pull request's cost table without more code.

### D5. Drafts

- `findPullRequest` also returns `draft` and `nodeId`. `openPullRequest` takes `draft`. A new `convertToDraft` sends GitHub's GraphQL mutation `convertPullRequestToDraft` through `gh api graphql`, with the query and variables on standard input, and checks that the answer says `isDraft: true`.
- A draft is needed when an article that is really in this pull request (`prepared`, not `left-out`) has an A finding or a missing review.
- **An existing pull request:** it is made a draft before its text is changed. It is left alone when its text already has this run's section, because then the publish job is being repeated and the maintainer may have marked it ready (FR5.4).
- **When GitHub refuses the draft:** the text is still written, with a fixed warning line in this run's section, and the job then fails with the new error code `pull-request-draft`. The warning line also tells a repeated job that the draft is still owed, so the repeat tries again instead of passing (FR5.5).
- **A new pull request whose draft is refused:** it is opened as an ordinary one with the warning line, and the job fails the same way.
- Nothing marks a pull request as ready.

### D6. Findings in the pull request

For each article of the run, after the article table: which reviews are missing and why, the cold reader's account, then one table sorted A, B, C with grade, kind, reviewer, passage and explanation. Every text from a model goes through `markdownCell`. One line says that the findings are about the text as the run wrote it.

When the whole text is over 60,000 characters, it is shortened in this order: older runs' sections, C findings, B findings, then long texts are cut short. Each step that leaves findings out says how many. The maintainer's own text is still cut last, as today.

### D7. The weekly review

- **Started by hand** with a required input `week`, such as `2026-W51`. Anything but a real ISO week is refused before any cost.
- **Articles:** `analysis/daily/<date>/<type>/article.md` with a date in that week, from 2026-12-15 on (`isNewsroomDate`), sorted by date and type. Withdrawn articles in `data/article-changes.json` are left out, with the rules the article feed already has.
- **Fewer than two:** no call, exit code 0, and the reason on the run's page.
- **One call** through the existing gateway, with the existing `BudgetGuard` and `ceilingMicros` at $0.50. Too large an input ends the job with exit code 1 and a plain reason.
- **The answer:** a summary and findings of three kinds: `repeated-phrasing`, `tone-drift`, `party-balance`. Each has passages that name an article and quote it. A passage that names an article outside the week is dropped and counted.
- **The result:** the run's page, and `weekly-review.json` with the report, the articles read and the cost, kept 90 days as an artifact.
- **The workflow** `newsroom-weekly-review.yml` has one job, in the environment `newsroom`, on `main` only, with `contents: read`, `harden-runner` first with blocked outgoing traffic, and actions pinned to the same commits as in `newsroom.yml`. Its list of storage hosts is the same as in `newsroom.yml`, and a test compares the two.

### D8. Files that were here before and must change

Existing code and tests under `scripts/newsroom/` and `tests/newsroom/`, the opening comment of `.github/workflows/newsroom.yml` (comment only), `docs/NEWSROOM_COST.md` (the limits), `WORKFLOWS.md` (the new workflow), and `docs/features/epic-02-newsroom.md` (status). The three guides are the only new Markdown files; the maintainer approved them with the requirements.

## Steps

Each step with behaviour is done test first: Red (write the failing test, run it, record the failing output), Green, Refactor. Only new and edited test files are run.

- [x] **Step 1. Check the test runner.** Run the first command in `unit-test-instructions.md` on the unchanged tree and record the result.
- [x] **Step 2. Call kinds, limits and cost (Red, Green, Refactor).** Change `claude/limits.test.ts` and `claude/prices.contract.test.ts` first: the three new kinds, and the worst case at or under $2.90 with reviews included. Then `shared/types.ts`, `claude/limits.ts`, `claude/prices.ts`. *(FR1.5, NFR1, NFR2)*
- [x] **Step 3. Review outcome (Red, Green, Refactor).** `review/outcome.ts` with its guards and `needsDraft`; `analyse/outcome.ts` gets `reviews` and requires them when ready; fixtures in `tests/newsroom/` are updated. *(FR3.1, FR5.1, FR5.2, FR6.2)*
- [x] **Step 4. Guides.** Write `cold-reader.md` and `source-reviewer.md` with the grade table of FR3.1 word for word the same in both, and `guides.ts` with its test. Test first: a missing, empty or too long guide stops the job before any call, and both guides hold the same grades. *(FR2.1 to FR2.5, FR3.1)*
- [x] **Step 5. Requests (Red, Green, Refactor).** `review/request.ts`. Tests: the cold reader's request holds the article and nothing of the bundle or handoffs; the source reviewer's holds every document, digest and handoff whole, and the election result when there is one; outside text cannot end its data block. Contract test for the input caps. *(FR1.2 to FR1.4, NFR5)*
- [x] **Step 6. Reading a reply (Red, Green, Refactor).** `review/report.ts`. Tests: a good reply of each reviewer, A lowered to B for `cannot-be-checked`, a quotation that is not in the article, sorting and the cut at 15, and an unusable reply. *(FR2.1 to FR2.6, FR3.1, FR3.2, FR6.1)*
- [x] **Step 7. Running both reviewers (Red, Green, Refactor).** `review/review.ts`, then the call in `analyse/article.ts` and the guides read in `analyse/job.ts`. Extend `FakeGateway` and `FakeClient`. Tests: both run after the translation, one fails and the other still reports, an article that was dropped is not reviewed, the article's files are the same before and after, and reports are stored outside `articles/`. Add the reviews to the job summary. *(FR1.1, FR1.6, FR4.5, FR6.1, FR6.3, FR7.1, FR7.2, NFR3)*
- [x] **Step 8. Pull request text (Red, Green, Refactor).** `publish/pull-request-text.ts`. Tests: order A, B, C with the reviewer, the cold reader's account, no findings, a missing review, the line about the text as written, hostile text, and the shortening order with the numbers left out. *(FR4.1 to FR4.4, FR4.6, FR6.2, NFR5)*
- [x] **Step 9. Drafts (Red, Green, Refactor).** `publish/github.ts`, `publish/push.ts`, `publish/report.ts`, and `FakeGitHub` with drafts and GraphQL. Tests: a new draft, an open one made a draft, none without A findings, a repeated job after the maintainer marked it ready, a later run with a new A finding, a refused draft, and the repeat after a refused draft. *(FR5.1 to FR5.5)*
- [x] **Step 10. Weekly review (Red, Green, Refactor).** Everything in `review/weekly/`, its guide and the entry file. Tests: weeks around New Year and an invalid week, which articles count, fewer than two, too large, a good report with a dropped passage, a failed call, and the cost shown. *(FR8.1 to FR8.7, NFR2, NFR5)*
- [x] **Step 11. Weekly workflow (Red, Green).** `tests/workflows/newsroom-weekly-review.test.ts` first, copying the checks of `newsroom.test.ts`, then `newsroom-weekly-review.yml`. *(FR8.1, FR8.4, NFR4, NFR8)*
- [x] **Step 12. Import rules.** The push step still loads no package and no code that handles an article's text, and no module of `review/` runs a program or builds a Claude client. Test output is still refused with reviews in the run log. *(NFR4, NFR6)*
- [x] **Step 13. Checks.** Run every command in `unit-test-instructions.md`, then lint and type checks on the changed code. No `any`, no suppressions, no lowered threshold. *(NFR7)*
- [x] **Step 14. Documentation.** The limits in `docs/NEWSROOM_COST.md`, the new workflow in `WORKFLOWS.md`, and the comment at the top of `newsroom.yml`.

## Not in this plan

A real run with Claude, and a real draft on GitHub. Both need the maintainer to start the newsroom after the merge. The assumption that the workflow's token may make a draft is confirmed or refuted there.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Affirmed on 2026-12-04 as the practice from then on, and confirmed again on 2026-12-14 (Q8: test-first stays the team rule). Before 2026-12-04, history shows test-after. The US-0906 deploy workflow and `netlify.toml` get no new tests. That is a one-off exception for that piece of work only (Q7, Q8), not a change of practice.\n- **Ordering**: For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.\n- **Unit tests**: Vitest 5 with happy-dom, the `forks` pool and `maxWorkers: 1`, with mocks reset per test. Tests live under `tests/`, mirroring `scripts/`. The runtime-neutral Supabase function logic (`supabase/functions/_shared/**`) is unit-tested on Node with fakes under `tests/supabase/` and counts toward coverage. The thin `supabase/functions/*/index.ts` entry files are excluded.\n- **Workflow and configuration tests**: we test workflows as contracts. `tests/workflows/*.test.ts` parses the YAML and checks that every action is pinned to a full SHA, that `harden-runner` runs first, the least-privilege `permissions`, the exact set of secrets with no inline values, and the triggers.\n- **Coverage floor (current)**: v8 coverage with `all: true` and thresholds of lines 80 / statements 80 / functions 70 / branches 70 in `vitest.config.js`. `npm run test:coverage` runs in CI on every push and PR (`javascript-testing.yml`), so falling below the floor fails the build. The floor must never be lowered to make a build pass.\n- **Coverage direction**: we will count the browser dashboards in unit coverage and raise the bar once they are included. US-0106 started this: the dashboard gate and the access policy now count. The new thresholds will be set when that work is done.\n- **Running tests during work**: while work is in progress, only new or edited tests run. The full suite runs once, at the end of the intent.\n- **End-to-end**: Cypress 16 against `vite preview` (port 4173) with `retries: 0`, in `test-homepage.yml`, `test-dashboard.yml` and `test-news.yml` (path-filtered), and in shards in `release.yml`.\n- **Type checks**: `tsc --noEmit` for browser and scripts on every CI run, with strict mode everywhere.\n- **Other gates in CI**: HTMLHint, linkinator, translation validators, Lighthouse CI, CodeQL and dependency review, plus a weekly OWASP ZAP scan of production (riksdagsmonitor.com).\n- **Known gaps**: there are no tests for the 4 Python scripts or the Bash deploy scripts (`scripts/deploy-s3.sh`), and Cypress specs are not linted. The Netlify deploy workflow and `netlify.toml` have no contract tests, under the one-off exception above."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:b25b6fc10033da2e8c3677dbcf7e87fe3d540445a3a58150629377dbd0341190",
  "contract_sha256": "sha256:10000873f2ffbf15fae78cd1a84f81878edbb229589b1fdaffbc860c6c064cc8"
}
```
