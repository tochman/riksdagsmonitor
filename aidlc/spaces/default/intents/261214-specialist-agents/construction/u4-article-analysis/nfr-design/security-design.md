# Security Design: U4 `u4-article-analysis`

Upstream: `nfr-requirements/security-requirements.md` (security-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec). R-01 to R-05 are the findings of `nfr-requirements/reviews/review-01.md`.

Where this file is more exact than `rules.md`, the code plan follows this file. That is in §1 (the marker escape of BR1.3) and §3 (links in BR2.3).

## 1. Requests (NFR4.1, NFR5.1; R-02)

- One module builds every data block: `dataBlock(name, text)`. No other code writes a marker line.
- It first makes every line break one form: CRLF, CR, vertical tab, form feed, U+0085, U+2028 and U+2029 all become a newline.
- It then puts a backslash in front of every line whose first characters, after any spaces, control characters and invisible format characters, are `<<<`. This covers near-forms such as trailing spaces, lower case or an unknown marker name, not only exact markers.
- The system part of each kind is constant: the fixed instructions. The role guide is also repository text and stands at the end of the specialist's system part. A test builds each kind for two articles and compares the system parts.
- The builders take typed values only (documents, digests, handoffs, document list, draft, failure lines), never the bundle, the environment or a path.

## 2. Replies (NFR4.2)

- A specialist's reply is read from the first `{` to the last `}` with `JSON.parse`, and the guard copies the known fields into a new object. Unknown fields are never copied, so `__proto__` or a link in the reply has no effect.
- A writer's reply is cut into files by whole marker lines. A name is looked up in the list of allowed names for this article; the path is built from the list's own entry. `..`, `/`, a backslash, another case or an absolute path is an unlisted file, which is a gate failure.
- A reply is only ever a string that is checked and written. It is never evaluated or passed to a shell.

## 3. What an article may hold (NFR4.4; R-03)

- Links and tags are read with U3's `readMarkdown`, which also sees reference links, images, bare addresses and `href` values.
- A link target passes only when it starts with exactly `http://` or `https://`, holds no space, control character or `&#`, and was given to the writer. Everything else fails: `//evil.example/x`, `javascript:`, `java&#115;cript:`, `data:`, relative paths and anchors. The rule names what is allowed, so a new trick needs no new rule.
- Any HTML tag, `<!--`, or a line starting with three backticks or tildes fails.
- The aggregator's own source comments and links are added after this check and are not touched by it.
- The renderer's sanitising stays as the second line of defence.

## 4. References (BR2.3)

`referencesIn(text)` returns the dok_ids, parliamentary numbers and addresses of a text. It is run once on the data the writer was sent (handoffs and document list, not the failed draft) and once on the reply; every reference in the reply must be in the first set. In a repair the set is the same, so a wrong reference in the first attempt does not become a given one.

## 5. Files (NFR4.2, NFR4.3)

- Two path functions build every path: `articleFolder(runDir, type)` and `handoffFile(runDir, type, role)`, from the fixed lists. Note files use a dokId that U2's guard has checked (`DOK_ID_PATTERN`).
- The job refuses to start when `NEWSROOM_RUN_DIR` is not set. Unlike collect it has no default under `analysis/daily/`, so a run by hand cannot write into the checkout by accident.
- Only `articles/<type>/` is emptied before an attempt, and only after its resolved path is found to be inside the run folder.

## 6. Secrets and logs (NFR4.5; R-04)

- The API key is read by U1's client. U4 passes no environment to any module except the entry point.
- Every line logged goes through U1's `safeConsole`. Every text in an outcome that comes from a reply or an error is one line, redacted and cut to its maximum.
- Outcomes hold plain text, not Markdown. `markdownCell(text)` makes such a text safe to show: it stands in a code span, with backticks replaced and pipes escaped, so an `@name` notifies nobody and a link is not a link. U4's job summary uses it, and U5 must use it for the pull request.

## 7. Human oversight and testing (NFR6.1, NFR7.1, NFR7.2, NFR9.1)

- A test on the imports of `scripts/newsroom/analyse/` finds no `child_process`, no GitHub client and no Claude client.
- The two end-to-end tests run the job with the real aggregator, checks and translation check. The replies are built from the request, so that they refer to the sample documents.
- The English-only check is part of the gate and runs before the Swedish file exists.

## What this design does not cover

Whether the analysis is fair and right, and whether a given reference supports the sentence beside it. The maintainer's review of the pull request is the control for that.
