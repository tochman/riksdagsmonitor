# Logical Components: U4 `u4-article-analysis`

Upstream: `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions), the other requirement files of this unit (performance-requirements, security-requirements, scalability-requirements, reliability-requirements, observability-requirements) and `functional-design/functional-spec.md` (functional-spec).

## Modules

| Module | Role | Depends on |
|---|---|---|
| `scripts/newsroom/analyse.ts` | Entry point: process guard, environment, client, budget guard and gateway, job summary, exit code | `analyse/job.ts`, U1 |
| `scripts/newsroom/analyse/job.ts` | W1: plan, the loop over articles, stop reasons, outcomes | `plan.ts`, `article.ts`, U1 run log, U2 readers |
| `analyse/plan.ts` | BR4.1, BR4.2: the plan (pure) | U2 types |
| `analyse/article.ts` | W2: one article end to end | all below, U3 |
| `analyse/roles.ts` and `analyse/roles/*.md` | The six roles and their guides; reads and checks the guides | none |
| `analyse/data-block.ts` | Marker lines and the escape (pure) | none |
| `analyse/specialist.ts` | W3: request, call, result | `handoff.ts`, `roles.ts`, `data-block.ts`, gateway |
| `analyse/handoff.ts` | Types, guard, evidence, links and cutting (pure) | U2 types |
| `analyse/parts.ts` | The allowed files of an article and reading them from a reply (pure) | aggregator's order list |
| `analyse/writer.ts` | W4: requests and the two attempts' calls | `parts.ts`, `data-block.ts`, gateway |
| `analyse/references.ts` | References, links, tags and title (pure) | U3's `readMarkdown`, `extractDokIds` |
| `analyse/gate.ts` | W5: assembling, the four checks, one GateResult | aggregator, the checks, renderer's title function |
| `analyse/files.ts` | Every path and write | `node:fs` |
| `analyse/outcome.ts` | ArticleOutcome, guard, reader for U5 | U1 types |
| `analyse/summary.ts` | `markdownCell`, job summary (pure) | `outcome.ts` |
| `scripts/render-lib/aggregator/aggregate.ts` (existing) | One date constant: no coverage report from 2026-12-15 | no new dependency |

Paths starting with `analyse/` are under `scripts/newsroom/`. U5 imports only `outcome.ts` and `summary.ts`.

## Failure domains and blast radius

| Failure | Blast radius |
|---|---|
| One specialist | That role; the article goes on when at least three answered, documents among them |
| Too few specialists, writer, gate or translation | That article; the next one starts |
| Budget | The article at hand when a call is refused, and all later ones |
| Monthly limit or deadline | The article at hand and all later ones; finished ones stay ready |
| Bad bundle, file error | The job; outcomes so far are in the run log, and U5 does not publish after a failed job |

## Shared resources

- The run folder: U2's files are read only; U4 writes `articles/` and `handoffs/`.
- U1's run log and budget, used by U4 and U3 in the same process.
- The repository checkout, read only: `analysis/daily/` for earlier titles and `analysis/methodologies/` for the banned phrases.
- The aggregator and the checks, shared with the site build. The only change to them is the date constant.
