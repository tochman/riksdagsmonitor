# Code Generation Plan: article feed and notifications (US-0210)

## Summary

- Builds: the article feed with evidence, versions and corrections, signed notifications that stay switched off, and the missing security headers
- Touches: `scripts/article-feed/`, `scripts/newsroom/`, `scripts/render-lib/`, `deploy-netlify.yml`, `netlify.toml`, the two articles of 15 December, and the docs
- Tests: about 25 new unit and workflow tests, plus the existing newsroom tests that the evidence file changes

## Where the work is done

A separate checkout of `main` (`3f45a81a13`) on the branch `feat/us-0210-article-feed`. The person's own project folder is not touched. Paths below are relative to that checkout.

A draft from before this plan exists on the local branch `draft/us-0210-article-feed`. It is reference material, not finished work. The team writes tests first, so each part below starts from its test, is seen to fail, and only then gets its code. Code and tests from the draft may be reused after they have been read and checked against the requirements. Its known faults are fixed in Steps 3, 5 and 7.

## Files that were here before and must change

`package.json`, `netlify.toml`, `.github/workflows/deploy-netlify.yml`, `RELEASE_PROCESS.md`, `docs/FEATURES.md`, `docs/features/epic-02-newsroom.md`, and the newsroom and page code named below.

## Steps

- [x] **Step 1: Check the test command.** Run the existing tests named in `unit-test-instructions.md` on the unchanged checkout, and note the result.

### The evidence file (US-0210; FR3)

- [x] **Step 2: Red.** Write failing tests for reading `evidence.json`: a correct file is accepted; unknown fields, a wrong date, an address that is not http(s) and another article's id are refused. Write failing tests that an `evidence.json` in an article folder changes neither `article.md`, the page, nor its list of sources (FR3.2, FR3.5).
- [x] **Step 3: Green.** Add `scripts/article-feed/evidence.ts` with the types and the check, including an optional list of corrected statements with reasons (FR3.4). Leave exactly `evidence.json` out of the source lists in `scripts/render-lib/aggregator/aggregate.ts` and `scripts/render-lib/article-pages.ts`. No other `.json` file is treated differently, so older articles come out the same (NFR6).
- [x] **Step 4: Red.** Write failing tests that a finished newsroom article gets its evidence file, that the outcome lists it, and that the publish step copies it, and leaves the article out when the file is missing or wrong (FR3.1, FR3.5).
- [x] **Step 5: Green.** Change `scripts/newsroom/analyse/{article,files,handoff,outcome,plan}.ts` and `scripts/newsroom/publish/{article,pull-request-text}.ts`. Update the existing fixtures that now need the file. Then refactor while the tests stay green.

### The feed (US-0210; FR1, FR2, FR4)

- [x] **Step 6: Red.** Write failing tests for one article's file, the index and the whole build:
  - a new article has text in both languages, documents with links, evidence marked as not reviewed, and the AI statement (FR1.1 to FR1.3, FR3.3)
  - an older article has no text and says that evidence is not available (FR1.4)
  - the index lists the newest first, with `hasBody`, `hasEvidence` and the number of recorded changes (FR2.1, FR2.2)
  - the version is the same for the same content and differs when anything differs (FR4.1)
  - corrections are shown with reasons, and a withdrawn article keeps its file without text (FR4.2, FR4.3)
  - page names with only a month, and names that wrongly end in `.html` or `_sv.html`, give one valid id each
  - a wrong entry in `data/article-changes.json` or a wrong evidence file stops the build (FR3.5, NFR2)
- [x] **Step 7: Green.** Add `scripts/article-feed/feed.ts`, `scripts/build-article-feed.ts` and `data/article-changes.json`, and run the builder last in `postbuild`. Keep the format under "The format Torgny relies on" in `requirements.md` exactly. Then refactor while the tests stay green.
- [x] **Step 8: Evidence for the two articles of 2026-12-15.** Add their `evidence.json` from the saved run. Correct the two statements named in Q3, and list both as corrected with the reason. A test reads both files (FR3.4).

### Notifications (US-0210; FR5)

- [x] **Step 9: Red.** Write failing tests with a fake receiver: the signature and time are right and only `event`, `id` and `version` are sent; three tries, each with a new time and signature; one failing subscriber does not stop another; nothing is sent without a subscriber, without an earlier index, or with more than 50 changes; no secret or address is logged; a changed article with text and no new reason gives a warning, also without subscribers (FR4.4, FR5.1 to FR5.5, NFR1, NFR4).
- [x] **Step 10: Green.** Add `scripts/notify-article-feed.ts`, using only what Node itself has, since the deploy job installs no project packages. Then refactor while the tests stay green.

### The deploy and the headers (US-0210; FR5, FR6)

- [x] **Step 11: Red.** Write failing tests for the header check with a fake site (all there, one missing, one with the wrong value), and a workflow test for `deploy-netlify.yml`: pinned actions, `harden-runner` first, the exact secrets, `netlify.toml` fetched, headers checked before publishing, and notifications sent after the production check without being able to fail the deploy (FR5.1, FR5.3, FR6.1, FR6.2).
- [x] **Step 12: Green.** Add `scripts/probe-headers.ts` and change the workflow: fetch `netlify.toml` and the two scripts, check the headers on the test address before publishing, keep the index that was live before, and notify after the production check. Add `Access-Control-Allow-Origin: *` for `/feed/*` in `netlify.toml` (FR6.3). No subscriber's host is added now.

### Documents and checks

- [x] **Step 13: Documents.** Mark US-0210 as in progress in its heading, the epic's status line and `docs/FEATURES.md` (FR7.1). Describe subscribers, corrections, withdrawals and the header check in `RELEASE_PROCESS.md` (FR7.2).
- [x] **Step 14: Check.** Run the tests in `unit-test-instructions.md`, the type checks, ESLint on changed files and Knip. Build the feed from the real articles, check that no file is larger than 1 MB (NFR3), that all articles are in the index, and that building twice gives the same versions. The full test suite is not run here; it runs once, in Build and Test.

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1 to FR1.4, FR2.1, FR2.2 | 6, 7 |
| FR3.1, FR3.2, FR3.5 | 2, 3, 4, 5 |
| FR3.3 | 6, 7 |
| FR3.4 | 2, 3, 8 |
| FR4.1 to FR4.3 | 6, 7 |
| FR4.4 | 9, 10 |
| FR5.1 to FR5.5 | 9, 10, 11, 12 |
| FR6.1 to FR6.3 | 11, 12 |
| FR7.1, FR7.2 | 13 |
| NFR1, NFR4 | 9, 10, 12 |
| NFR2, NFR3 | 6, 7, 14 |
| NFR5 | every Red step, 14 |
| NFR6 | 2, 3, 14 |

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
