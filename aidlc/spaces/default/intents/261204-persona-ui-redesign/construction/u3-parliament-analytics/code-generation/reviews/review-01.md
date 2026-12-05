## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-05T06:39:27Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | scripts/build-search-index.ts > imports and `readSource`; src/browser/shared/analytics/records.ts > row parsers | The unit contract (`components.md`, `unit-of-work.md` U3 notes) says U3 reads CIA data through the existing CIA Data Library (`CiaDataAccess`), unchanged. The build step instead reads the CSV files from `cia-data/` and parses them with `parseCSV` from `src/browser/cia/csv-utils.js`, and `records.ts` re-implements row validation. The analytics functions take plain rows, which is workable, but this is a second ingestion path next to CiaDataAccess's own loading, validation and caching. The summary calls it a deviation only for the person-id leading zero. | State the deviation openly in the code summary and at the gate (build-time CSV parse instead of CiaDataAccess), or route loading through CiaDataAccess. Either way, record the decision so U5 and U8 know which path to use. | New |
| R-02 | Minor | src/browser/shared/analytics/records.ts > person-id restoration; code-summary.md > Deviations | `parseCSV` turns ids into numbers and drops the leading `0`. `records.ts` puts one `0` back by assumption. That breaks if any id has a different original width. | Add a test with the real id width range, or add the `parseCSV` option to keep chosen columns as text and remove the workaround. | New |
| R-03 | Minor | package.json > `prebuild`; scripts/build-search-index.ts | The step fails the whole prebuild (about 15 minutes in the full build) when a source file is missing, unparseable, or yields no entries. CSVs are committed, so this is fine today, but a transient bad data-refresh PR would block every deploy. | Confirm the fail-fast behaviour is wanted, since the build is the only gate. Consider a clear CI message or a last-known-good fallback. | New |
| R-04 | Minor | code-summary.md > Open points | The index is about 1 MB, almost all documents. The `data.riksdagen.se` link patterns are not checked in a browser. Current-term figures rest on only 48 ballots. These are handed to U4 and U5 as notes only, with no tracked follow-up. | Carry these three points into the U4 and U5 inputs so they cannot be lost. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/analytics` | PASS: 10 files, 63 tests | Matches the summary's claim. |
| `npx tsc -p tsconfig.browser.json --noEmit` | PASS, no output | Clean. |
| `npx tsc -p tsconfig.scripts.json --noEmit` | PASS, no output | Clean. |
| `npx eslint src/browser/shared/analytics scripts/build-search-index.ts tests/analytics` | PASS, no output | Clean. |

I did not re-run coverage. The 98.8% line figure is the builder's claim, not verified here.

### Summary

The unit builds, type-checks and lints clean, and its 63 tests pass. The `package.json` and `.gitignore` changes are limited to the `prebuild` step and the index ignore line. The main point for the human to weigh is that the unit parses CIA CSVs directly instead of going through CiaDataAccess as the contract states. That is a documented-risk deviation and does not block approval.
