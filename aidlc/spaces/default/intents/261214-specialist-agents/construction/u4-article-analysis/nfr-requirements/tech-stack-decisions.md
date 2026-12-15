# Tech Stack Decisions: U4 `u4-article-analysis`

Upstream: `codekb/riksdagsmonitor/technology-stack.md` (technology-stack), `inception/requirements-analysis/requirements.md` (requirements), `functional-design/functional-spec.md` (functional-spec) and `functional-design/rules.md` (rules).

U4 adds no dependency.

| Area | Decision | Why | Alternatives rejected |
|---|---|---|---|
| Language and runtime | TypeScript (strict, ES modules with `.js` imports) on Node 26, under `scripts/newsroom/analyse/` | Same stack as U1 to U3 | None considered |
| Claude calls | U1's `callClaude` with the kinds `specialist`, `writer` and `writer-repair`; models, effort and limits from U1 | Decided in requirements and U1 | A client of its own (goes past the budget) |
| Role guides | One Markdown file per role beside the code, read at the start of the job; a missing or too long guide fails the job | ADR-005: roles as data, easy for the maintainer to edit | Guides as strings in code; the old templates (1.8 MB) |
| Handoff format | JSON in the reply, read and checked by hand-written guards | Small, regular data. U1's request has no field for structured output, and the prompt plus the guard are enough: a bad handoff costs one specialist, not the article | Adding structured output to U1 (a change to a finished unit); a schema library (new dependency) |
| Article format | Markdown files between marker lines | Long Markdown needs no escaping, and a cut-off reply shows by its missing end marker. The same form as U3 | JSON with whole files as strings; one call per file (more cost) |
| Assembling | The existing `aggregateAnalysis`, called as a function | The site build uses the same one, so the text stays the same | A new assembler |
| Coverage report | One date constant in the aggregator (BR3.7) | The same answer for U4, U5 and the build, with nothing to pass on | An option (the build would not know it); a marker file (it would be published) |
| Gate | The four existing checks as imported functions | FR5.1; they are exported and tested | Starting the commands as child processes |
| Address of the election result | The entry in U2's `resultFiles` whose `file` equals `ResultSummary.sourceFile` | It is the file the summary was read from | The first entry (may be a file that could not be read) |
| Tests | Vitest 5 under `tests/newsroom/analyse/`, with a fake gateway and temporary folders | Team testing posture; the approved unit check covers the folder | Recorded Claude replies (none exist before the first measured run) |

## Risks

- **Citation density**: validate-article wants a reference per 160 to 200 words over the whole article. The writer is told so, but the first measured runs show whether it holds without repairs.
- **Replies that break the form**: a handoff that is not valid JSON costs a specialist. If the run log shows this often, structured output in U1 is the next step.
- **Runs for an earlier date**: a run started by hand for a date before 2026-12-15 gets the coverage report, because the rule goes by date. It adds about 1,700 characters, and the length check still applies.
