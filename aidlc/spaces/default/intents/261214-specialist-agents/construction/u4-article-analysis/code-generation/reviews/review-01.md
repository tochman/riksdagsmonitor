## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T10:59:37Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | scripts/newsroom/analyse/references.ts > checkText and scripts/newsroom/translate/markdown-readers.ts > takeLinks | Addresses are read from link syntax, autolinks, definitions, `href`/`src` and bare `http(s)://` or `www.` text. A bare e-mail address in running text (`name@host.se`) is not read as an address, and a GFM renderer turns it into a `mailto:` link in the published article. No validator in `scripts/validators/article/` refuses it either. | Count a bare e-mail address (and a `mailto:` literal) as an address in the check, so the gate refuses it as not given. Add a test. | New |
| R-02 | Minor | scripts/newsroom/bundle/guards.ts > isHttpsUrl, used for `sourceUrl`; scripts/newsroom/analyse/plan.ts > writerDocuments | A bundle `sourceUrl` only has to start with `https://`. The new rule makes it a given address that `isPlainAddress` then judges. A `sourceUrl` with a space, a control character or `&#` is sent to the writer as the "address" to copy, and any link to it fails the gate. Both attempts are then spent and the article is dropped as `gate-failed`. | In `writerDocuments`, leave out (or in `plan.ts`, treat as bad bundle) any `sourceUrl` that `isPlainAddress` refuses, so the writer is not told to copy an address the gate will refuse. Cover it with a test. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u4-article-analysis/code-generation/code-summary.md > Key implementation decisions | The summary says the reference density is "a reference in every 120 words (the gate allows 160)". `scripts/validators/article/rules/citation-density.ts` has a threshold of 200. The prompt is stricter than the gate, so this is safe, but the document states a number that does not match the code. | Correct the stated gate figure, or say which rule the 160 comes from. | New |
| R-04 | Minor | scripts/newsroom/analyse/writer.ts > INSTRUCTIONS (MAX_WRITER_SYSTEM_CHARS) | The 12,000-character cap on the writer's system part is met only by the current banned-phrase list. `%PHRASES%` is filled from `loadBannedPhrases()` at run time, so a longer list would raise the system part past what the cost limits were sized for, with no run-time check. | Check the length of the finished system part in `buildWriterRequest`, or keep the contract test that fails when the cap is exceeded, and name that test in the summary. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/newsroom/analyse/ tests/newsroom/integration/u4-analyse.test.ts tests/render-lib/coverage-report-date.test.ts | PASS: 18 files, 376 tests | Matches the code summary. |
| npx vitest run tests/render-lib-leaf-modules.test.ts tests/section-title-i18n.test.ts tests/render-lib.test.ts | PASS: 3 files, 272 tests | The date rule and the one changed test do not break the aggregator's tests. |
| npx tsc --noEmit -p tsconfig.scripts.json | clean, no output | No type errors. |
| npx eslint scripts/newsroom tests/newsroom scripts/render-lib/aggregator/aggregate.ts tests/render-lib/coverage-report-date.test.ts | clean, no output | No lint errors. |

### Summary

The intended address rule is implemented as stated. `givenReferences` takes ids and numbers from every text sent, and addresses only from document `address` and evidence `url`. `readHandoff` ignores any `url` in the specialist's reply and fills it from the bundle. Excerpts and statements no longer count as given. I found no way for untrusted text to reach a path (names come from fixed lists and dokIds matching `^[A-Za-z0-9_-]+$`), the system part (repository text only) or the published article unchecked, apart from the bare e-mail gap. Spending is bounded: one call per role, one writer call, at most one repair, the translation's own, and a worst-case check per article before it starts. The prompts agree with the gate, and where they differ the prompt is stricter. Only Minor findings remain.
