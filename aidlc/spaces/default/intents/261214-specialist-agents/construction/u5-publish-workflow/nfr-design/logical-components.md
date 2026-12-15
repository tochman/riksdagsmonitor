# Logical Components: U5 `u5-publish-workflow`

Upstream: `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions), the other requirement files of this unit (performance-requirements, security-requirements, scalability-requirements, reliability-requirements, observability-requirements) and `functional-design/functional-spec.md` (functional-spec).

## Modules

| Module | Role | Depends on |
|---|---|---|
| `.github/workflows/newsroom.yml` | W1: the three jobs | the three entry points |
| `publish/prepare.ts` | Entry point and first step: `checkOrigin`, plan, articles, plan file, job summary when it ends the job | `plan.ts`, `article.ts`, `command.ts`, `pull-request-text.ts`, `report.ts`, `console.ts`, U1 run log, U2 readers, U4 `outcome.ts` |
| `publish/push.ts` | Entry point and second step: token, branch, commit, pull request, report, job summary | `plan.ts`, `git.ts`, `github.ts`, `pull-request-text.ts`, `report.ts`, `console.ts`, U1 run log and redaction, U4 `outcome.ts` |
| `publish/plan.ts` | Types, guards, `readRunDate`, reading and writing the plan file | U4 `outcome.ts` |
| `publish/paths.ts` | Every path and the branch name (pure) | `plan.ts` |
| `publish/article.ts` | W3: copy, assemble, compare, render, check, put back | `paths.ts`, `page-check.ts`, render-lib |
| `publish/page-check.ts` | BR2.4 and NFR4.12 | happy-dom, htmlhint |
| `publish/command.ts` | `runCommand`, the only place that starts a process, with its time limit; `withRetry` | `node:child_process` |
| `publish/console.ts` | One-line console texts | U1 `safeConsole` |
| `publish/git.ts` | Branch state, articles to keep, commit, push | `command.ts`, `paths.ts` |
| `publish/github.ts` | Open pull request, common commit, open, change | `command.ts` |
| `publish/pull-request-text.ts` | Title, `renderRunSection`, `composeBody` (pure) | U4 `summary.ts` (`markdownCell`), `outcome.ts` |
| `publish/report.ts` | PublishReport, `PublishError`, messages | U1 types |
| `scripts/render-lib/article-pages.ts` (new) | `renderArticlePages`: the texts of a folder's pages, for the command and for prepare | `article.ts`, `article-merge.ts`, `article-translation.ts` |
| `scripts/render-lib/article-translation.ts` (new) | Comparing headings, cutting sections, moving ids | U3's heading reader, moved to a place both may import |
| `scripts/render-lib/newsroom-dates.ts` (new) | The date 2026-12-15 | none |
| `scripts/render-lib/aggregator/aggregate.ts`, `article.ts`, `markdown/pipeline.ts`, `political-context.ts`, `article-scannability.ts`, `scripts/render-articles.ts` (existing) | BR2.1 to BR2.3, BR2.5 | the new files above |

Paths starting with `publish/` are under `scripts/newsroom/`. `scripts/render-lib/` must not import from `scripts/newsroom/`, so the heading reader moves to `scripts/render-lib/markdown/` and U3 imports it from there.

## §4 Paths

`articleTarget(date, type)` is `analysis/daily/<date>/<type>`; `pagePath(date, type, language)` is `news/<date>-<type>-<language>.html`; `branchName(date)` is `newsroom/<date>`. The allowed paths of BR3.3 are made from these three and nothing else.

## Failure domains and blast radius

| Failure | Blast radius |
|---|---|
| One article's files, text or page | That article; the others go on |
| Prepare | The run's publishing; GitHub is untouched |
| Push | The run's publishing; the branch is old or new, never in between |
| A wrong storage host list | The upload of a job, and so the run |
| The renderer's new path | Pages of articles with `article.sv.md`; the site build stops when one cannot be made |
| The date rules | Articles from 2026-12-15 on |

## Shared resources

- The run folder, handed from job to job as an artifact.
- The branch `newsroom/<date>` and its pull request, shared with the maintainer's edits. The push condition protects them.
- The renderer and aggregator, shared with the site build. The reference pages protect the archive.
- The GitHub environment `newsroom`, set up by the maintainer.
