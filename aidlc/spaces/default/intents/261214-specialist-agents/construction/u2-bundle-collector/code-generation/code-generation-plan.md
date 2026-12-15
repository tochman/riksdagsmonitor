# Code Generation Plan: U2 `u2-bundle-collector`

## Summary

- Builds: the `collect` job, which gathers one run's public data into the run folder with no AI call. It covers the run window and options, the MCP wake-up, the four document sets with the new significance score, context, the election run, and the versioned bundle contract that U4 reads.
- Touches: new `scripts/newsroom/collect.ts`, `scripts/newsroom/collect/`, `scripts/newsroom/bundle/`; new `tests/newsroom/collect/`, `tests/newsroom/bundle/`, `tests/fixtures/newsroom/`; `eslint.config.js` (one new block and one shared constant); one small recording script, `scripts/newsroom/tools/record-search-fixtures.ts`, that the developer runs by hand.
- Tests: about 70 Vitest unit tests in 13 files, plus 3 contract tests and 1 integration test. All of them use fake clients, a fake `fetch` and a fake clock, and none reaches the network.

Upstream: `construction/u2-bundle-collector/functional-design/` (functional-spec, rules BR1.1 to BR5.2, entities), `nfr-requirements/*.md` (NFR2.2 to NFR8.4), `nfr-design/*.md` (performance-design, security-design, scalability-design, reliability-design, observability-design, logical-components), `inception/units-generation/unit-of-work.md` (U2) and `inception/requirements-analysis/requirements.md` (FR1.1 to FR1.7, FR8.1, FR9.2). U2 has no user stories of its own, so plan steps trace to these requirement IDs.

Open review items this plan settles (each review was READY, so the reviewed files were not edited again):
- NFR-design review-02 **R-10**: the Riksbank client follows redirects itself with `redirect: 'manual'` and passes a `URL` object. The guarded fetch therefore passes a 3xx reply through when the caller asked for `redirect: 'manual'`. The caller's next hop goes through the guarded fetch again, so it is checked against the allow-list. The guarded fetch accepts a `string`, a `URL` or a `Request`. Only when the caller did not ask for manual redirects is a 3xx an error.
- NFR-design review-02 **R-11**: the guarded fetch's errors carry fixed messages with no URL or host (`host not allowed`, `response too large`, `redirect refused`). The host sits in a property. A test checks the messages never contain `400`, `bad request`, `typeerror` or `not implemented`, the words that trigger the MCP transport's Node https fallback.
- NFR review-02 leftovers: the per-search figure and the worst-case total are settled in performance-design §1 at 240 s per search and 45 minutes in all. The typical figures are checked on the first live run.

Change classification (Hack23 `Change_Management.md`): **Normal** change. It is new code with no effect on the live site, and it needs human review and DCO sign-off before merge.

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

## How the contract's layers map to U2

U2 has no database, no HTTP endpoint of its own and no front end. Its testable layers are:

- **Data model**: the bundle contract in `scripts/newsroom/bundle/` (types, guards, `CollectReport`).
- **Data access**: the run-folder writes and readers (atomic writes, sha256, folder cap, `readBundle` and the other readers).
- **Business logic**: the window, the significance score, ranking and filling, the input budget, digests and the val.se result summary. These are all pure functions.
- **API boundary**: everything that talks to the outside: the guarded fetch, the MCP wake-up, `CollectClients`, the phase runner and the collect orchestration.

"Frontend behavior" does not apply. Each layer gets Red, Green and Refactor in that order.

## Steps

### Setup

- [x] **Step 1: Structure and configuration skeleton** (NFR2.5, NFR5.3, security-design §3 and §6)
  - Create the folders `scripts/newsroom/collect/`, `scripts/newsroom/bundle/`, `tests/newsroom/collect/`, `tests/newsroom/bundle/` and `tests/fixtures/newsroom/`.
  - In `eslint.config.js`, move U1's restricted import patterns and syntax selectors into a shared constant. Keep U1's block exactly as it behaves today, then add one block for `scripts/newsroom/collect/**` and `scripts/newsroom/bundle/**` that repeats those lists and adds:
    - `no-restricted-imports`: `@supabase/*`, `**/supabase/**` and `**/newsroom/claude/**`;
    - `no-restricted-syntax`: `process.env.SUPABASE_*`, and calls to `fetchExternalUrlContent` and `fetchGovernmentDocumentContent`.
  - Check that `tsconfig.scripts.json` includes `scripts/newsroom/**`. It did for U1, so nothing changes. `vitest.config.js` does not change.
- [x] **Step 2: Verify the runner and record the unit-scoped command.** Run `npx vitest run tests/newsroom/collect/ tests/newsroom/bundle/`. No tests exist yet, so the expected output is "No test files found". Record the command in `unit-test-instructions.md`.

