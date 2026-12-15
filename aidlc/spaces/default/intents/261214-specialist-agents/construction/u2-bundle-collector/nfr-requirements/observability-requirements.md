# Observability Requirements: U2 `u2-bundle-collector`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR5.2) and `inception/requirements-analysis/requirements.md` (requirements: NFR8).

- **NFR8.2** Collect writes its part of the run log through U1 whatever the outcome, as one `collect` object added with U1's `RunLog.setFields` method, which exists for fields owned by other units. No change to U1 is needed. The object holds:
  - `window`;
  - per type `foundCount`, `includedCount`, `leftOutCount`, `truncated` and `detailsCalls`;
  - each context source's status;
  - `seconds`;
  - `dateFilterIgnored`;
  - `phaseBudgetsHit` (the phases of NFR2.3 that reached their budget).

  The stop reason is set with U1's `setStopReason`, and one-line notes with `addNote`. U2 owns the type and guard of the `collect` object (in `scripts/newsroom/bundle/`), and U4 and U5 read it through that guard. Measured: one unit test per outcome (complete, no-new-documents, mcp-unavailable, failed), each checked with the guard.
- **NFR8.3** Each stop or failure has a **one-line reason** in the job log and the run log, for example `mcp-unavailable: no tools list after 6 tries`. Error text from a server is cut to 200 characters and passed through U1's redaction. Measured: unit tests on the messages.
- **NFR8.4** The job summary (`$GITHUB_STEP_SUMMARY`) shows a short table of the window, the counts per type and the failed sources, so the maintainer can see what a run collected without downloading the artifact. Measured: a unit test on the summary text. The workflow step that writes it is checked in U5.
