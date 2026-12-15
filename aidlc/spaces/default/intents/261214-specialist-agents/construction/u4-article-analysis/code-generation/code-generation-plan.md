# Code Generation Plan: U4 `u4-article-analysis`

## Summary

- Builds: the analyse job. Five specialists (six for the election) read the collected documents, Opus writes the English article, the four existing checks run with one repair attempt, and U3 translates it.
- Touches: new `scripts/newsroom/analyse.ts` and `scripts/newsroom/analyse/` (15 modules and 6 short role guides in Markdown); one date rule in `scripts/render-lib/aggregator/aggregate.ts` (no coverage report from 2026-12-15); story statuses in the feature docs. No new dependency, and nothing is published yet.
- Tests: about 130 Vitest tests in 16 new files, two of them whole runs from collected data to a ready article, plus the aggregator's tests. Claude is always faked, so building and testing cost nothing.

Upstream: `construction/u4-article-analysis/functional-design/` (functional-spec, rules BR1.1 to BR4.8, entities), `nfr-requirements/`, `nfr-design/` (security-design, performance-design, scalability-design, reliability-design, observability-design, logical-components), `inception/units-generation/unit-of-work.md` (U4) and `inception/requirements-analysis/requirements.md`. U4 traces to FR2.1 to FR2.5, FR3.1 to FR3.3, FR4.3, FR4.6, FR5.1, FR5.2, FR6.5, FR9.1, FR9.3 and FR9.4.

Where the NFR design is more exact than `rules.md`, the build follows the NFR design. Where this plan is more exact than either, the build follows this plan.

Change classification (Hack23 `Change_Management.md`): **Normal** change. The new job runs in no workflow until U5. The aggregator's rule changes no existing article. Human review and DCO sign-off before merge.

## Open review items this plan settles

From `nfr-design/reviews/review-01.md` and `functional-design/reviews/review-02.md`:

- **Given addresses (Major).** A web address counts as given only when it is the `url` of a document in the writer's list or the `url` of an evidence item. Both are filled in by code from the bundle. An address that only stands inside a title, an excerpt, a statement or any other text is not given, so a hostile address in a document cannot reach the article. This replaces the sentence in BR2.3 for addresses; dok_ids and parliamentary numbers may still come from any text the writer was sent.
- **Outcomes.** `recordArticles` replaces the whole list, so the job always passes all outcomes so far. A test with three articles checks it.
- **Tags and addresses.** A tag is what U3's `readMarkdown` counts as one (`<` or `</` and a letter, then a space, `/` or `>`), so "<50 %" is text. `<https://…>` is an address and is allowed when it was given. From the end of a bare address, `.`, `,`, `;`, `:`, `!`, `?`, quotes and `*` are dropped, and a `)` or `]` when it has no partner inside the address.
- **Marker escape.** The backslash goes at the very start of the line, before any spaces or invisible characters. Tests cover U+200B and U+FEFF before `<<<`.
- **Address of the election result.** It is the `url` of the entry in `resultFiles` whose `file` equals `ResultSummary.sourceFile`. Without such an entry the evidence has no `url`.
- **Runs for an earlier date.** A run started by hand for a date before 2026-12-15 gets the coverage report, as older articles do. The length check still applies.

## How the contract's layers map to U4

U4 has no database, HTTP endpoint or front end.

- **Data model**: the handoff, the article's parts, the outcome and the roles.
- **Data access**: data blocks, references and links, files, the aggregator's date rule.
- **Business logic**: the plan, the gate and the minimum of specialists.
- **API boundary**: the specialist and writer calls, the article flow, the job and its entry point.

"Frontend behavior" does not apply. Each layer gets Red, Green and Refactor in that order.

## Steps

Tests are in `tests/newsroom/analyse/` unless a path is given.

### Setup

- [x] **Step 1: Structure.** Create `scripts/newsroom/analyse/`, `scripts/newsroom/analyse/roles/` and `tests/newsroom/analyse/`. ESLint, TypeScript and Vitest already cover the folders, so no configuration changes.
- [x] **Step 2: Verify the runner and record the unit-scoped command.** Run `npx vitest run tests/newsroom/analyse/`. No tests exist yet, so the expected output is "No test files found".

### Layer 1: data model