### Layer 1: data model, the bundle contract

- [x] **Step 3: Red.** Write `tests/newsroom/bundle/guards.test.ts` (BR5.1, NFR8.2, entities.md). It covers:
  - each guard accepts a valid example and rejects a wrong `bundleVersion`, a missing field, a wrong enum value and a negative count (`isDataBundle`, `isDocumentSetEntry`, `isDocumentSet`, `isBundleDocument`, `isContextFile`, `isElectionContext`, `isResultSummary`, `isCollectReport`);
  - `foundCount = included + leftOut` is checked;
  - a `dokId` failing `^[A-Za-z0-9_-]+$` is rejected.

  Run it and record the failing output.
- [x] **Step 4: Green.** Write `scripts/newsroom/bundle/types.ts`, `guards.ts` and `collect-report.ts`, with no `any` and with `@module` headers. The enum value lists are shared between the types and the guards.
- [x] **Step 5: Refactor** while the tests stay green.

### Layer 2: data access, writing and reading the run folder

- [x] **Step 6: Red.** Write the following tests. Each uses a temporary run folder.
  - `tests/newsroom/bundle/readers.test.ts` (BR5.1, functional-spec "Interface for U4"):
    - `readBundle` refuses a missing, invalid or version-2 bundle;
    - `readDocumentSet` refuses a sha256 mismatch;
    - `readContext` returns the digests of the sources that succeeded, in the fixed order;
    - `readElection` returns the set and the summary, and returns no summary when val.se failed.
  - `tests/newsroom/collect/write.test.ts` (NFR3.5, NFR3.7, NFR2.7):
    - files are written as temporary files and then renamed, and `bundle.json` is written last;
    - when the third write throws, no `bundle.json` exists;
    - the sha256 values match the bytes written;
    - an existing `bundle.json` stops collect;
    - `enforceFolderCap` at 25 MB drops `raw` from the largest context file first and adds `raw-dropped:<name>` notes;
    - set files and digests are never dropped.

  Run them and record the failing output.
- [x] **Step 7: Green.** Write `scripts/newsroom/bundle/readers.ts` and `scripts/newsroom/collect/write.ts`.
- [x] **Step 8: Refactor** while the tests stay green.

### Layer 3: business logic, the pure rules

- [x] **Step 9: Red.** Write the following tests:
  - `tests/newsroom/collect/run-request.test.ts` (BR1.1 to BR1.3, NFR4.7, FR1.3, FR8.1):
    - one test per row of the worked window examples (Monday, Tuesday, Saturday, Sunday);
    - a date after the run date fails, a malformed date fails, and a bad election flag fails;
    - the election flag is ignored on a scheduled run;
    - the run date is taken in Europe/Stockholm, including around midnight UTC.
  - `tests/newsroom/collect/significance.test.ts` (BR2.5): one test per scoring part for each type, with the parts stored; a committee report scored with no vote facts leaves out the vote points (NFR3.4).
  - `tests/newsroom/collect/fill.test.ts` (BR2.2, NFR2.4):
    - the estimate is ceil(characters / 3) after full text is cut to 4,000 characters;
    - documents are ranked by score, then newest, then `dokId`;
    - the 18,000 budget is respected, and a smaller document fits after a big one is left out;
    - re-ranking with the full-text point works;
    - documents that were not fetched go to `leftOut`, and the counts add up.
  - `tests/newsroom/collect/input-budget.contract.test.ts` (BR2.6, NFR7.4): reads U1's specialist cap from `scripts/newsroom/claude/limits.ts` and checks 4,000 + 5,000 + 18,000 + 1,571 ≤ cap ÷ 1.05. This test is the one allowed reader of `claude/` outside `scripts/newsroom/`.
  - `tests/newsroom/collect/digest.test.ts` (BR3.4): a digest is at most 4,000 characters and holds no markup from the source.
  - `tests/newsroom/collect/result-summary.test.ts` (BR4.1): parses a small handmade val.se-like file into party rows. A file with the wrong shape is reported as unparsable, which makes the source fail and does not crash collect.
  - `tests/newsroom/collect/projection.test.ts` (BR2.3, NFR5.3): a source row with extra fields is reduced to the BundleDocument fields, and a bad `dokId` row is dropped and noted.

  Run them and record the failing output.
- [x] **Step 10: Green.** Write `scripts/newsroom/collect/run-request.ts`, `significance.ts`, `fill.ts`, `digest.ts`, `result-summary.ts` and `projection.ts`.
- [x] **Step 11: Refactor** while the tests stay green.

### Layer 4: the API boundary, covering the guarded fetch, clients, phases and orchestration

