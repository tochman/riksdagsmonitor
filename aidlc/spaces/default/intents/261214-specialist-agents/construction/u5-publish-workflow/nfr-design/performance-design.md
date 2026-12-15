# Performance Design: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/performance-requirements.md` (performance-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec).

- **No Claude call (NFR1.1)**: no module of `publish/` reaches `claude/client.ts`, `claude/gateway.ts`, the Anthropic package or `translate/translator.ts` by any import. The run log's use of `claude/limits.ts` and `claude/prices.ts` makes no call and is allowed. The existing test for the one importer of the Claude client covers the new folder, and a second test follows the imports of both publish steps.
- **Cost shown (NFR1.2)**: the summary takes `totals` from the run log, which U1 derives from the call records. Nothing is added up again, except the cost per article, as in U4's job summary.
- **Time limits (NFR2.1, NFR2.3)**: `timeout-minutes: 60` on each job. Every `git` and `gh` process gets a limit of 120 seconds from one function, `runCommand`, and is stopped when it runs out.
- **Under 10 minutes (NFR2.2)**: articles are rendered one after another in the same process; assembling and rendering one takes seconds. npm's cache is used, as in the other workflows. Only the first real runs can confirm the figure.
