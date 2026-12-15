## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | scripts/newsroom/translate/check.ts > checkTranslation, checkReferences, checkFigures, checkEnglishLeft (title and description handling) | The Swedish title and description are checked only for document references, figures and leftover English. Added links, raw HTML and length are not checked, so NFR4.4 ("adds no link, image address or raw HTML tag") is not met for them. Input: English title "Budget" and description "About budget"; Swedish title `<img src=x onerror=alert(document.cookie)> [x](https://evil.se)` and a 10,000-character description of "x x x ...". Result: `passed: true`, no mismatches. `swedishDocument` then writes both into `article.sv.md` front matter. The only protection is U5 escaping them, and U5 is not part of this unit. | Run the link-target and HTML-tag counts, and a length limit (for example the 25 % word rule and an absolute cap of a few hundred characters), on the title and description. Add tests with an added link and an added tag in each field. Or record in the design that U5 must escape these fields and put it on the U5 hand-over list. | New |
| R-02 | Major | scripts/newsroom/translate/glossary.ts > buildGlossary (dictionary terms passed on as they are); code-summary.md > Open issues | The instructions tell the model to "use the Swedish names in the glossary", and the glossary contains the wrong names "Ministry of Climate and Enterprise = miljödepartementet" and "county council = landsting" (output of `glossaryText()`). The model is told to publish a wrong ministry name. The check cannot catch it, because the glossary is not compared with the output. This was left for the maintainer, with no owner or date. | Correct the two dictionary entries (Klimat- och näringslivsdepartementet, region) with tests, or filter these two terms out of the glossary until the maintainer decides. Give the open issue an owner. | New |
| R-03 | Minor | scripts/newsroom/translate/translator.ts > repairRequest | When the first reply cannot be read (a marker is missing or repeated), the second request is the same as the first, with no mention of the format problem. The model gets no hint and is likely to repeat the error. | Pass the `format` mismatch as DIFFERENCES in the second request, or document the choice. | New |
| R-04 | Minor | scripts/newsroom/translate/figures.ts > scale table (open issue "MSEK") | `SEK 5 million` against `5 MSEK` gives figures mismatches "5 million" and "5". "MSEK" is common Swedish finance usage, and "mdkr" already passes, so the table is inconsistent. A good translation costs the second attempt, or the article. | Add MSEK and the like to the scale table, with a test, as the summary suggests. | New |
| R-05 | Minor | scripts/newsroom/translate/figures.ts > figure rules (BR2.4) | Only numbers are compared, not their unit. Input: English "Cost SEK 500." and Swedish "Kostnad 500 euro." Result: PASS. The model can change a currency without detection. This is accepted by design, but the summary does not list it. | Add the unit swap to the known limits in the summary, or compare the currency code or sign next to a figure. | New |
| R-06 | Minor | scripts/validate-article-translations.ts > checkFolder, readArticle | The command reads each file whole with no size limit and has no error handling around reads. If `article.sv.md` is a directory (it passes `existsSync`), `readFileSync` throws EISDIR, the command exits with a stack trace and the remaining folders are not checked. The 80,000-character limit applies only after the file is in memory. | Catch read errors per folder and report them as a `FAIL` line with a fixed start word. Check the file size before reading. | New |
| R-07 | Minor | tests/newsroom/translate/check.test.ts and the integration test | No test covers the title and description with hostile content (see the first finding), and no test covers a real reply that keeps the escaped marker backslash (`<<<TITLE>>>`) in the body. | Add both tests once the first finding is fixed. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run tests/newsroom/translate/ tests/newsroom/integration/u3-translate.test.ts tests/validate-file-ownership-exec-brief.test.ts` | PASS: 12 files, 187 tests | Matches the code summary. |
| Probes with `tsx -e` on `checkTranslation` and `parseReply` (about 70 English and Swedish pairs) | Figures, dates, currency scales, percent, ordinals, ISO dates, link forms (inline, reference, autolink, bare, angle-bracket), HTML tags, unclosed comments and fences, nested fences, and code-fence numbers behaved as designed. The title and currency findings above are the exceptions. | The readers are strict, and ambiguity gives a mismatch. Hiding a link in an unclosed comment or fence is caught. |
| Hostile-input timing, 22 kinds of 36,000-character text | 1 to 166 ms each | The work is bounded; there is no sign of runaway backtracking. |
| Ownership change (`validate-file-ownership.ts`) | `article.sv.md` allowed for content only; other `article.<lang>.md` still refused; the tests pass | Correct and narrow. A leftover `article.sv.md.tmp` is not seen by the rule; this is already on the U5 hand-over list. |
| Deviation "Cycle Trajectory" | `glossaryText()` contains "Cycle Trajectory = Valcykelns utveckling" | Agreed deviation, confirmed in the code. |

### Summary

The check is strict and bounded, the file handling is safe (the old file and the temporary file are removed first, the new file appears only after a pass), and the tests prove what they claim. Two Major gaps remain. The title and description are not covered by the link and HTML checks, and the glossary tells the model to write wrong ministry and county names. Neither blocks the unit, but both should be fixed or explicitly handed over before U4 and U5 rely on this.