- [x] **Step 3: Red.** Write:
  - `handoff.test.ts` (BR1.4 to BR1.6): a valid reply, also with text around the JSON; no JSON; a missing and a wrongly typed field; nine findings cut to eight; an unknown dokId dropped; only unknown evidence fails; a formation document and `election-result` accepted; a context digest kept without `url`; a link, `articleId` or `__proto__` in the reply ignored; the largest handoff is at most 12,000 characters, links and adjustments included.
  - `parts.test.ts` (BR2.2): the allowed files for an ordinary and an election article; notes required for three, for two and for no documents; missing, repeated, empty and unlisted files; names with `..`, `/`, a backslash and another case; a cut-off reply without an end marker; every fixed name is in the aggregator's order list.
  - `outcome.test.ts` (BR4.7, NFR8.1, NFR8.2): one outcome per status and reason passes the guard; a ready one without files fails it; texts over their maximum fail it; the reader names the first bad entry.
  - `roles.test.ts` (BR1.1, BR1.2): five roles, and six in an election run; every guide exists, is English and at most 12,000 characters; a missing guide is an error; each role's digests.
- [x] **Step 4: Green.** Write `handoff.ts`, `parts.ts`, `outcome.ts`, `roles.ts` and the six guides in `roles/`: `documents.md`, `votes-coalitions.md`, `economy.md`, `outlook-risks.md`, `stakeholders.md`, `election.md`. Each guide says what the role looks for, how to judge confidence, what to leave out, and the rule of political neutrality from `analysis/methodologies/political-style-guide.md`. Each stays under 1,000 words.
- [x] **Step 5: Refactor** while the tests stay green.

### Layer 2: data access

- [x] **Step 6: Red.** Write:
  - `data-block.test.ts` (BR1.3, NFR4.1): exact and near-form marker lines, every kind of line break, U+200B and U+FEFF before `<<<`, and a text without any of them left as it is.
  - `references.test.ts` (BR2.3, NFR4.4, NFR2.4): known and unknown dok_ids, numbers and addresses; an address that stands only in an excerpt is refused; `javascript:`, `data:`, `//host`, `java&#115;cript:`, relative paths and anchors, as links, images and reference links; tags, comments and fences refused; "<50 %" and `(https://…).` accepted; titles of 70 and 71 characters; a 120,000-character hostile text is handled within 2 seconds.
  - `files.test.ts` (BR3.2, NFR4.2, NFR4.3): paths from the fixed lists; a folder outside the run folder refused; emptying touches only the article's folder; the list of files to publish, and an error for a missing, empty or extra file.
  - `tests/render-lib/coverage-report-date.test.ts` (BR3.7): a folder from 2026-12-14 keeps the report, also with `article.sv.md`; one from 2026-12-15 has none; assembling twice, the second time with `article.md` and `article.sv.md` in the folder, gives the same body; with all 15 election files the aggregator adds less than 7,500 characters.
- [x] **Step 7: Green.** Write `data-block.ts`, `references.ts` and `files.ts`, and the date constant in `aggregate.ts`. Run the aggregator's existing tests (the command is in `unit-test-instructions.md`).
- [x] **Step 8: Refactor** while the tests stay green.

### Layer 3: business logic

- [x] **Step 9: Red.** Write:
  - `plan.test.ts` (BR4.1, BR4.2): order by number found, with a tie; a type with nothing included is skipped; an election run gives one article, and none without any document; the writer's document list holds at most 30 entries and 9,000 characters.
  - `gate.test.ts` (BR3.1, BR3.3 to BR3.6): a good ordinary and a good election article pass the real checks; one failure of each check, in the fixed order; a title used yesterday; 36,000 and 36,001 characters, and what the length line tells the writer; 31 failures give 30 and one left out; a missing file means only reply failures; an aggregator that throws is a failure of check `assembly`, and one with a system error code is thrown on.
- [x] **Step 10: Green.** Write `plan.ts` and `gate.ts`.
- [x] **Step 11: Refactor** while the tests stay green.

### Layer 4: the API boundary

- [x] **Step 12: Red.** Write:
  - `specialist.test.ts` (BR1.2 to BR1.4, NFR5.1): the request holds the role's own parts and no other's; a missing digest is named; the system part is the same for two articles; every outcome of U1 gives a result and never an exception.
  - `writer.test.ts` (BR2.1, BR2.4, BR2.5): the request names no missing role; the length asked for in both modes; a repair holds the first attempt and its failures; a cut-off reply asks for a shorter one; a first attempt over 48,000 characters is left out.
  - `limits.contract.test.ts` (NFR2.5): the largest request of each kind fits U1's limits at 3 characters a token plus 5 %.
  - `article.test.ts` (BR1.7, BR2.5, BR4.6, NFR1.2, NFR1.4, NFR2.6, NFR3.1, NFR3.3, NFR3.5), with a fake gateway: the number of calls and the outcome for every outcome of U1 at every step; two answers, three without documents and three with; the election specialist missing; at most six calls at once.
  - `job.test.ts` (BR4.3 to BR4.8, NFR1.3, NFR2.1, NFR3.2, NFR3.4, NFR3.6, NFR8.3, NFR8.4), with U1's real guard and a fake clock: the second and the first article skipped for cost; a retry refused near the limit; monthly limit and deadline in the second article keep the first; three articles where the second fails; a bad bundle and a file error with the outcomes so far in the log; run attempt 2.
  - `summary.test.ts` (NFR8.5, security-design §6): the table; a title with a pipe, backticks, `@name` and a link.
  - `imports.test.ts` (NFR6.1): no `child_process`, GitHub or Claude client in `analyse/`; `outcome.ts` and `summary.ts` pull in none of the rest.
