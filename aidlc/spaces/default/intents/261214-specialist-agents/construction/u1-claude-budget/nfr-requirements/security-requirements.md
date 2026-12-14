# Security Requirements: U1 `u1-claude-budget`

Upstream: `inception/requirements-analysis/requirements.md` (NFR1 to NFR9, FR10.2), `construction/u1-claude-budget/functional-design/functional-spec.md` and `rules.md` (BR1.1 to BR3.6). Answers Q1 to Q3 are in `nfr-requirements-questions.md`.

U1 is a library (`kind: library`), so this stage produces only the security requirements and the tech-stack decisions. Its cost, duration, reliability and observability targets are written below as requirements on the library, with the NFR they come from. Performance, scalability, reliability and observability files are not produced for a library.

## Requirements

| ID | Requirement | Verified by | Source |
|---|---|---|---|
| NFR1.1 | Every Claude call passes through BudgetGuard: no code path in the newsroom program can reach the Messages API except through `callClaude`. | A test that the SDK client is created in one module only, plus a lint rule (`no-restricted-imports`) for `@anthropic-ai/sdk` outside that module. | NFR1, BR1.1 |
| NFR1.2 | The run's possible spend (spent plus reserved) never passes $4.00, including parallel calls, retries, timeouts and a killed job. To make the killed-job case hold, the journal is write-ahead: a `reserved` line (callId, amount) is appended and flushed when a call is admitted, before it is sent, and a `settled` line follows when it ends. When a later job folds the journal in, a `reserved` line with no matching `settled` line is booked at its full reserved amount. Lines are deduplicated by callId, so a journal folded twice counts each call once. | Tests named in `functional-spec.md` § Tests to write first, plus: a job killed between admission and reply leaves its reservation booked by the next job; folding the same journal twice changes nothing. | NFR1, BR1.2, BR1.4, BR3.2 |
| NFR1.4 | The reservation's input count has a safety margin: the counted input is multiplied by 1.05, rounded up, before it is priced, because the token-count endpoint returns an estimate. | Test that a reservation uses the margin. | NFR1, BR1.2 |
| NFR1.3 | The price file and the call limits change only through a reviewed pull request. A contract test fails when a model in use has no price, or when the article worst case (5 or 6 specialists) would exceed $4.00. | Contract test under `tests/newsroom/` (Q3). | NFR1, BR2.8 |
| NFR2.1 | No call is admitted when less than its 10-minute timeout remains before the job's 55-minute deadline. | Test with a fake clock. | NFR2, BR2.10 |
| NFR2.2 | Every call has a hard wall-clock limit of 10 minutes for the whole request, stream included: an `AbortController` aborts the stream at 10 minutes whatever the SDK's own timeout does once headers arrive. An aborted call is a `timeout` and books its whole reservation (BR1.4). | Test with a fake stream that never ends and a fake clock: the call ends at 10 minutes with outcome `timeout`. | NFR2, NFR3, BR1.4 |
| NFR2.3 | Every token-count request has a 30-second wall-clock limit, and the deadline check of NFR2.1 runs before each count attempt as well as before admission. Three count attempts with backoff therefore take at most about 2 minutes. | Test with a fake count that never answers. | NFR2, BR2.9, BR2.10 |
| NFR3.1 | Every call is streamed; the SDK's own retries are off; at most two retries with capped backoff and jitter, each one admitted by the budget. | Tests with a fake client returning 429, 529 and timeouts. | NFR3, BR2.3 |
| NFR4.1 | The API key is read only from `ANTHROPIC_API_KEY`, which the workflow takes from the GitHub environment `newsroom`. It is never passed as an argument, never written to a file, and never part of an error, a log line or the run log. | Test that a thrown SDK error carrying the key in a header produces a run-log entry, a journal line and a `run-log.error.json` with only status and error type, and that nothing U1 writes to stdout or stderr contains the key. | NFR4, FR10.2, BR2.7 |
| NFR4.2 | Before any file or console line is written, every value that contains the key or a string starting with `sk-ant-` is replaced by `[redacted]`. This covers `run-log.json`, `call-journal.jsonl`, `run-log.error.json` and the job's console output. | Test that writes each of them with a record containing a fake key. | NFR4, BR3.4 |
| NFR4.3 | U1 needs no network access other than the Claude API, and no repository write. It runs inside jobs whose `permissions` are read-only, except the publish job (owned by U5). | Workflow contract test (U5). | NFR4 |
| NFR4.4 | `@anthropic-ai/sdk` is pinned to an exact version, checked by the existing dependency review and CodeQL, and updated through Dependabot. | `package.json`, CI. | NFR4 |
| NFR5.1 | Requests use the API's default `inference_geo` (`global`); the API offers no EU-only option (`us` or `global` only), which settles OQ1. Only public Riksdag data and the role guides are sent; U1 adds no personal data of its own. | Test that a request body has no `inference_geo` set and no field other than model, limits, system, messages, thinking and effort. | NFR5, C-08 |
| NFR5.2 | Requests carry no user or member identifier in `metadata`. | Same test. | NFR5 |
| NFR7.1 | Every rule BR1.1 to BR3.6 and every requirement in this file has at least one Vitest test written first, under `tests/newsroom/`, with a fake Claude client and a fake clock. The test list in `functional-spec.md` is the minimum; Code Generation's plan lists one test per rule ID and is checked against this file. No test calls the real API. Coverage stays at or above the floor (lines 80, statements 80, functions 70, branches 70). | `npm run test:coverage` in CI; the plan's rule-to-test table. | NFR7 |
| NFR7.2 | `run-log.json`, `call-journal.jsonl` and the price file are checked on read with hand-written type guards (Q1); a file that fails the guard stops the job before any call. One exception: a torn last line of `call-journal.jsonl` (a job killed mid-write) is skipped and noted in the run log, because a line is only written whole when the job is alive; any earlier malformed line still stops the job. | Tests with malformed files and with a torn last line. | NFR7, BR3.1, BR3.2 |
| NFR7.3 | Each call kind sends the effort level of Q2 (specialist `medium`, writer and writer repair `high`, translation and translation repair `low`) and adaptive thinking. Effort is part of the per-kind limits, next to model and `max_tokens`. | Test that each kind's request carries its effort and `thinking: {type: "adaptive"}`. | NFR7, BR2.1 |
| NFR8.1 | Every stop, refusal and failed call has a one-line reason in the run log: an `outcome` value plus the API's error type, never a message body. | Tests for each `outcome` value. | NFR8, BR3.3 |

## Threats considered

| Threat | Control |
|---|---|
| The API key leaks through an error message, a stack trace or an uploaded artifact. | NFR4.1 and NFR4.2: errors are recorded by type and status only; redaction before every write; the run folder artifact never holds the key. |
| A prompt injected into a Riksdag document makes the model produce output that runs as code or changes the budget. | U1 treats replies as text and never executes them. Budget and limits are set in code, never from a reply. |
| A bug or a new caller bypasses the budget. | NFR1.1: a single module creates the client, enforced by a lint rule and a test. |
| A re-run, a cancelled job, a stalled stream or a timeout lets spend pass $4.00. | NFR1.2 (write-ahead journal), NFR2.2 (hard abort) with BR1.4, BR3.2 and BR3.6. The Console's $100 monthly limit (C-04) is the outer cap, reported as `monthly-limit`. |
| Someone lowers prices or raises limits to run more articles. | NFR1.3: the change is a reviewed pull request, and the contract test fails if the worst case exceeds $4.00. |
| A compromised SDK release. | NFR4.4: exact pin, dependency review, Dependabot updates reviewed by the maintainer. |

## Not applicable to U1

- **NFR6 Human oversight** and **NFR9 Languages** are about articles and pull requests, which U4 and U5 own.
