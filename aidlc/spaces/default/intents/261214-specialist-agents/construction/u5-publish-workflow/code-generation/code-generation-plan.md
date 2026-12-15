# Code Generation Plan: U5 `u5-publish-workflow`

## Summary

- Builds: a small repair of the finished newsroom workflow. Two GitHub download hosts are added to the list of allowed hosts in all three jobs, so that the first real run is not blocked while it sets up Node. Everything else is built and stays as it is.
- Touches: for the repair (Step R1), only `.github/workflows/newsroom.yml` and `tests/workflows/newsroom.test.ts`. The other steps below are done and are not built again.
- Tests: one existing Vitest test is changed first, so that it expects the two hosts. No new dependency and no cost. The first real run is still yours to start, after you have set up the `newsroom` environment.

Upstream: `construction/u5-publish-workflow/functional-design/` (functional-spec, rules BR1.1 to BR5.9, entities), `nfr-requirements/`, `nfr-design/` (security-design, performance-design, scalability-design, reliability-design, observability-design, logical-components), `inception/units-generation/unit-of-work.md` (U5) and `inception/requirements-analysis/requirements.md`. U5 traces to FR5.3, FR6.2, FR7.1 to FR7.5, FR8.1 to FR8.5, FR10.2 and FR10.3.

Where the NFR design is more exact than `rules.md`, the build follows the NFR design (its table "Refinements"). Where this plan is more exact than either, the build follows this plan.

Change classification (Hack23 `Change_Management.md`): **Normal** change, because it adds a job with write access and a paid key. Human review and DCO sign-off before merge.

## Open review items this plan settles

From this unit's reviews:

- **A closed pull request (BR3.1).** It is not reopened. A new run for that date replaces its branch and opens a new pull request.
- **The branch's starting point (BR3.2).** It is the common commit GitHub's comparison of `main` and the branch gives.
- **Storage hosts.** The list comes from `https://api.github.com/meta`, `domains.actions_inbound.full_domains`. It was read on 2026-12-15 and names each `productionresultssa<n>` host.

From U4's code review, fixed here:

