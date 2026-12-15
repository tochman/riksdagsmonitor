# Code Generation Plan: U3 `u3-swedish-translation`

## Summary

- Builds: the Swedish translator that U4 calls for each finished English article (one Claude call, a check, at most one second attempt, and `article.sv.md` only when the check passes), and the same check as a command.
- Touches: new `scripts/newsroom/translate/` (8 modules) and `scripts/validate-article-translations.ts`; new `tests/newsroom/translate/`; `scripts/validate-file-ownership.ts` and its test file (allow `article.sv.md` for the content category); `package.json` (one script line, no dependency); the US-0508 status in the feature docs.
- Tests: about 80 Vitest tests in 9 new files, one contract test and one integration test among them, plus the changed ownership tests. All of them use a fake gateway, and none reaches the network.

Upstream: `construction/u3-swedish-translation/functional-design/` (functional-spec, rules BR1.1 to BR3.2, entities), `nfr-requirements/security-requirements.md` (NFR1.1 to NFR9.1), `nfr-design/security-design.md` and `logical-components.md`, `inception/units-generation/unit-of-work.md` (U3) and `inception/requirements-analysis/requirements.md` (FR6.1, FR6.3 to FR6.5). U3 traces to these requirement IDs.

Where `security-design.md` is more exact than `rules.md`, the build follows `security-design.md`. It names the four places at its top: when the failed Swedish text is sent, how figures are compared, images and HTML tags, and texts over 80,000 characters.

Open review item this plan settles:
- NFR-design review-02 **R-07**: `localizedSectionTitle` can fall back to English. The glossary therefore keeps a section title only when the Swedish text exists and differs from the English one. The list holds the titles the aggregator gives its own files, "What Happened", "Why It Matters" and "Key Findings" included. Other section titles are translated freely, because the page's anchors do not depend on them.

Change classification (Hack23 `Change_Management.md`): **Normal** change. It is new code with no effect on the live site, and it needs human review and DCO sign-off before merge.

## How the contract's layers map to U3

U3 has no database, no HTTP endpoint of its own and no front end. Its testable layers are:

- **Data model**: the types and limits, the glossary and the front matter.
- **Data access**: reading the Markdown: headings, links, HTML tags, tables, fences and figures.
- **Business logic**: the comparison of figures and the whole check.
- **API boundary**: the request and reply format, the translator over U1's gateway, the command and the ownership rule.

"Frontend behavior" does not apply. Each layer gets Red, Green and Refactor in that order.

## Steps

### Setup

- [x] **Step 1: Structure** (NFR1.1)
  - Create `scripts/newsroom/translate/` and `tests/newsroom/translate/`.
  - `eslint.config.js`, `tsconfig.scripts.json` and `vitest.config.js` already cover both folders and do not change.
- [x] **Step 2: Verify the runner and record the unit-scoped command.** Run `npx vitest run tests/newsroom/translate/`. No tests exist yet, so the expected output is "No test files found". The command is in `unit-test-instructions.md`.

### Layer 1: data model

- [x] **Step 3: Red.** Write:
  - `glossary.test.ts` (BR1.2, NFR1.3):
    - terms shared by several Swedish forms are on one line with all forms;
    - the order is fixed, and building it twice gives the same text;
    - the section titles include "What Happened" and "Key Findings", leave out "Cycle Trajectory", and leave out a title whose Swedish text equals the English one.
  - `front-matter.test.ts` (BR1.3, NFR5.1):
    - front matter is split off, and an article without it works;
    - writing back sets `language: sv`, adds the Swedish title and description, and keeps every other line as it was;
    - a title with quotes, a colon or a line break is written as valid YAML and read back equal.

  Run them and record the failing output.
- [x] **Step 4: Green.** Write `types.ts` (with `MAX_ENGLISH_CHARS`, `MAX_CHECK_CHARS`, `MAX_REPAIR_SWEDISH_TOKENS` and the mismatch bounds), `glossary.ts` and `front-matter.ts`.
- [x] **Step 5: Refactor** while the tests stay green.

