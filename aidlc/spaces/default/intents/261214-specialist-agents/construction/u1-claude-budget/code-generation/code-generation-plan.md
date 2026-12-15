# Code Generation Plan: U1 `u1-claude-budget`

## Summary

- Builds: the single Claude gateway, the $4 budget guard with its write-ahead journal, and the run log carried across the three newsroom jobs
- Touches: new `scripts/newsroom/claude/`, `scripts/newsroom/budget/`, `scripts/newsroom/run-log/`, `scripts/newsroom/shared/`; new `tests/newsroom/`; `package.json` (one dependency); `eslint.config.js` (one restriction block)
- Tests: about 55 Vitest unit tests in 9 files plus one contract test and one integration test, all with a fake Claude client and a fake clock

Upstream: `construction/u1-claude-budget/functional-design/` (functional-spec, rules BR1.1 to BR3.6, entities), `nfr-requirements/security-requirements.md` (NFR1.1 to NFR8.1), `nfr-design/security-design.md` and `logical-components.md`, `inception/units-generation/unit-of-work.md` (U1) and `inception/requirements-analysis/requirements.md` (FR4.1, FR4.2, FR4.4, FR4.5, FR4.6, FR10.1, FR10.2). U1 has no user stories of its own; plan steps trace to these requirement IDs.

Change classification (Hack23 `Change_Management.md`): **Normal** change, new code with no effect on the live site; human review and DCO sign-off before merge.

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

## How the contract's layers map to U1

U1 has no database, no HTTP endpoint and no front end. Its testable layers are:

- **Data model**: the type guards and value types (entities.md), which stand in for "data model".
- **Data access**: the price file, the journal and the run log on disk, which stand in for "repository".
- **Business logic**: the budget guard and redaction.
- **API boundary**: the gateway in front of the Claude API, which stands in for "API / endpoint".

"Frontend behavior" does not apply. Each layer gets Red, Green and Refactor in that order.

## Steps

### Setup

- [x] **Step 1: Structure and configuration skeleton** (NFR4.4, NFR1.1)
  - Create the folders `scripts/newsroom/{claude,budget,run-log,shared}/` and `tests/newsroom/{claude,budget,run-log}/`.
  - Add `@anthropic-ai/sdk` to `dependencies`, pinned to the exact current release with `npm install --save-exact`.
  - Add to `eslint.config.js` one block for `scripts/newsroom/**` (excluding `scripts/newsroom/claude/client.ts`):
    - `no-restricted-imports` with the pattern `@anthropic-ai/*`;
    - `no-restricted-syntax` forbidding `process.env.ANTHROPIC_API_KEY` (dot and bracket forms) and any dynamic `import()` of `@anthropic-ai/`.
  - `vitest.config.js` already includes `scripts/**/*.ts` in coverage and `tests/**/*.test.ts` as tests, so it does not change. `tsconfig.scripts.json` is checked to include `scripts/newsroom/**`, and widened only if it does not.
- [x] **Step 2: Verify the runner and record the unit-scoped command.** Run `npx vitest run tests/newsroom/` (no tests yet: expect "No test files found"), and record the command in `unit-test-instructions.md`.

### Layer 1: data model, the value types and type guards

- [x] **Step 3: Red.** Write `tests/newsroom/run-log/guards.test.ts` (NFR7.2, BR3.1), covering:
  - `isPriceTable` accepts the shipped shape and rejects a missing model, a negative price and a wrong currency;
  - `isRunLogRecord` rejects `schemaVersion: 2` and an unknown `stopReason`;
  - `isJournalLine` accepts `reserved` and `settled` lines and rejects an unknown `type`.

  Also write `tests/newsroom/claude/limits.test.ts`, covering NFR7.3 (effort per kind) and the `CallKindLimits` values.

  Run the test command and record the failing output.
- [x] **Step 4: Green.** Write the following, with no `any` and with `@module` headers:
  - `scripts/newsroom/shared/types.ts`: `CallKind`, `Outcome`, `StopReason`, `CallRecord`, `JournalLine`, `RunLogRecord`, `PriceTable`.
  - `scripts/newsroom/run-log/guards.ts`.
  - `scripts/newsroom/claude/limits.ts`: model, `maxInputTokens`, `maxOutputTokens` and effort per kind.
  - `scripts/newsroom/claude/prices.json`: prices from the API reference for 2026-12-14, with `checkedOn`.
- [x] **Step 5: Refactor** while green: share the enum value lists between the types and the guards.

### Layer 2: data access, covering prices, journal, run log and redaction

