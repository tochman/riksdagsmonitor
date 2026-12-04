# Code Summary: Documentation Inventory, Recommendation and Changes

Zero-Unit build. Deliverables are documents only (C1, ADR-006). No code, page, workflow, agent profile or generated tree was touched, and no Markdown file was created in the project. This summary and the plan's ticks are the only writes inside this work's record, apart from the FR4.3 correction (Step 11).

Change classification (Hack23 `Change_Management.md`): **Standard change** (documentation update). It still needs the maintainer's content review, human review of AI-assisted work, and DCO sign-off before it merges. Nothing was committed, pushed or opened as a pull request.

## Files

### Deleted (`git rm`, Step 4, B2)

- `PROJECT_DELIVERY_SUMMARY.txt` (D-36)
- `docs/JSDOC_README.md` (D-38)
- `cia-data/ANALYSIS_SUMMARY.md` (D-42)
- `cia-data/IMPLEMENTATION_SUMMARY.md` (D-43)
- `analysis/audits/headers-footers-inventory.md` (D-57)

### Archived (`git rm`, Step 5, B3; restore with `git show 7013442c:<file>`)

- `SwedishElection2026PoliticalAttacks.md` (D-34)
- `media-framing-analysis.md` (D-35)

### Modified

| File | Step | What changed |
|---|---|---|
| `ARCHITECTURE.md` | 6, 9, 10 | `Chart.js/D3.js` reworded to "Chart.js and D3.js"; render-lib paths repointed to `aggregator/index.ts` and `markdown/index.ts`; dead `policy-analysis.ts` bullet removed; Mermaid model label `claude-opus-5.5`; new subsection "Documentation review, December 2026" (the summary report) |
| `FLOWCHART.md` | 6 | Removed dead enhancer path from a Mermaid node label; multi-provider test replaced by `tests/imf-precedence-contract.test.ts` |
| `STATEDIAGRAM.md` | 6 | `validate-news-translations.js` to `.ts` (Mermaid notes, table, usage via `npx tsx`); production-guarantee bullets rewritten without deleted files |
| `MINDMAP.md` | 6 | IMF test leaves repointed (Mermaid mindmap) |
| `SWOT.md` | 6 | `load-cia-stats` and `update-stats-from-cia` to `.ts`; S8 heading reworded |
| `BCPPlan.md` | 6 | Playbook commands now use real files and scripts (`cia-data/data-manifest.json`, `cia-data/download-csv.sh`, `npm run validate-data`); IMF-BCP-04 points at `tests/imf/` |
| `TESTING.md` | 6 | Chart.js mock example points at `tests/visualizations.test.ts`; watch example uses a real test; IMF test table and principles repointed; never-built vintage test described without a path |
| `TRANSLATION_GUIDE.md` | 6 | Validator usage `npx tsx scripts/validate-news-translations.ts` |
| `Article-Generation.md` | 6 | render-lib paths repointed (`cleanArtifactBody` to `aggregator/cleaning/structural.ts`); 4 never-built `js/*.mjs` proposals described without paths. No hunk inside lines 178 to 197 |
| `cia-data/README.md` | 6 | Dashboard files repointed to `src/browser/dashboards/election-cycle.ts` and `risk-dashboard.ts`; download and config examples rewritten around the CIA `sample-data` base URL |
| `analysis/README.md` | 6 | Rows for the removed `scripts/analysis-framework/` and `scripts/ai-analysis/` removed |
| `SECURITY_ARCHITECTURE.md` | 7 | Line 139 link now `Incident_Response_Plan.md` |
| `THREAT_MODEL.md` | 7 | 5 framework links replaced by one `Compliance_Checklist.md` link, keeping each framework name; EU AI Act badge relinked |
| `README.md` | 8, 9 | Part C statement word for word in place of the Mission section; tagline and the two header paragraphs replaced; model, skill count, workflow count, cache times, news-file count, SRI claims, stack versions, test count and the release-deploy claim corrected |
| `WORKFLOWS.md` | 9 | Mermaid model label; workflow count 54/26 corrected to 53/25 (3 places) |
| `AGENTS.md`, `SKILLS.md` | 9 | Skill count 91 to 92; `SKILLS.md` list gains item 92 `agentic-workflows` (added 2026-11-01, missing from the list) |
| `CONTRIBUTING.md` | 9 | Step 5 now states the test-first order |
| `RELEASE_PROCESS.md` | 9 | States that a release does not deploy to S3; S3/CloudFront content now sits under "Production deploys: a separate manual run of `deploy-s3.yml`" |
| `inception/requirements-analysis/requirements.md` | 11 | FR4.3: 14 to 13 article types, with the note on the translation workflow |

## Key decisions