- [x] **Step 13: Green.** Write `specialist.ts`, `writer.ts`, `article.ts`, `job.ts`, `summary.ts` and the entry point `scripts/newsroom/analyse.ts`, which follows `collect.ts`. It needs `NEWSROOM_RUN_DIR` and has no default for it.
- [x] **Step 14: Refactor** while the tests stay green.

### Integration and finish

- [x] **Step 15: Integration tests.** Write `tests/newsroom/integration/u4-analyse.test.ts` (NFR7.2): an ordinary run with two types and an election run, each from a bundle on disk to ready articles. Real: U1's gateway, guard and run log, U2's readers, the aggregator, the four checks, U3's translator and check. Faked: the Claude client, which builds its replies from the request. In the ordinary run one specialist fails and one article needs its repair.
- [x] **Step 16: Build configuration check.** Run the type check, ESLint on the new and changed files, and the coverage command in `unit-test-instructions.md`. Measure U4's own time for the largest article once, for the code summary (target: under 5 seconds).
- [x] **Step 17: Documentation and traceability.**
  - Every new module carries an `@module` header.
  - Write `code-summary.md` (with the hand-off list for U5), `source-manifest.json` and `traceability.json`.
  - Set US-0206 to 🚧 In progress in `docs/features/epic-02-newsroom.md` (its marker and the epic's status line) and `docs/FEATURES.md`. US-0207 and US-0208 already are.

## Rule-to-test table

| ID | Test file |
|---|---|
| BR1.1 | `roles.test.ts`, `article.test.ts` |
| BR1.2 | `roles.test.ts`, `specialist.test.ts` |
| BR1.3, NFR4.1 | `data-block.test.ts`, `specialist.test.ts`, `writer.test.ts` |
| BR1.4, BR1.5, BR1.6 | `handoff.test.ts`, `specialist.test.ts` |
| BR1.7, BR4.6 | `article.test.ts` |
| BR2.1, BR2.4 | `writer.test.ts` |
| BR2.2 | `parts.test.ts` |
| BR2.3, NFR2.4, NFR4.4 | `references.test.ts` |
| BR2.5 | `writer.test.ts`, `article.test.ts` |
| BR3.1, BR3.3 to BR3.6, NFR9.1 | `gate.test.ts` |
| BR3.2, NFR4.2, NFR4.3 | `files.test.ts` |
| BR3.7 | `tests/render-lib/coverage-report-date.test.ts` |
| BR4.1, BR4.2, NFR1.5 | `plan.test.ts` |
| BR4.3, BR4.4, BR4.5, BR4.7, BR4.8 | `job.test.ts` |
| NFR1.1, NFR6.1 | `imports.test.ts`, the existing `tests/newsroom/claude/single-door.test.ts` |
| NFR1.2, NFR1.4, NFR2.6, NFR3.1, NFR3.3, NFR3.5 | `article.test.ts` |
| NFR1.3, NFR2.1, NFR3.2, NFR3.4, NFR3.6, NFR4.5, NFR8.3, NFR8.4 | `job.test.ts` |
| NFR2.2 | none: compared with the first measured runs |
| NFR2.3, NFR2.7, NFR7.2 | `u4-analyse.test.ts` |
| NFR2.5 | `limits.contract.test.ts` |
| NFR5.1 | `specialist.test.ts`, `writer.test.ts` |
| NFR7.1 | coverage command in `unit-test-instructions.md` |
| NFR8.1, NFR8.2 | `outcome.test.ts` |
| NFR8.5 | `summary.test.ts` |

## Requirement traceability

| Requirement | Steps |
|---|---|
| FR2.1, FR2.2, FR2.3 | 3 to 5, 12 to 15 |
| FR2.4, FR2.5 | 12 to 15 |
| FR3.1, FR3.2, FR3.3 | 3 to 8, 12 to 15 |
| FR4.3, FR4.6 | 9 to 15 |
| FR5.1, FR5.2 | 6 to 15 |
| FR6.5 | 12 to 15 |
| FR9.1, FR9.3, FR9.4 | 3 to 5, 9 to 15 |

## Files this plan changes that were here before

- `scripts/render-lib/aggregator/aggregate.ts`: the date rule for the coverage report.
- `docs/features/epic-02-newsroom.md` and `docs/FEATURES.md`: the US-0206 status, under the project's story-lifecycle rule.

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