- [x] **Step 12: Red.** Write the following tests:
  - `tests/newsroom/collect/guarded-fetch.test.ts` (NFR4.6, NFR2.7, NFR2.3, review-02 R-10 and R-11). The fake underlying `fetch` and Vitest fake timers are used. It covers:
    - `http:` is refused, and a host not on the list is refused before the underlying fetch is called;
    - a `URL` and a `Request` input work;
    - a 3xx passes through only when the caller set `redirect: 'manual'`, and is a `RedirectRefused` error otherwise;
    - a body over 5 MB throws `ResponseTooLarge` while being read;
    - the current phase signal aborts an in-flight request, and a request started after the abort rejects at once;
    - no error message contains a URL, a host, `400`, `bad request`, `typeerror` or `not implemented`.
  - `tests/newsroom/collect/hosts.contract.test.ts` (NFR4.6): the hosts of `DIRECT_MCP_SERVER_URL`, the IMF and SCB default addresses and the Riksbank target check are all on the allow-list. The MCP address is `https:`.
  - `tests/newsroom/collect/wake.test.ts` (BR3.1, NFR3.2): on the fake clock it covers:
    - a JSON reply holding `result.tools` succeeds;
    - an SSE reply with a `data:` line succeeds;
    - 6 failures give `mcp-unavailable`, with 20-second gaps and no search made;
    - success on try 3 goes on.
  - `tests/newsroom/collect/phases.test.ts` (NFR2.2, NFR2.3): a phase stops at its budget and is recorded in `phaseBudgetsHit`, and an optional phase is skipped when fewer than 5 minutes remain before `RunLog.deadline`. A further test drives every phase to its budget on the fake clock and checks a total of 2,710 s.
  - `tests/newsroom/collect/search.contract.test.ts` (NFR3.6, NFR7.4): the recorded `search_dokument` fixtures hold the fields the collector reads, for each doktyp.
  - `tests/newsroom/collect/collector.test.ts` (FR1.1 to FR1.7, FR9.2, BR2.1, BR2.4, BR3.2 to BR3.4, BR4.2, BR4.3, NFR2.4, NFR2.8, NFR3.3, NFR3.4, NFR8.2 to NFR8.4). It uses a fake `CollectClients` and covers:
    - one search per type with the window's `from_date`, `to_date` and `limit: 500`;
    - votes are fetched before the searches;
    - a thrown search is retried once after 20 s and then fails the job;
    - zero rows means a real empty type, and 500 rows mark the type truncated;
    - rows outside the window are dropped and set `dateFilterIgnored`;
    - details are fetched 4 at a time, stopping at 27,000 or at 50 calls per type, with unused calls not passed on;
    - a failed details call keeps the metadata;
    - a failed context source is noted and the run goes on;
    - no new documents gives `no-new-documents`, with no context fetched and a bundle still written;
    - the election run gives val.se files with sha256, the formation documents since 2026-09-13, and one combined set of at most 18,000 under `election-cycle/`;
    - the `collect` report is written in `finally`, also on failure;
    - every reason line is at most 200 characters and redacted;
    - the job summary text is right.
  - `tests/newsroom/collect/import-graph.test.ts` (NFR2.5, NFR5.3): no file under `scripts/newsroom/collect/` or `bundle/` imports `claude/` or Supabase, or contains `SUPABASE_` or `ANTHROPIC_API_KEY`.

  Run them and record the failing output.
- [x] **Step 13: Green.** Write:
  - `scripts/newsroom/collect/hosts.ts`, `guarded-fetch.ts`, `phases.ts` (with the `AsyncLocalStorage` phase signal), `wake.ts`, `clients.ts` (the `CollectClients` interface and its real implementation over the existing MCP, IMF, SCB and Riksbank clients), `documents.ts`, `context.ts`, `election.ts`, `election-sources.ts`, `summary.ts` (`renderCollectSummary`, `reasonLine`) and `collector.ts`;
  - the entry point `scripts/newsroom/collect.ts`. It installs U1's process guard and the guarded fetch before any client is built, calls `openRunLog('collect')`, runs the collector, appends the summary to `GITHUB_STEP_SUMMARY`, and ends with `process.exit(code)`.
  - The val.se addresses in `election-sources.ts` are left as `TODO(US-0208)` placeholders with a rationale: val.se publishes the 2026 result files only after the count. Until they are set, the election run records `valse` as a failed source. That is allowed behaviour (BR4.1), not a stub that hides a gap.
- [x] **Step 14: Refactor** while the tests stay green.

### Integration and finish