1. A bare e-mail address in running text counts as an address that was not given to the writer, so the gate reports it (`analyse/references.ts`, and U3's address reader where needed).
2. A document's `sourceUrl` that the reference check would refuse (a space, a control character, `&#`) is left out of the writer's document list, so the writer cannot use it (`analyse/plan.ts`).
3. U4's `code-summary.md` says 160 words per reference; the check starts from 200. The summary is corrected.
4. The finished length of the writer's fixed instructions is checked against 12,000 characters when the job starts, with the banned phrases as they are then. Too long is an error before the first call.

## How the contract's layers map to U5

U5 has no database, HTTP endpoint or interactive front end.

- **Data model**: the plan, the paths, the report, the marks in the run log.
- **Data access**: commands, git, GitHub, the aggregator's date rules.
- **Business logic**: the pull request's text, the page check, the preparation of an article.
- **API boundary**: the two publish steps and the workflow file.
- **Frontend behavior**: the published pages.

Each layer gets Red, Green and Refactor in that order. The pages come before the business logic, because preparing an article needs them.

## Steps

Tests are in `tests/newsroom/publish/` unless a path is given.

### Setup

- [x] **Step 1: Structure and reference pages.** Create `scripts/newsroom/publish/` and `tests/newsroom/publish/`. Before any change in `scripts/render-lib/`, render `propositions`, `interpellations` and `week-ahead` of 2026-05-29 in both languages with the unchanged code, and store the six pages, gzipped and with a fixed time stamp, in `tests/fixtures/newsroom/archive-pages/`. The committed files in `news/` and `analysis/daily/` are not changed by this.
- [x] **Step 2: Verify the runner and record the unit-scoped command.** Run `npx vitest run tests/newsroom/publish/`. No tests exist yet, so the expected output is "No test files found".

### Layer 1: data model

- [x] **Step 3: Red.** Write:
  - `plan.test.ts` (BR1.1, NFR4.7): one article per ready outcome, in order; none gives no plan; a bad outcome is an error; run dates with `../..`, a slash, a leading dash, a line break and 2026-02-30 refused; the plan file's guard.
  - `paths.test.ts` (BR3.3, NFR4.7): the folder, both pages and the branch for each type; which paths are allowed; `news/index.html` is not.
  - `report.test.ts` (NFR8.2, NFR8.5): a report per outcome; a message for each row of the specification's table of errors; at most 200 characters; no token.
  - `tests/newsroom/run-log/redact.test.ts` (changed): several secrets.
  - `origin.test.ts` (BR1.5): collect and analyse write their mark at the start, also when they stop early; a factory without `origin` is written as `stand-in`; the real factories carry `live`.
- [x] **Step 4: Green.** Write `plan.ts`, `paths.ts`, `report.ts`, `console.ts`. Add the list of secrets to U1's `redact.ts`, `origin` to `createCollectClients` and `createGateway`, and the marks to `collect/collector.ts` and `analyse/job.ts`.
- [x] **Step 5: Refactor** while the tests stay green.

### Layer 2: data access

- [x] **Step 6: Red.** Write:
  - `command.test.ts` (NFR2.3, NFR3.4, NFR4.6): no shell; a text with `$(…)` stays text; a command that hangs is stopped; three tries for a network error and a 5xx, one for a 404 and for a write.
  - `git.test.ts` (BR3.2, BR3.4, NFR3.2, NFR4.8), with a bare repository in a temporary folder: a new branch; a replaced one; one that moved is not overwritten; articles of other types kept with the maintainer's change; a removed folder stays removed; an extra file named and not taken; a link on the branch fails; a renamed file seen at both places; no token in arguments, `.git/config` or output; the list of all commands the module can make.
  - `github.test.ts` (BR3.1): the open pull request of the branch; one from a fork, by another person, closed and merged; opening and changing with the body on standard input; the refusal that names the setting.
  - `tests/render-lib/newsroom-date-rules.test.ts` (BR2.1, BR2.5): an extra root file published for 2026-12-14 and not for 2026-12-15, neither as section, guide nor source; notes in `documents/` and the five election files still are; no party facts and no box from 2026-12-15, in both languages.
- [x] **Step 7: Green.** Write `command.ts`, `git.ts`, `github.ts`, `scripts/render-lib/newsroom-dates.ts` and the date rules in `aggregate.ts` and `article.ts`. Run the aggregator's existing tests.
- [x] **Step 8: Refactor** while the tests stay green.

### Layer 3: the pages

- [x] **Step 9: Red.** Write:
  - `tests/render-lib/article-translation.test.ts` (BR2.2, BR2.3): the same ids as the English page by position; every `href="#…"` has its id; a heading line in a code block is not counted; one heading too many and a wrong level fail with the file's name and position; a body without one of the two left-out sections; a real assembled article with its Swedish version.
  - `tests/render-lib/article-pages.test.ts` (BR2.2, NFR3.6, NFR4.12, NFR9.1): Swedish title, description, keywords and headings; none of the English ones; no note about English text and no hidden English text; a folder without `article.sv.md` as today; a missing title fails; the hostile article in both languages.
  - `tests/render-lib/archive-pages.test.ts` (NFR7.3): the six reference pages come out the same.
- [x] **Step 10: Green.** Move U3's heading reader to `scripts/render-lib/markdown/` and let U3 import it from there. Write `article-translation.ts` and `article-pages.ts`; change `article.ts`, `markdown/pipeline.ts`, `article-scannability.ts` and `scripts/render-articles.ts`. Run the renderer's existing tests and U3's tests of the heading reader.
- [x] **Step 11: Refactor** while the tests stay green.

### Layer 4: business logic

- [x] **Step 12: Red.** Write:
  - `page-check.test.ts` (BR2.4, NFR4.12): a good page in each language; a missing anchor target, a double id, no description, no `h1`, the wrong language, an HTMLHint error; each kind of active content; a script in the page does not run.
  - `article.test.ts` (BR1.2 to BR1.4, BR1.6): only the named files; a link and a path outside refused; another English text leaves the article out; putting back a new article, a replaced one and one with only a page in `HEAD`; a full disk ends the job.
  - `pull-request-text.test.ts` (BR4.1 to BR4.3, NFR1.2, NFR2.5, NFR4.10, NFR4.11, NFR6.1): totals equal to the run log; every status with its reason; a title with a pipe, `@name`, a link, HTML and a run's mark; the same run twice gives one section; the maintainer's own text kept; broken and doubled marks; 100 sections stay under 60,000 characters.
- [x] **Step 13: Green.** Write `page-check.ts`, `article.ts` and `pull-request-text.ts`.
- [x] **Step 14: Refactor** while the tests stay green.

### Layer 5: the two steps and the workflow

- [x] **Step 15: Red.** Write:
  - `prepare.test.ts` (BR1.1, BR1.5, BR1.6, NFR3.5, NFR8.4): runs stopped by no new documents and by an unreachable source end with code 0 and `ready=false`, without a bundle; a missing mark and a stand-in fail before any change; one of two left out; both left out fails.
  - `push.test.ts` (BR3.1 to BR3.5, NFR3.2, NFR3.3, NFR4.3, NFR4.13): opening and updating; each `git` and GitHub step failing in turn, then the job repeated, ends in one open pull request; the token out of the environment; a title that starts with `::error::`.
  - `imports.test.ts` (NFR1.1, NFR4.3): what `push.ts` and `prepare.ts` reach by imports.
  - `tests/workflows/newsroom.test.ts` (BR5.1 to BR5.8, NFR2.1, NFR2.4, NFR2.6, NFR3.1, NFR4.1, NFR4.2, NFR4.4, NFR4.5, NFR4.9, NFR8.1): triggers and no schedule; inputs through the environment; concurrency; permissions and hosts per job, none with `*`; the one secret and the token each in one step; pinned actions, harden-runner first, no stored credentials; artifacts; no schedule in any `news-*.md` or `news-*.lock.yml`.
  - `instructions.test.ts` (BR5.9): no other language than English and Swedish in the role guides and fixed instructions.
  - Tests for U4's four findings in `tests/newsroom/analyse/references.test.ts`, `plan.test.ts` and `job.test.ts`.
- [x] **Step 16: Green.** Write `prepare.ts`, `push.ts` and `.github/workflows/newsroom.yml`. Fix U4's findings. Remove the schedules from the 13 old workflows, in source and compiled file, and change the one existing test that expects a schedule (`tests/news-workflow-pass2-budget-contract.test.ts`, realtime monitor) to expect none.
- [x] **Step 17: Refactor** while the tests stay green.

### Integration and finish

- [x] **Step 18: Integration test.** Write `tests/newsroom/integration/u5-publish.test.ts` (NFR7.2, NFR3.6): from a finished run folder with an ordinary article in both languages, through both steps, to a pushed branch in a local repository and a pull request at the fake GitHub; a second run for the same date with another type; then the same run repeated. Real: aggregator, renderer, HTMLHint, git. The pages equal what `render-articles.ts` writes for the same folder.
- [x] **Step 19: Build configuration check.** Run the type check, ESLint on the new and changed files, Knip, HTMLHint's rules as used here, and the coverage command in `unit-test-instructions.md`. Check that `tsx`, the renderer and the checks work after `npm ci --ignore-scripts` in a temporary copy; if not, the workflow uses `npm ci` and its comment says why. Measure the time of preparing one article, for the code summary.
- [x] **Step 20: Documentation and traceability.**
  - Every new module carries an `@module` header, and the workflow opens with a comment that says what it does, how to add the schedule and how to renew the host list.
  - Update `.github/workflows/README.md` and `WORKFLOWS.md`: the new workflow, and the old ones without schedules.
  - Write `code-summary.md` (with the setup list for the maintainer), `source-manifest.json` and `traceability.json`, and correct U4's `code-summary.md`.
  - The stories' status in `docs/` changes to Done only after the full test run and the maintainer's approval, in Build and Test.

### Repair after Build and Test

- [x] **Step R1: Two missing hosts (BR5.7, NFR4.4, review finding R-01).** Each job blocks every host that is not listed. `quality-checks.yml` allows `release-assets.githubusercontent.com` and `raw.githubusercontent.com` for the same checkout, Node and install steps; this workflow does not.
  - Red: add the two hosts to the shared list in `tests/workflows/newsroom.test.ts`, and see "reach exactly the hosts each job needs" fail.
  - Green: add `raw.githubusercontent.com:443` and `release-assets.githubusercontent.com:443` to the list of `collect`, `analyse` and `publish` in `.github/workflows/newsroom.yml`.
  - Refactor: none expected. Then bring `code-summary.md` up to date.
  - The analyse job, which has the Claude key, can then reach these two hosts as well. Both belong to GitHub.
  - The review also names `pipelines.actions.githubusercontent.com`. It is left out, because no step here is known to need it. The first real run shows whether the lists are enough.

## Rule-to-test table

| ID | Test file |
|---|---|
| BR1.1 | `plan.test.ts`, `prepare.test.ts` |
| BR1.2 to BR1.4 | `article.test.ts` |
| BR1.5, NFR6.2 | `origin.test.ts`, `prepare.test.ts` |
| BR1.6 | `article.test.ts`, `prepare.test.ts` |
| BR2.1, BR2.5 | `newsroom-date-rules.test.ts` |
| BR2.2, BR2.3 | `article-translation.test.ts`, `article-pages.test.ts` |
| BR2.4, NFR4.12 | `page-check.test.ts`, `article-pages.test.ts` |
| BR3.1 | `github.test.ts`, `push.test.ts` |
| BR3.2, BR3.4, NFR4.8 | `git.test.ts`, `push.test.ts` |
| BR3.3 | `paths.test.ts`, `push.test.ts` |
| BR3.5, NFR3.2, NFR3.3 | `push.test.ts`, `u5-publish.test.ts` |
| BR4.1 to BR4.3, NFR1.2, NFR2.5, NFR4.10, NFR4.11, NFR5.1, NFR6.1, NFR8.3 | `pull-request-text.test.ts` |
| BR5.1 to BR5.8, NFR2.1, NFR2.4, NFR2.6, NFR3.1, NFR4.1, NFR4.2, NFR4.4, NFR4.5, NFR4.9, NFR8.1 | `tests/workflows/newsroom.test.ts` |
| BR5.9, NFR9.1 | `instructions.test.ts`, `article-pages.test.ts` |
| NFR1.1, NFR4.3 | `imports.test.ts`, `push.test.ts`, `git.test.ts` |
| NFR2.2 | none: compared with the first real runs |
| NFR2.3, NFR3.4, NFR4.6 | `command.test.ts` |
| NFR3.5, NFR8.4 | `prepare.test.ts`, `push.test.ts` |
| NFR3.6, NFR7.2 | `u5-publish.test.ts` |
| NFR4.7 | `plan.test.ts`, `paths.test.ts`, `article.test.ts` |
| NFR4.13 | `push.test.ts` |
| NFR7.1 | coverage command in `unit-test-instructions.md` |
| NFR7.3 | `archive-pages.test.ts` |
| NFR8.2, NFR8.5 | `report.test.ts` |

## Requirement traceability

| Requirement | Steps |
|---|---|
| FR5.3 | 6 to 8 |
| FR6.2 | 6 to 14 |
| FR7.1, FR7.4 | 3 to 8, 12 to 18 |
| FR7.2 | 12 to 14 |
| FR7.3 | 6 to 8, 15 to 18 |
| FR7.5 | 6 to 8, 15 to 17 |
| FR8.1 to FR8.5 | 15 to 17, 20 |
| FR10.2, FR10.3 | 15 to 17 |

## Files this plan changes that were here before

- The page renderer: `scripts/render-articles.ts` and, under `scripts/render-lib/`, `article.ts`, `article-scannability.ts`, `markdown/pipeline.ts`, `aggregator/aggregate.ts` and, where the rule needs it, `political-context.ts` and `index.ts`.
- 13 old workflows, `.md` and `.lock.yml`: only the schedule is removed. After that, starting one by hand may be refused until "Compile Agentic Workflows" has been run. All 13 are switched off in GitHub today.
- `tests/news-workflow-pass2-budget-contract.test.ts`: the one expectation of a schedule.
- `.github/workflows/README.md` and `WORKFLOWS.md`.

Nothing in `.github/agents/`, `news/` or `analysis/daily/` is changed.
## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each change, write a failing Vitest test (or a Cypress spec for user-visible behaviour) first, implement until it passes, then refactor, all within the same pull request.",
  "scope": "feature",
  "test_strategy": "standard",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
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
  "input_sha256": "sha256:a58d8f4443698386d3d4609aab365827a80a86c09dddb57445b25e50c5c06da8",
  "contract_sha256": "sha256:14e85ea5ea74a80ce8c09d1f6bdb85b656959cbcf8ab0e3026c7203850056e78"
}
```