### Layer 2: data access, reading the Markdown

- [x] **Step 6: Red.** Write:
  - `markdown-readers.test.ts` (BR2.1, BR2.2, BR2.5, NFR4.4):
    - headings with level and order, and none from inside fences or comments;
    - link targets with counts: links, images, reference definitions, bare addresses, relative paths, anchors, `href` and `src`, and links in comments;
    - HTML tags by name, opening and closing apart; `<https://…>` and tags in fences, inline code and comments are not counted;
    - table rows, fences with their language, and the first line and the numbers of a diagram.
  - `figure-tokens.test.ts` (BR2.4): one test for each row of the two token tables in `rules.md`, and the named cases: every kind of space in 1 234,5; 12 am and 12 pm; 176:173; an ISO date; JuU44 and Q3; `m` only after a currency.

  Run them and record the failing output.
- [x] **Step 7: Green.** Write `markdown-readers.ts` and the tokenizer in `figures.ts`. Values are held as whole digits and a decimal exponent, never as floating point.
- [x] **Step 8: Refactor** while the tests stay green.

### Layer 3: business logic, the check

- [x] **Step 9: Red.** Write:
  - `compare-figures.test.ts` (BR2.4, NFR7.2, security-design §3):
    - 1.5 billion matches 1 500 miljoner and does not match 1,5 biljoner;
    - 14.30 and "13 200" follow the English article;
    - two ambiguous figures that compete for one English figure pass in both orders;
    - twenty equal ambiguous figures pass;
    - a wrong figure next to an ambiguous one: the report names only the wrong one;
    - an input that reaches 10,000 tried choices fails with the extra line.
  - `check.test.ts` (BR2.1 to BR2.8, NFR2.1, NFR4.4, NFR8.1, NFR9.1):
    - a good translation passes;
    - one test for each mismatch kind, with the text of the mismatch;
    - an added link, an added image and an added `<script>` tag each fail;
    - a decimal comma inside a diagram fails, and a translated label passes;
    - a text 26 % longer fails and one 24 % longer passes;
    - a banned English phrase and an untranslated paragraph of 12 words each fail;
    - all checks run and report in a fixed order, at most 50 mismatches of 200 characters, on one line each;
    - a text over 80,000 characters gives one `length` mismatch;
    - an 80,000-character text with a long run of ambiguous figures ends within 5 seconds.

  Run them and record the failing output.
- [x] **Step 10: Green.** Write the comparison in `figures.ts`, and `check.ts`. `check.ts` uses the existing `extractDokIds`, `findBannedEnglishPhrases` and `countWords` (from `scripts/validators/executive-brief-translations/`) unchanged.
- [x] **Step 11: Refactor** while the tests stay green.

### Layer 4: the API boundary

- [x] **Step 12: Red.** Write:
  - `prompt.test.ts` (BR1.2, BR1.4, NFR1.3, NFR4.3, NFR5.1):
    - the system part is the same for two articles, is marked cacheable, and is under 10,500 characters;
    - a request holds no front matter and no path;
    - a reply with three marked blocks is read; a missing, repeated or empty block is a `format` mismatch; text outside the markers is dropped;
    - an article that contains instructions and marker lines stays in its block.
  - `limits.contract.test.ts` (NFR1.2, NFR1.3): the sizes in security-design §1 fit U1's input caps for `translation` and `translation-repair` with the 5 % margin.
  - `translator.test.ts` (BR1.1, BR1.5 to BR1.9, NFR1.1, NFR1.2, NFR4.1, NFR8.1), with a fake gateway and a temporary run folder:
    - the number of calls and the result for every `Outcome` of U1, in the first and the second attempt;
    - an article of 36,001 characters makes no call and returns `too-long`;
    - a failed check sends the English text, the Swedish text and the mismatches; a first reply over 19,000 output tokens sends no Swedish text;
    - an old `article.sv.md` and an old temporary file are removed at the start;
    - after a pass, only `article.sv.md` is new; after any failure nothing is;
    - a write that fails throws and leaves no temporary file.
  - `validate-command.test.ts` (BR3.1, NFR7.3): exit codes 0, 1 and 2; a folder without `article.sv.md` is named and does not fail; the bodies-only notice; a mismatch that starts with `::` is never at the start of a printed line.
  - `tests/validate-file-ownership-exec-brief.test.ts` (BR3.2, NFR4.2), changed: `article.sv.md` is allowed for content and refused for translation; `article.de.md` is refused for both; a batch with both reports only `article.de.md`.

  Run them and record the failing output.