- [x] **Step 6: Red.** Write the following tests, each using a temporary run folder:
  - `tests/newsroom/run-log/redact.test.ts` (NFR4.2, BR3.4). The exact key and an `sk-ant-` string are redacted in nested objects, arrays and plain strings, and other values stay unchanged.
  - `tests/newsroom/run-log/journal.test.ts` (NFR1.2, NFR7.2, BR3.2):
    - append writes whole lines;
    - folding books an unmatched `reserved` line at its full amount with error type `job-ended`;
    - a torn last line is skipped and noted, while a torn middle line fails;
    - folding twice changes nothing (dedup by `callId`);
    - a retry with a new `callId` is counted separately.
  - `tests/newsroom/run-log/run-log.test.ts` (BR3.1, BR3.2, BR3.3, BR3.5, BR3.6, NFR8.1):
    - `openRunLog` for collect creates `schemaVersion: 1`;
    - analyse reads it and keeps earlier jobs' fields;
    - version 2 writes `run-log.error.json` and leaves the log untouched;
    - `closeRunLog` writes after a thrown error;
    - `setStopReason` sets the value once and never changes it back;
    - run attempt 2 in analyse sets `rerun-refused`;
    - totals per agent are derived.
  - `tests/newsroom/claude/prices.contract.test.ts` (NFR1.3, BR2.8, BR1.5). Every model in `limits.ts` has a price. The article worst case with the shipped files is at most $4.00, and equals $2.36 for 5 specialists and $2.495 for 6. The test asserts the exact micro-dollar values, 2,360,000 and 2,495,000, and the docs show $2.50 rounded to the cent.

  Run them and record the failing output.
- [x] **Step 7: Green.** Write `scripts/newsroom/run-log/redact.ts`, `journal.ts` and `run-log.ts`, plus `scripts/newsroom/shared/clock.ts` (the `Clock` interface, a system clock and a test clock).
  - The journal opens in append mode and calls `writeSync` and then `fsyncSync` for each line.
  - The key for exact-match redaction is handed to `redact.ts` once, through `setRedactionSecret()`, called only by `client.ts`. This means no other module reads the environment variable, which settles the NFR-design review's last Minor finding.
- [x] **Step 8: Refactor** while green.

### Layer 3: business logic, the budget guard

- [x] **Step 9: Red.** Write `tests/newsroom/budget/budget-guard.test.ts` (BR1.1 to BR1.7, NFR1.2, NFR1.4, NFR2.1):
  - a reservation uses `ceil(count × 1.05)` and integer micro-dollars;
  - the call that would pass $4.00 is refused, and nothing is sent;
  - three parallel admissions never together pass $4.00;
  - settling replaces the reservation with the actual cost (BR1.3);
  - a failure with usage books that usage, an HTTP error with no stream books 0, and an unknown-usage failure books the whole reservation (BR1.4);
  - `articleFits(5)` and `articleFits(6)` are true on an empty budget and false after spending $1.65, and the check has no side effects;
  - `monthlyLimitReached` refuses every later admission (BR1.7);
  - a failing `reserved` append releases the reservation and turns the guard `broken`, after which every admission is refused with `budget-guard-broken`;
  - a failing chain task does not wedge later tasks;
  - admission is refused within 10 minutes of the 55-minute deadline, with outcome `out-of-time` and stop reason `time-limit` (BR2.10).

  Run the tests and record the failing output.
- [x] **Step 10: Green.** Write `scripts/newsroom/budget/budget-guard.ts`: the promise-chain lock, the reservations and the `broken` state.
- [x] **Step 11: Refactor** while green.

### Layer 4: the API boundary, covering the client, gateway and process guard

- [x] **Step 12: Red.** Write the following tests:
  - `tests/newsroom/claude/gateway.test.ts`, using a fake client that has only `countTokens` and `stream`. It covers BR2.1 to BR2.6, BR2.9, NFR2.2, NFR2.3, NFR3.1, NFR5.1, NFR5.2, NFR7.3 and NFR8.1:
    - each kind sends its model, `max_tokens`, effort and `thinking: {type: "adaptive"}`, and the request has no `inference_geo`, `metadata` or `fallbacks` (a snapshot of the request keys);
    - a margined count over the cap gives `input-too-large`, with nothing sent;
    - a 429 is retried twice with waits of about 4 s and 8 s on the fake clock, every retry is booked, and `retry-after` is honoured;
    - a 400 is not retried;
    - a 402 `billing_error` sets the monthly limit and stops further calls;
    - `max_tokens` gives `truncated`, `refusal` gives `refusal`, and `pause_turn` gives `api-error`;
    - a stream that never ends is aborted at 10 minutes as `timeout` and books its whole reservation;
    - a count that never answers is aborted at 30 s, retried twice, then gives `count-failed`;
    - the deadline is checked before each count;
    - every outcome leaves a one-line reason in the run log;
    - an SDK error carrying the key leaves only the status and error type in the run log, the journal, `run-log.error.json` and console output.
  - `tests/newsroom/claude/client.test.ts` (BR2.7, NFR4.1): a missing key fails before any call, and the client is created with `maxRetries: 0`.
  - `tests/newsroom/claude/single-door.test.ts` (NFR1.1): scans `scripts/newsroom/**` for `@anthropic-ai/`, `ANTHROPIC_API_KEY` and `api.anthropic.com`, and finds them only in `client.ts`.
  - `tests/newsroom/run-log/process-guard.test.ts` (NFR4.1, NFR4.2): an uncaught error prints only its redacted name and records its type.

  Run the tests and record the failing output.
