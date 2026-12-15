# Observability Design: U2 `u2-bundle-collector`

Upstream: `nfr-requirements/observability-requirements.md` (observability-requirements: NFR8.2 to NFR8.4) and `functional-design/functional-spec.md` (functional-spec).

- **Run log part (NFR8.2).** `CollectReport` is defined in `scripts/newsroom/bundle/collect-report.ts`, with its guard `isCollectReport`. Collect builds it during the job and writes it once with `log.setFields({ collect: report })` in a `finally` block, so a failed job still records how far it got. The stop reason goes through `log.setStopReason`, and the notes through `log.addNote`. U4 and U5 read the report with `readCollectReport(log)`, which runs the guard.
- **One-line reasons (NFR8.3).** `reasonLine(kind, detail)` returns `<kind>: <detail>`, with the detail cut to 200 characters and passed through U1's `redactString`. Every stop, failure and failed source uses it, and the same line goes to `safeConsole.error` and to the run log.
- **Job summary (NFR8.4).** `renderCollectSummary(report)` returns Markdown: the window, a table with one row per type (found, included, left out, truncated) and the failed sources. The entry point appends it to the file named by `GITHUB_STEP_SUMMARY` when that variable is set. The function is pure, so its tests need no file system.
