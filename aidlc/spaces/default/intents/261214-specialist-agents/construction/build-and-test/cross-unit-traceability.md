# Cross-Unit Traceability: the newsroom with specialist agents

Upstream: `code-generation-plan.md`, `unit-test-instructions.md`, `code-summary.md` and `traceability.json` of each unit. Source: `aidlc engine sensor-traceability --stage build-and-test`, run on 2026-12-15. Every row is owned by Code Generation in the unit named.

**Verdict: fail, for two of 55 requirements.** All 46 functional requirements and seven of nine non-functional requirements are covered. NFR2 and NFR4 each have parts that only a real run or the maintainer's setup can show.

## Not covered

| ID | Part | Why |
|---|---|---|
| NFR2 Duration | U4 NFR2.2: an article under 10 minutes | Deferred by its plan to the first three measured runs |
| NFR2 Duration | U5 NFR2.2: publish under 10 minutes | Deferred by its plan to the first measured runs |
| NFR4 Security | U5 NFR4.9: the key locked to `main` | The branch rule of the GitHub environment is set by the maintainer; the environment does not exist yet |
| NFR4 Security | U1 NFR4.3: job rights and network | Deferred by U1 to U5, and built and tested there (`newsroom.yml`, `tests/workflows/newsroom.test.ts`). No real gap |

## Functional requirements

Paths are under `scripts/newsroom/` unless they start with another folder.

| ID | Unit | Built in | Covered |
|---|---|---|---|
| FR1.1 | U2 | `collect/collector.ts` | Yes |
| FR1.2 | U2 | `collect/documents.ts` | Yes |
| FR1.3 | U2 | `collect/run-request.ts` | Yes |
| FR1.4 | U2 | `collect/context.ts` | Yes |
| FR1.5 | U2 | `collect/wake.ts` | Yes |
| FR1.6 | U2 | `collect/collector.ts` | Yes |
| FR1.7 | U2 | `collect/projection.ts` | Yes |
| FR2.1 | U4 | `analyse/article.ts` | Yes |
| FR2.2 | U4 | `analyse/specialist.ts` | Yes |
| FR2.3 | U4 | `analyse/handoff.ts` | Yes |
| FR2.4 | U4 | `analyse/article.ts` | Yes |
| FR2.5 | U4 | `analyse/article.ts` | Yes |
| FR3.1 | U4 | `analyse/writer.ts` | Yes |
| FR3.2 | U4 | `analyse/writer.ts` | Yes |
| FR3.3 | U4 | `analyse/parts.ts` | Yes |
| FR4.1 | U1 | `budget/budget-guard.ts` | Yes |
| FR4.2 | U1 | `claude/gateway.ts` | Yes |
| FR4.3 | U4 | `analyse/plan.ts` | Yes |
| FR4.4 | U1 | `claude/gateway.ts` | Yes, see the note |
| FR4.5 | U1 | `claude/prices.ts` | Yes |
| FR4.6 | U1, U4 | `budget/budget-guard.ts`, `analyse/job.ts` | Yes |
| FR5.1 | U4 | `analyse/gate.ts` | Yes |
| FR5.2 | U4 | `analyse/article.ts` | Yes |
| FR5.3 | U5 | `scripts/render-lib/aggregator/aggregate.ts` | Yes |
| FR6.1 | U3 | `translate/translator.ts` | Yes |
| FR6.2 | U5 | `scripts/render-lib/article-pages.ts` | Yes |
| FR6.3 | U3 | `translate/check.ts` | Yes |
| FR6.4 | U3 | `scripts/validate-file-ownership.ts` | Yes |
| FR6.5 | U3, U4 | `tests/newsroom/integration/u3-translate.test.ts`, `analyse/article.ts` | Yes |
| FR7.1 | U5 | `publish/prepare.ts` | Yes |
| FR7.2 | U5 | `publish/pull-request-text.ts` | Yes |
| FR7.3 | U5 | `publish/push.ts` | Yes |
| FR7.4 | U5 | `publish/paths.ts` | Yes |
| FR7.5 | U5 | `publish/git.ts` | Yes |
| FR8.1 | U2, U5 | `collect/run-request.ts`, `.github/workflows/newsroom.yml` | Yes |
| FR8.2 | U5 | `.github/workflows/newsroom.yml` | Yes |
| FR8.3 | U5 | `.github/workflows/newsroom.yml` | Yes, see the note |
| FR8.4 | U5 | `tests/workflows/newsroom.test.ts` | Yes |
| FR8.5 | U5 | `.github/workflows/newsroom.yml` | Yes |
| FR9.1 | U4 | `analyse/roles.ts` | Yes |
| FR9.2 | U2 | `collect/election.ts` | Yes, see the note |
| FR9.3 | U4 | `tests/newsroom/integration/u4-analyse.test.ts` | Yes |
| FR9.4 | U4 | `analyse/roles.ts` | Yes |
| FR10.1 | U1 | `run-log/run-log.ts` | Yes |
| FR10.2 | U1, U5 | `run-log/redact.ts`, `.github/workflows/newsroom.yml` | Yes |
| FR10.3 | U5 | `.github/workflows/newsroom.yml` | Yes |

**Notes.** The tool counts a requirement as covered when a unit names the file that builds it. Three rows need more than that:

- **FR4.4**: the gateway passes caching marks on, but the specialists and the writer set none (U4's design, W3). So a real run will show no cache reads, which the requirement's example expects.
- **FR8.3**: the schedule stands as a comment in the workflow. It is turned on after three measured runs, as FR8.2 asks.
- **FR9.2**: the code is there, but val.se's addresses for 2026 are not filled in, so the result would be missing from an election run.

## Non-functional requirements

| ID | Units | Covered |
|---|---|---|
| NFR1 Cost | U1, U3, U4, U5 | Yes for the run; the monthly limit is set in the Claude Console |
| NFR2 Duration | U1 to U5 | No, see above |
| NFR3 Reliability of calls | U1, U2, U4, U5 | Yes |
| NFR4 Security | U1 to U5 | No, see above |
| NFR5 Data protection | U1 to U5 | Yes |
| NFR6 Human oversight | U4, U5 | Yes |
| NFR7 Testability | U1 to U5 | Yes |
| NFR8 Observability | U1, U2, U3 | Yes; U4 and U5 also have their own, in their units' files |
| NFR9 Languages | U3, U4, U5 | Yes |
