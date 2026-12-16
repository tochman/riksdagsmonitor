<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T13:27:39Z — infra plan skips code generation and build-and-test; this stage designs the CI gate on top of the existing workflows, and the workflow files are written in Deployment Pipeline.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T13:27:39Z — build job gets actions: read (read-only) for the CI gate, widening NFR2.1/NFR2.2's contents: read; phase check passes with the build check moved to Deployment Pipeline/Execution because no Units or code-generation traceability exist.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T13:27:39Z — triggered on Quality Checks (runs on every main push) and polled the path-filtered unit tests in the build job, instead of triggering on both workflows, so content-only commits still deploy.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T13:27:39Z — team.md still names riksdagsmonitor.com as the ZAP target and AWS as production; to be offered for update at a learnings step.
