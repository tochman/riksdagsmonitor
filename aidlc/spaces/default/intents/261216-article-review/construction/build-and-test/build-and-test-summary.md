# Build and Test Summary: Independent Review of Each Article (US-0209)

## Status

Types, bundle and tests pass. The full suite had one failure, caused by outdated packages on this computer. After `npm ci` that test passes. See `test-results.md`.

## Test types

Unit and contract tests with Vitest, run in Node with fakes for Claude and GitHub. The Minimal strategy asks for no further test instructions, so no integration, performance or security files were written.

## Coverage expectations

The project's floor of 80/80/70/70 over the full suite, unchanged.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md | $4.00 per run unchanged; an article's worst case at most $2.90 with both reviews | $2.72, and $2.855 in an election run | `tests/newsroom/claude/prices.contract.test.ts` | build-and-test | Met |
| NFR2 | requirements.md | Weekly review at most $0.50, checked before the call | Ceiling of $0.50 in the budget guard | `tests/newsroom/review/weekly/job.test.ts` | build-and-test | Met |
| NFR3 | requirements.md | Deadlines unchanged; both reviews at the same time | Deadlines untouched; both calls start together | `tests/newsroom/review/review.test.ts` | build-and-test | Met |
| NFR4 | requirements.md | No job with the Claude key can write; the weekly workflow only reads | `contents: read` only; the push step loads no text-handling code | `tests/workflows/newsroom-weekly-review.test.ts`, `tests/newsroom/publish/imports.test.ts` | build-and-test | Met |
| NFR5 | requirements.md | Outside text marked as data; a reviewer's text adds no links, images, mentions or HTML | Data blocks in every request; code spans in every output | `tests/newsroom/review/request.test.ts`, `tests/newsroom/publish/pull-request-text.test.ts` | build-and-test | Met |
| NFR6 | requirements.md | Test output still refused by publish | Refused, also with reviews | `tests/newsroom/publish/prepare.test.ts` | build-and-test | Met |
| NFR7 | requirements.md | Tests first; coverage at or above 80/80/70/70 | 93.6% lines, 92.19% statements, 95.13% functions, 83.37% branches | Full run in `test-results.md` | build-and-test | Met |
| NFR8 | requirements.md | Actions pinned, `harden-runner` first, contract test | All three | `tests/workflows/newsroom-weekly-review.test.ts` | build-and-test | Met |
| SUITE | Testing Contract | The existing suite stays green | 1 failure in the full run, which passes after `npm ci`; the full run was not repeated | `test-results.md` | build-and-test | Met |
| CI | team.md | Tests run in CI before merge | Not applicable here | The plan runs no CI Pipeline; the project's existing checks run on the pull request | none | N/A |

## Readiness

- **Build-ready:** yes.
- **Test-ready:** yes.
- **Deployment-ready:** yes, through a pull request. CI then runs the whole suite and the full build on fresh packages.

## Known limitations

- Whether the workflow's token may make a pull request a draft is first known in a real run.
- If one reviewer gives more than 15 A findings for an article, the pull request lists 15 and counts the rest. The maintainer approved this with the code.
- How well the reviewers judge is first known after real runs.