- [x] **Step 13: Green.** Write `prompt.ts`, `translator.ts` and `scripts/validate-article-translations.ts`. In `scripts/validate-file-ownership.ts`, make the one exception and correct the comments that say every `article.<lang>.md` is forbidden. Add `"validate-article-translations"` to the scripts in `package.json`, beside the brief validator.
- [x] **Step 14: Refactor** while the tests stay green.

### Integration and finish

- [x] **Step 15: Integration test.** Write `tests/newsroom/integration/u3-translate.test.ts` (FR6.1, FR6.3, FR6.5): U1's real gateway, budget guard and run log with a fake Claude client. The first reply has a wrong figure and the second is right. It checks the file, the two logged calls under the label `translator`, and that the command passes on the folder.
- [x] **Step 16: Build configuration check.** Run the type check, ESLint on the new and changed files, and the coverage command in `unit-test-instructions.md`. Measure the check once on a full-length article for the code summary (target: under 1 second).
- [x] **Step 17: Documentation and traceability.**
  - Every new module carries an `@module` header.
  - Write `code-summary.md` (with the hand-off list for U4 and U5 from `logical-components.md`), `source-manifest.json` and `traceability.json`.
  - Set US-0508 to 🚧 In progress in `docs/features/epic-05-languages.md` (its marker and the epic's status line) and `docs/FEATURES.md`.

## Rule-to-test table

Test files are under `tests/newsroom/translate/` unless a path is given.

| ID | Test file |
|---|---|
| BR1.1, BR1.5, BR1.6, BR1.7, BR1.9, NFR1.1, NFR1.2, NFR4.1 | `translator.test.ts` |
| BR1.2, NFR1.3 | `glossary.test.ts`, `prompt.test.ts`, `limits.contract.test.ts` |
| BR1.3, NFR5.1 | `front-matter.test.ts`, `prompt.test.ts` |
| BR1.4, NFR4.3 | `prompt.test.ts` |
| BR1.8, NFR8.1 | `check.test.ts`, `translator.test.ts` |
| BR2.1, BR2.2, BR2.5, NFR4.4 | `markdown-readers.test.ts`, `check.test.ts` |
| BR2.3, BR2.6, BR2.7, BR2.8, NFR9.1 | `check.test.ts` |
| BR2.4, NFR7.2 | `figure-tokens.test.ts`, `compare-figures.test.ts` |
| BR3.1, NFR7.3 | `validate-command.test.ts` |
| BR3.2, NFR4.2 | `tests/validate-file-ownership-exec-brief.test.ts` |
| NFR2.1 | `check.test.ts`, `compare-figures.test.ts` |
| NFR7.1 | coverage command in `unit-test-instructions.md` |

## Requirement traceability

| Requirement | Steps |
|---|---|
| FR6.1 | 3 to 5, 12 to 15 |
| FR6.3 | 6 to 15 |
| FR6.4 | 12 to 14 |
| FR6.5 | 12 to 15 |

FR6.1 also asks for the Swedish page itself. That part is U5's.

## Files this plan changes that were here before

- `scripts/validate-file-ownership.ts` and `tests/validate-file-ownership-exec-brief.test.ts`: one exception for `article.sv.md`, and the tests that said it was forbidden.
- `package.json`: one line under `scripts`.
- `docs/features/epic-05-languages.md` and `docs/FEATURES.md`: the US-0508 status, under the project's story-lifecycle rule.
- The old workflow prompts in `.github/prompts/` still say that no workflow writes `article.<lang>.md`. They belong to the paused workflows and stay as they are.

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
