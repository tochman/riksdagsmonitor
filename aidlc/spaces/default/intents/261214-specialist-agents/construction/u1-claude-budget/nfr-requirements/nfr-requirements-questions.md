# NFR Requirements Questions: U1 `u1-claude-budget`

Upstream: `construction/u1-claude-budget/functional-design/functional-spec.md`, `rules.md`, and `inception/requirements-analysis/requirements.md` (NFR1 to NFR9).

Settled without a question:
- **OQ1 (EU-only processing)**: the Claude API's `inference_geo` accepts only `"global"` (the default) and `"us"`; there is no EU-only option. Under NFR5 the run therefore uses the default (`global`). Only public Riksdag data is sent (C-08).
- **SDK pinning**: `@anthropic-ai/sdk` is pinned to an exact version, like every other dependency in `package.json`, and updated through Dependabot.
- **Node and TypeScript**: Node 26 (`.nvmrc`), strict TypeScript, ES modules, no `any`.

## Q1. How are `run-log.json`, the call journal and the price file checked when they are read?

A. Hand-written type guards in TypeScript, with no new dependency (Recommended)
B. Add a schema library (for example Zod) as a new dependency
C. No check beyond `JSON.parse`; trust the files
X. Other (please specify)

[Answer]: A

## Q2. Which effort level does each kind of call use? (Opus 5.5 defaults to `medium`, Sonnet 5.5 to `high`. Effort changes depth and token use, but the worst case stays bounded by `max_tokens`.)

A. Set explicitly: specialists `medium`, writer and writer repair `high`, translation `low` (Recommended)
B. Leave each model's default
C. Everything at `high`
X. Other (please specify)

[Answer]: A

## Q3. Who can change the price file and the call limits?

A. Only through a reviewed pull request, with a contract test that fails if a model used has no price or a limit makes the article worst case exceed $4.00 (Recommended)
B. A reviewed pull request, with no extra test
X. Other (please specify)

[Answer]: A
