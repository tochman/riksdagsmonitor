## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-15T10:17:11Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-specialist-agents/construction/u4-article-analysis/nfr-design/security-design.md > §3 What an article may hold, §4 References | The link allow-list only checks the scheme and that the address "was given to the writer". The given set is built from the handoffs and document list. A document whose excerpt holds `https://evil.example/x` puts that address in the document list. A specialist that follows the injected text can copy it into its evidence, and evidence text is copied into the handoff. The writer may then cite it, and both the allow-list and the reference check pass. The injection defence is open for links at the one place it matters. | State where an allowed address may come from. For example, only hosts of the Riksdag data (`riksdagen.se`, `data.riksdagen.se`) or addresses in the raw bundle documents, never an address that first appears in a specialist's evidence. Add a test with a hostile excerpt and a hostile evidence string. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u4-article-analysis/nfr-design/observability-design.md > Outcomes | `recordArticles(outcomes)` in `run-log/run-log.ts` replaces the whole `articles` array (`this.data.articles = [...outcomes]`). "Handed to `recordArticles` after each article" does not say that the call must carry all outcomes so far. A call with only the new outcome would drop every earlier one, which breaks "finished articles stay". | Say that every call passes the full list so far, and add a test with three articles that checks the final `articles`. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u4-article-analysis/nfr-design/security-design.md > §3 and §4 | The patterns for "any HTML tag" and for the sets of addresses are not defined. A tag pattern that matches any `<` would refuse a good sentence such as "turnout fell to <50 %". A set of addresses that keeps trailing punctuation would refuse `(https://riksdagen.se/a).` when the data holds `https://riksdagen.se/a`. A markdown autolink `<https://…>` is also a tag by this rule. | Fix the tag pattern (for example `<` followed by a letter, `/`, `!` or `?`). Say that trailing `.,;:)` is trimmed before comparing addresses, and whether autolinks are allowed. Add good-article tests for both. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-specialist-agents/construction/u4-article-analysis/nfr-design/security-design.md > §1 | The escape is stronger than U3's `MARKER_LINE` in `scripts/newsroom/translate/prompt.ts`. U3 escapes only exact upper-case marker lines. U4 escapes any line that starts with `<<<` after invisible characters. The text does not say where the backslash goes when a line starts with invisible characters (before them or after). If it goes after, the model may still see a marker. | State that the backslash goes at the start of the line, before the invisible characters. Add a case with U+200B and U+FEFF before `<<<`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Read-only checks of `scripts/newsroom/claude/limits.ts` against the size table | Writer: 12,000 + 6 x 12,000 + 9,000 = 93,000 characters, about 32,600 tokens against 40,000. Repair: about +57,000 characters, about 52,500 tokens against 60,000. Specialist: 16,700 characters of instructions plus documents, under 30,000 tokens. Reply caps (60,000 and 120,000 characters) sit above 6,000 and 16,000 output tokens. | The sizes add up. The token margin rests on the 3 characters a token estimate, and U1's own count refuses anything over. |
| Imports of `aggregate.ts`, `article.ts`, `gate-checks/`, `validators/article/`, `check-analysis-language.ts` | No `child_process`, no `fetch`, and no top-level run. The CLI in `check-analysis-language.ts` is behind an `import.meta.url` guard. | Importing the named functions has no side effects. |

### Summary

The design is sound and can be built from. The one real gap is that the link allow-list trusts addresses that may come from hostile document text through the specialists' evidence. The three minor points are for the code plan.