- **Facts verified before writing:**
  - The model is `claude-opus-5.5` in 13 news workflows and `claude-sonnet-4.6` in `news-translate.md`.
  - The counts are 92 `SKILL.md` files, 24 agents, and 25 + 14 + 14 = 53 workflow files.
  - `DEFAULT_CACHE_TTL` is 7 days, and the committees dashboard uses 24 hours.
  - `git ls-files news` counts 6,142 files.
  - No page loads a script from an outside CDN, and `vite.config.js` records that first-party SRI was removed. So all three README SRI claims were false.
  - `release.yml` has no S3 or CloudFront step.
- **Successor rule (Step 6).** I traced each missing path with `git log` or a module of the same name:
  - `render-lib/aggregator.ts` became `aggregator/index.ts`, and `markdown.ts` became `markdown/index.ts`.
  - The validation and stats scripts are now `.ts`.
  - `tests/imf-client.test.ts` was split into `tests/imf/` and `tests/imf-fetch/` (#2620).
  - `js/election-cycle-dashboard.js` and `js/risk-dashboard.js` became `src/browser/dashboards/*.ts`.
  - The precedence role of the deleted multi-provider test now sits in `tests/imf-precedence-contract.test.ts`.
  - With no successor, I removed the reference: `policy-analysis.ts`, `article-quality-enhancer.ts`, `scripts/analysis-framework/`, `cia-data/*export.json`, and the never-built `js/*.mjs`, `banned-patterns` and `imf-vintage-discipline` files.
  - No path was invented.
- **False matches from check 1.** Seven of the 30 Red lines were not missing files:
  - `js/D3.js` comes from "Chart.js/D3.js".
  - `data/view_*_sample.csv` (5 lines) comes from the real remote URLs `.../sample-data/view_*.csv`.
  - `src/browser/cia/visualizations.js` is the correct TypeScript ESM `.js` specifier. The tsconfigs do not allow `.ts` specifiers.

  I changed the wording rather than the URLs or the code convention: "Chart.js and D3.js", examples built on the base URL, and the snippet pointing at the real test. Every URL and import stated is still correct.
- **README statement (Step 8).** The full Part C text replaces the Mission section, word for word without the `> ` markers. Line 3 became the statement's first sentence. The two header paragraphs became the statement's second and third sentences plus a pointer to the new section. They sit inside an HTML `<td>`, where a Markdown heading would not render.
- **Overdue reviews (Step 10).** 17 documents have a passed "Next Review" date in their top header, which matches F3. Two more give a passed date only in their footer (`TRANSLATION_GUIDE.md` 2026-05-05, `FUTURE_SECURITY_ARCHITECTURE.md` 2026-08-31). The report names them separately. No review date was moved.

## Red: checks 1 to 7 on the unchanged tree (Step 3)

- **Check 1:** failed. It printed 30 "cannot access" lines:
  ```
  cia-data/export.json, cia-data/raw-export.json,
  data/view_election_cycle_{comparative_analysis,decision_intelligence,predictive_intelligence,temporal_trends}_sample.csv,
  data/view_riksdagen_seasonal_activity_patterns_sample.csv,
  js/article-charts.mjs, js/article-forward-indicators.mjs, js/article-risk-heatmap.mjs, js/D3.js,
  js/election-cycle-dashboard.js, js/reading-progress.mjs, js/risk-dashboard.js,
  scripts/analysis-framework/cross-reference.ts, scripts/analysis-framework/significance-scorer.ts,
  scripts/article-quality-enhancer.ts, scripts/data-transformers/policy-analysis.ts,
  scripts/load-cia-stats.js, scripts/render-lib/aggregator.ts, scripts/render-lib/markdown.ts,
  scripts/update-stats-from-cia.js, scripts/validate-news-translations.js,
  src/browser/cia/visualizations.js, tests/banned-patterns.test.ts,
  tests/economic-context-multi-provider.test.ts, tests/imf-client.test.ts,
  tests/imf-vintage-discipline.test.ts, tests/specific.test.js, tests/validate-economic-context.test.ts
  ```
- **Check 2:** failed. It printed 7 lines: `THREAT_MODEL.md:3298`, `3299`, `3300`, `3301`, `3302`, `3337` and `SECURITY_ARCHITECTURE.md:139`. Exit code 0.
- **Check 3:** failed.
  - The first command listed all 7 files, so all of them existed.
  - The second command printed 84 lines: `PROJECT_DELIVERY_SUMMARY.txt:346`, `cia-data/ANALYSIS_SUMMARY.md:213`, 79 same-directory `media-framing-analysis.md` links under `analysis/daily/**`, and 3 under `docs/api/media/README-8.md`.
- **Check 4:** failed.
  - The first command printed `README.md` lines 23, 133, 158, 246, 270, 288 and 511, plus `WORKFLOWS.md:718` and `ARCHITECTURE.md:1043`. The `AGENTS.md` and `SKILLS.md` counts are written "Skills-91", "91 total skills" and "91 Specialised Skills", so this grep does not match them.
  - The second command printed FR4.3, line 80.
- **Check 5:** passed. All 4 protected documents were listed, exit code 0.
- **Check 6:** passed. All three commands printed nothing.
- **Check 7:** failed. Both counts were `0`.

## Green: checks 1 to 7 after the edits (Step 12, re-run in Step 13)

- **Check 1:** passed (no output).
- **Check 2:** passed (no output, exit code 1).
- **Check 3:**
  - The first command passed: "No such file or directory" for all 7 paths.
  - The second command, as written, still prints 83 lines: 79 under `analysis/daily/**`, 3 under `docs/api/**`, and 1 in `ARCHITECTURE.md`. With the class G trees left out as well (`':!analysis/daily' ':!docs/api'`), it prints one line: `ARCHITECTURE.md:115`. That line is the summary report's plain-text record of the deleted files, not a link (deviation 3).
- **Check 4:** passed. Both commands print nothing. A reviewer read `RELEASE_PROCESS.md` for the manual part: it now says a release does not deploy to S3.
- **Check 5:** passed (exit code 0).
- **Check 6:** passed.
  - The first command shows only `M` and `D` lines, with 0 `??` lines.
  - The second command prints nothing.
  - The `Article-Generation.md` hunks are at lines 82, 612, 620, 759, 782, 991, 1049, 1416, 1462, 1468 and 1661 to 1662. None is inside lines 178 to 197.
- **Check 7:** passed. Both counts are `1`.

## Tests written but not executed

- **No new test files:** a test file is code, which C1 rules out. This step's tests are the 7 command-line checks above, and they were run.
- **Vitest and Cypress were not run:** `node_modules` is absent in this workspace, and no code, page or test changed. CI (`javascript-testing.yml` and the Cypress workflows) runs both suites on the pull request.
- **Footer links:** `tests/render-lib.test.ts:1323` expects footers to link `THREAT_MODEL.md`, `TRANSLATION_GUIDE.md` and `CONTRIBUTING.md`. All three are kept.
- **Coverage floor:** unchanged at 80/80/70/70 in `vitest.config.js`. No threshold was touched, and coverage cannot move because no code changed.

## Deviations

1. **Check 7 is a Red check, not a pre-passing one.** Step 3 of the plan says checks 5 to 7 must already pass on the unchanged tree. Check 7 printed `0` and `0` before the edits, as its own Red line expects, so it was treated as a Red check.
2. **Step number in the plan.** The plan's "Main overview" note says "Step 8 writes the report there". The report step is Step 10. The plan text was not changed.
3. **Check 3b cannot print nothing as written.**
   - **Generated trees.** Its pattern `](media-framing-analysis.md)` also matches 82 same-directory links under `analysis/daily/**` and `docs/api/**`. Those links point at daily artifacts of the same name, not at the archived root file, and both trees are generated (C3), so they were not edited.
   - **The summary report.** It names the 5 deleted files in plain text, so maintainers can see what was removed and restore it. That is not a link.
   - **Result.** With the generated trees left out, the only remaining match is that report line.
4. **Seven check 1 lines were false matches.** I fixed them by rewording, without changing any URL or import convention (see Key decisions).
5. **Small changes beyond the listed items:**
   - **`BCPPlan.md`.** The phase 4 commands `npm run fetch:cia-data` and `npm run validate:data` were replaced, because neither script exists in `package.json`. They sat in the same code block as the missing `export.json` path.
   - **`analysis/README.md`.** The `scripts/ai-analysis/` and `scripts/ai-analysis/swot/` rows were removed. They were deleted in the same commit as `analysis-framework/`.
   - **`README.md`.** It also stated "2,890 tests" and "dual deployment" on release. These are the same stale facts B7 targets, so they were corrected too.
   - **`SKILLS.md`.** The missing `agentic-workflows` entry was added as item 92, so the list matches the corrected total.
6. **Overdue review count.** 17 from the document headers, as planned. Two footer-only dates are reported as well.

## Gaps and follow-ups (not changed here)

- `ARCHITECTURE.md`'s portfolio matrix has its own "Next review" column, and it disagrees with several document headers. Only the owner may change review records.
- `TESTING.md` still mentions `npm test -- imf-client.live`, and `SKILLS.md` category subtotals were not reconciled. Neither is covered by a check.
- Coverage floor: unaffected. No gap introduced.
