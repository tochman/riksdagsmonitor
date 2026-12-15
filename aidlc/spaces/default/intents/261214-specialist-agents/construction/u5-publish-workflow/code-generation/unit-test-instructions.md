# Unit Test Instructions: U5 `u5-publish-workflow`

## Framework and setup

- Vitest 5 with the repository's `vitest.config.js` (happy-dom, `forks` pool, `maxWorkers: 1`, mocks reset per test). No configuration change is needed.
- Node 26 (`.nvmrc`) and `git`. Install with `npm ci`.

## Run this unit's tests

The runner command, runnable before the first test-first cycle:

```bash
npx vitest run tests/newsroom/publish/
```

With the pages, the workflow and the integration test, once they are written:

```bash
npx vitest run tests/newsroom/publish/ tests/newsroom/integration/u5-publish.test.ts tests/workflows/newsroom.test.ts tests/render-lib/
```

Existing tests of the changed files. The aggregator's, after Step 7 and at the end:

```bash
npx vitest run tests/render-lib-leaf-modules.test.ts tests/section-title-i18n.test.ts tests/render-lib.test.ts
```

The renderer's, after Step 10 and at the end:

```bash
npx vitest run tests/article-merge.test.ts tests/render-from-brief.test.ts tests/article-head-metadata.test.ts tests/article-aside.test.ts tests/render-lib-architecture.test.ts tests/political-context.test.ts tests/article-brief-lead.test.ts tests/article-scannability.test.ts tests/structured-data.test.ts tests/public-pages/article-layout.test.ts
```

Those of the changed collect, analyse, translate and run-log code, and of the old workflows, after Step 16 and at the end:

```bash
npx vitest run tests/newsroom/run-log/ tests/newsroom/collect/collector.test.ts tests/newsroom/analyse/ tests/newsroom/translate/ tests/news-workflow-pass2-budget-contract.test.ts tests/check-pat-fallback-coverage.test.ts
```

Type and lint checks for this unit:

```bash
npx tsc --noEmit -p tsconfig.scripts.json
```

```bash
npx eslint scripts/newsroom scripts/render-lib scripts/render-articles.ts tests/newsroom tests/render-lib tests/workflows/newsroom.test.ts
```

Following the team rule, only new tests and the tests of changed files run while the work is in progress. The full suite runs once, at the end of the intent.

## Expected coverage targets

- The project floor (lines 80, statements 80, functions 70, branches 70, set in `vitest.config.js`) is measured by Build and Test on the full suite. A unit-scoped run does not judge it, and the threshold is never changed.
- U5's own target is at least 90% lines and 85% branches for the modules under `scripts/newsroom/publish/`. Check it with:

```bash
npx vitest run tests/newsroom/publish/ tests/newsroom/integration/u5-publish.test.ts --coverage --coverage.include='scripts/newsroom/publish/**' --coverage.thresholds.lines=90 --coverage.thresholds.branches=85
```

## Mocking and stubbing

- **GitHub**: never reached. A fake for `gh api` keeps pull requests in memory, answers as GitHub does and records every call.
- **Git**: the real command, against a bare repository in a temporary folder that stands in for `origin`. Tests set their own author and never read or change the project's repository or the person's git settings (`GIT_CONFIG_GLOBAL` and `GIT_CONFIG_SYSTEM` point to empty files).
- **Claude**: not used. Run folders are made with the builders of U1, U2 and U4.
- **Clock**: U1's `TestClock` for the waits between tries. No test waits in real time, except the one for a command that hangs, with a limit of a fraction of a second.
- **The aggregator, the renderer and HTMLHint**: the real ones, in `article.test.ts`, `prepare.test.ts` and the integration test.

## Test data

- Sample articles in English and Swedish come from U3's and U4's test helpers. One pair has titles, descriptions and headings that share no words, so that English text on a Swedish page is found.
- One hostile pair holds raw HTML, event attributes, `javascript:` and `data:` links, and `</script>` in title and description.
- The reference pages in `tests/fixtures/newsroom/archive-pages/` are made from published articles in the repository.
- No reader or member data anywhere.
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