- [x] **Step 13: Green.** Write `scripts/newsroom/claude/client.ts`, `gateway.ts` (`callClaude`) and `scripts/newsroom/run-log/process-guard.ts`.
- [x] **Step 14: Refactor** while green.

### Integration and finish

- [x] **Step 15: Integration test.** Write `tests/newsroom/integration/u1-three-jobs.test.ts` (FR10.1, BR3.1, BR3.2, NFR1.2). It runs collect, then analyse, then publish against one temporary run folder with the fake client. Analyse is killed between admission and reply (by throwing from the fake stream before `settled`). Publish's fold-in then books that call's full reservation, and the final `run-log.json` holds all three jobs' entries with the spend at or under $4.00.
- [x] **Step 16: Build configuration check.** Run the following:
  - `npx tsc --noEmit -p tsconfig.scripts.json`;
  - `npx eslint scripts/newsroom tests/newsroom`;
  - a lint check that importing the SDK in a scratch file under `scripts/newsroom/` is reported. This check is run and removed again; no file is left behind.
- [x] **Step 17: Documentation and traceability.**
  - Every new module carries an `@module` header.
  - Write `code-summary.md`, `source-manifest.json` and `traceability.json` in the code-generation record.
  - Set US-0207 to 🚧 In progress in its epic file, in the epic status line and in `docs/FEATURES.md`. If it is already marked so, nothing changes.

## Rule-to-test table (NFR7.1)

| ID | Test file |
|---|---|
| BR1.1, BR1.2, BR1.3, BR1.4, BR1.5, BR1.7, NFR1.2, NFR1.4 | `budget/budget-guard.test.ts`, `integration/u1-three-jobs.test.ts` |
| BR1.6 | `budget/budget-guard.test.ts` (the `articleFits` value; U4 sets the stop reason) |
| BR2.1, BR2.2, BR2.3, BR2.4, BR2.5, BR2.6, BR2.9, NFR2.2, NFR2.3, NFR3.1, NFR5.1, NFR5.2, NFR7.3, NFR8.1 | `claude/gateway.test.ts` |
| BR2.7, NFR4.1 | `claude/client.test.ts`, `claude/gateway.test.ts`, `run-log/process-guard.test.ts` |
| BR2.8, NFR1.3 | `claude/prices.contract.test.ts` |
| BR2.10, NFR2.1 | `budget/budget-guard.test.ts`, `claude/gateway.test.ts` |
| BR3.1, BR3.3, BR3.5, BR3.6 | `run-log/run-log.test.ts` |
| BR3.2, NFR7.2 | `run-log/journal.test.ts`, `run-log/guards.test.ts`, `integration/u1-three-jobs.test.ts` |
| BR3.4, NFR4.2 | `run-log/redact.test.ts`, `claude/gateway.test.ts` |
| NFR1.1 | `claude/single-door.test.ts`, the lint block of Step 1 |
| NFR4.3 | Workflow contract test in U5 (U1 writes only inside the run folder) |
| NFR4.4 | `package.json` exact pin; dependency review in CI |
| NFR7.1 | This table |

## Requirement traceability

| Requirement | Steps |
|---|---|
| FR4.1 | 9 to 11, 15 |
| FR4.2 | 3 to 4, 9 to 14 |
| FR4.4 | 12 to 13 (cache markers passed through, no Batches) |
| FR4.5 | 6 to 7, 9 to 10 |
| FR4.6 | 9 to 10, 12 to 13 |
| FR10.1 | 6 to 8, 15 |
| FR10.2 | 6 to 7, 12 to 13 |

## Files this plan changes that were here before

- `package.json` and `package-lock.json`: one new pinned dependency.
- `eslint.config.js`: one new block that restricts Anthropic imports and key reads under `scripts/newsroom/`.
- `tsconfig.scripts.json`: only if it does not already include `scripts/newsroom/**`.
- `docs/features/epic-*.md` and `docs/FEATURES.md`: the US-0207 status marker, under the project's story-lifecycle rule.
