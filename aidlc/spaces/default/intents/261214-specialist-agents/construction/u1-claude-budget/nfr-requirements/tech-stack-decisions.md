# Tech Stack Decisions: U1 `u1-claude-budget`

Upstream: `aidlc/spaces/default/codekb/riksdagsmonitor/technology-stack.md`, `inception/requirements-analysis/requirements.md`, `construction/u1-claude-budget/functional-design/functional-spec.md` and `rules.md`. Answers Q1 to Q3 are in `nfr-requirements-questions.md`.

## Decisions

| Area | Decision | Why | Alternatives rejected |
|---|---|---|---|
| Language and runtime | TypeScript (strict, ES modules with `.js` imports) on Node 26, as `.nvmrc` and `engines` set. Code under `scripts/newsroom/claude/` and `scripts/newsroom/run-log/`. | Same stack as every other script; no new runtime. | Python (the 4 existing Python scripts have no tests). |
| Claude client | `@anthropic-ai/sdk`, pinned to an exact version, created in one module only, with `maxRetries: 0`; calls use `messages.stream(...).finalMessage()` with an `AbortController` signal that fires at 10 minutes for the whole stream (NFR2.2); input counted with `messages.countTokens` under its own 30-second abort (NFR2.3) (NFR1.1, NFR3.1). | The official SDK; streaming avoids HTTP timeouts on 16K to 20K outputs; turning SDK retries off keeps every retry inside the budget. | Raw `fetch` (the team builds on official SDKs; more code to test); the SDK's own retries (would bypass BR2.3). |
| Models and limits | Sonnet 5.5 (`claude-sonnet-5-5`) for specialists and translation; Opus 5.5 (`claude-opus-5-5`) for the writer and its repair. Limits as in `entities.md` § CallKindLimits. | Decided in requirements (FR4) and in Functional Design Q1. | — |
| Thinking and effort | Adaptive thinking (Opus 5.5 cannot turn it off). Effort set explicitly per kind (Q2): specialist `medium`, writer and writer repair `high`, translation and translation repair `low`. | Explicit levels, since Opus 5.5 defaults to `medium`; translation needs little reasoning, the writer needs the most. Thinking counts within `max_tokens`, so the worst case does not change. | Model defaults; everything `high` (more truncation risk inside the same `max_tokens`). |
| Refusal fallback | No server-side `fallbacks` parameter. A refusal is a failed call (BR2.6). | A fallback would run on a model outside the price file and outside the budget's worst case. | `fallbacks: "default"`. |
| Prompt caching | `cache_control` markers on the role guide and the shared bundle part, set by callers through the gateway (BR2.5). | Specialists share the bundle within an article; a cache read costs a tenth of input. | Batches API (Q6 in requirements: direct requests first). |
| Prices | `scripts/newsroom/claude/prices.json`, read at start and checked with a type guard; changed only by a reviewed pull request with a contract test (Q3, NFR1.3). | Prices change without code changes; the test keeps the worst case under $4.00. | Constants in code (decided against in Functional Design Q3). |
| File checks | Hand-written TypeScript type guards for the price file, `run-log.json` and `call-journal.jsonl` (Q1). | No new dependency; the shapes are small. | A schema library such as Zod (new dependency to review and pin). |
| Run log storage | `run-log.json` and a write-ahead `call-journal.jsonl` (a `reserved` line at admission, a `settled` line at the end, each appended with one synchronous write) in the run folder, uploaded as a workflow artifact with `if: always()` and read by the next job (BR3.1, BR3.2, NFR1.2). | Works across the three jobs with no other storage. | Supabase or the repository (a write the analyse job must not have). |
| Serialised admission | One in-process async lock (a promise chain) around reserve and settle. | All calls of a job run in one Node process; no external lock is needed. | A file lock (only needed across processes). |
| Tests | Vitest 5 with a fake client implementing the small interface the gateway uses, and a fake clock. Tests under `tests/newsroom/`, test first (NFR7.1). | Team testing posture; no real API in tests. | Recorded HTTP fixtures (brittle with streaming). |

## Risks

- **Writer truncation at `high` effort**: thinking and the article share the writer's 16,000 `max_tokens`. If measured runs show `truncated` outcomes, the fix is to lower the writer's effort or raise its limit, with the worst case checked again by the contract test (NFR1.3).
- **Price drift**: the price file was checked on 2026-12-14. A price rise makes the estimate low until the file is updated; the Console's monthly limit still caps the real spend.