- [x] **Step 15: Integration test.** Write `tests/newsroom/integration/u2-collect.test.ts` (FR1.1, BR5.1, ADR-004). It runs the collect entry function against a temporary run folder with fake clients that return the recorded fixtures. Then it reads the result back through the `bundle/` readers, exactly as U4 will, and checks the guards pass, the sha256 values match and the run log's `collect` report holds the counts.
- [x] **Step 16: Recording script and fixtures.** Write `scripts/newsroom/tools/record-search-fixtures.ts`, which calls `search_dokument` once per doktyp for a fixed past window. The developer runs it once by hand with `npx tsx`, against the live server, which is a read of public data. It writes `tests/fixtures/newsroom/search-dokument-{prop,mot,bet,ip}.json`, trimmed to 10 rows each. The script is never run in CI. If the server cannot be reached while building, the fixtures are written by hand from the field list in `scripts/types/mcp.ts`. That is noted in `code-summary.md` and the recording stays a follow-up.
- [x] **Step 17: Build configuration check.** Run:
  - `npx tsc --noEmit -p tsconfig.scripts.json`;
  - `npx eslint scripts/newsroom tests/newsroom`;
  - a lint fixture check showing that a Supabase import, a `claude/` import, an `@anthropic-ai/` import and a `fetchExternalUrlContent` call are each reported in a scratch file under `scripts/newsroom/collect/`. The check is run and the scratch file removed again, so no file is left behind.
- [x] **Step 18: Documentation and traceability.**
  - Every new module carries an `@module` header.
  - Write `code-summary.md`, `source-manifest.json` and `traceability.json` in the code-generation record.
  - US-0207 stays 🚧 In progress (set in U1). US-0208 is set to 🚧 In progress in its epic file, its epic status line and `docs/FEATURES.md`, because the election collection starts here. If it is already marked so, nothing changes.

## Rule-to-test table

| ID | Test file |
|---|---|
| BR1.1, BR1.2, BR1.3, NFR4.7 | `collect/run-request.test.ts` |
| BR2.1, BR2.4, BR3.2, BR3.3, BR3.4, NFR3.3, NFR2.4, NFR2.8 | `collect/collector.test.ts` |
| BR2.2 | `collect/fill.test.ts` |
| BR2.3, NFR5.3 | `collect/projection.test.ts`, `collect/import-graph.test.ts` |
| BR2.5, NFR3.4 | `collect/significance.test.ts`, `collect/collector.test.ts` |
| BR2.6, NFR7.4 | `collect/input-budget.contract.test.ts` |
| BR3.1, NFR3.2 | `collect/wake.test.ts` |
| BR4.1 | `collect/result-summary.test.ts`, `collect/collector.test.ts` |
| BR4.2, BR4.3 | `collect/collector.test.ts` |
| BR5.1, NFR3.5 | `collect/write.test.ts`, `bundle/readers.test.ts`, `bundle/guards.test.ts`, `integration/u2-collect.test.ts` |
| BR5.2, NFR8.2, NFR8.3, NFR8.4 | `collect/collector.test.ts`, `bundle/guards.test.ts` |
| NFR2.2, NFR2.3 | `collect/phases.test.ts`, `collect/guarded-fetch.test.ts` |
| NFR2.5 | `collect/import-graph.test.ts`, the lint block of Step 1 |
| NFR2.6 | `collect/collector.test.ts` |
| NFR2.7 | `collect/guarded-fetch.test.ts`, `collect/write.test.ts` |
| NFR3.6 | `collect/search.contract.test.ts`, `collect/collector.test.ts` |
| NFR3.7 | `collect/write.test.ts` |
| NFR4.5 | `collect/import-graph.test.ts`; permissions and key absence in U5's workflow test |
| NFR4.6 | `collect/guarded-fetch.test.ts`, `collect/hosts.contract.test.ts` |
| NFR5.4 | `collect/projection.test.ts`, `bundle/guards.test.ts` |
| NFR7.3 | coverage command in `unit-test-instructions.md` |

## Requirement traceability

| Requirement | Steps |
|---|---|
| FR1.1 | 3 to 8, 12 to 15 |
| FR1.2 | 12 to 13 |
| FR1.3 | 9 to 10 |
| FR1.4 | 9 to 10, 12 to 13 |
| FR1.5 | 12 to 13 |
| FR1.6 | 12 to 13 |
| FR1.7 | 1, 9 to 10, 12 to 13 |
| FR8.1 | 9 to 10 |
| FR9.2 | 9 to 10, 12 to 13 |

## Files this plan changes that were here before

- `eslint.config.js`: U1's lists move into a shared constant, with the same behaviour, and one new block is added for the collect and bundle folders.
- `docs/features/epic-*.md` and `docs/FEATURES.md`: the US-0208 status marker, under the project's story-lifecycle rule.
- No other existing file changes. The existing MCP, IMF, SCB and Riksbank clients are used as they are.
