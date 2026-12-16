# Traceability: Independent Review of Each Article (US-0209)

**Verdict: pass.** All 45 requirements are covered. None is uncovered. This work has no separate units; everything was built in Code Generation.

Paths are under `scripts/newsroom/` unless they start with `tests/` or `.github/`.

| ID | File |
|---|---|
| FR1.1 | `review/review.ts` |
| FR1.2 | `tests/newsroom/review/request.test.ts` |
| FR1.3, FR1.4 | `review/request.ts` |
| FR1.5 | `claude/limits.ts` |
| FR1.6 | `analyse/article.ts` |
| FR2.1 | `review/guides/cold-reader.md` |
| FR2.2, FR2.3, FR2.4 | `review/guides/source-reviewer.md` |
| FR2.5 | `tests/newsroom/review/guides.test.ts` |
| FR2.6 | `review/report.ts` |
| FR3.1 | `tests/newsroom/review/guides.test.ts` |
| FR3.2 | `review/report.ts` |
| FR4.1, FR4.2, FR4.3, FR4.4, FR4.6 | `publish/pull-request-text.ts` |
| FR4.5 | `tests/newsroom/analyse/article.test.ts` |
| FR5.1, FR5.5 | `publish/push.ts` |
| FR5.2 | `review/outcome.ts` |
| FR5.3 | `publish/github.ts` |
| FR5.4 | `tests/newsroom/publish/push.test.ts` |
| FR6.1 | `review/review.ts` |
| FR6.2 | `publish/pull-request-text.ts` |
| FR6.3 | `tests/newsroom/review/review.test.ts` |
| FR7.1 | `review/review.ts` |
| FR7.2 | `analyse/files.ts` |
| FR8.1, FR8.4 | `.github/workflows/newsroom-weekly-review.yml` |
| FR8.2 | `review/weekly/articles.ts` |
| FR8.3 | `review/guides/weekly-reader.md` |
| FR8.5, FR8.6, FR8.7 | `review/weekly/job.ts` |
| NFR1 | `tests/newsroom/claude/prices.contract.test.ts` |
| NFR2 | `tests/newsroom/review/weekly/job.test.ts` |
| NFR3 | `review/review.ts` |
| NFR4, NFR8 | `tests/workflows/newsroom-weekly-review.test.ts` |
| NFR5 | `tests/newsroom/review/request.test.ts` |
| NFR6 | `tests/newsroom/publish/prepare.test.ts` |
| NFR7 | `tests/newsroom/review/review.test.ts` |

FR4.6 has one approved exception: more than 15 A findings from one reviewer are counted and not all listed.
