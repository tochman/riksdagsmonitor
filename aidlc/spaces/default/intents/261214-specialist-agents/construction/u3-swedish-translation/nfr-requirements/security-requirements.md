# Security Requirements: U3 `u3-swedish-translation`

Upstream: `inception/requirements-analysis/requirements.md` (NFR1 to NFR9, FR6), `construction/u3-swedish-translation/functional-design/functional-spec.md` and `rules.md` (BR1.1 to BR3.2). The limits and the call behaviour come from U1 (`construction/u1-claude-budget/nfr-requirements/`).

U3 is a library (`kind: library`), so this stage produces only the security requirements and the tech-stack decisions. Its cost, duration and observability targets are written below as requirements on the library. No questions were asked: the maintainer's answers Q1 to Q6 in Functional Design and U1's limits settle every target.

## Requirements

| ID | Requirement | Verified by | Source |
|---|---|---|---|
| NFR1.1 | Every Claude call of U3 goes through U1's `callClaude`, with kind `translation` or `translation-repair`. U3 does not import `@anthropic-ai/sdk`. | The existing lint rule on the SDK import; a test on the kinds used. | NFR1, BR1.1 |
| NFR1.2 | One article causes at most two `callClaude` requests, and none when its English body is over 36,000 characters. | Tests counting calls on a fake gateway, for every outcome. | NFR1, BR1.6, BR1.9 |
| NFR1.3 | Instructions and glossary together stay under 10,500 characters (3,500 tokens at 3 characters per token), the size the token arithmetic assumes. | A test on the real instructions and the real glossary. | NFR1, BR1.2 |
| NFR2.1 | Checking one article at the 36,000-character limit takes under 1 second, and the time does not explode on hostile input: no regular expression with nested unbounded repeats, and a bounded search when figures are matched. | A test with a full-length article, and one with a long run of ambiguous figures. | NFR2, BR2.4 |
| NFR4.1 | U3 writes only `article.sv.md` (and its temporary file) inside the run folder it is given, and only after the check passed. | Tests that list the folder after a pass and after each kind of failure. | NFR4, BR1.5 |
| NFR4.2 | The ownership rule allows `article.sv.md` for the content category only. Every other `article.<lang>.md` stays forbidden. | The existing file-ownership tests, extended. | NFR4, BR3.2 |
| NFR4.3 | The article is data: it is sent in marked blocks in the user message, never in the system prompt, and a reply is only ever handled as text. | A test that the system part is the same for two different articles; a test with an article that contains instructions and marker text. | NFR4, BR1.2, BR1.4 |
| NFR4.4 | U3 adds no link, image address or raw HTML tag that the English article does not have. Links are covered by BR2.2; a raw HTML tag counts as a mismatch when its number differs. | Tests with an added link, an added image and an added `<script>` tag. | NFR4, BR2.2, BR2.5 |
| NFR5.1 | A request holds only the instructions, the glossary and the article's title, description and body. Front matter, file paths and run data are not sent. | A test on the request body. | NFR5, BR1.3 |
| NFR7.1 | Every rule BR1.1 to BR3.2 and every requirement in this file has at least one Vitest test written first, with a fake gateway and no network. Coverage stays at or above the floor (lines 80, statements 80, functions 70, branches 70). | The code plan's rule-to-test table; coverage in CI. | NFR7 |
| NFR7.2 | The result of matching ambiguous figures does not depend on their order: if any assignment of readings makes the two sides equal, the check passes. | A test with two ambiguous Swedish figures that compete for the same English figure, in both orders. | NFR7, BR2.4, review finding R-09 |
| NFR7.3 | The check on its own (`validate-article-translations.ts`) compares the same texts as the translator: the Swedish title and description are read from the front matter. When U4 has left no English title and description to compare with, the command says that only the bodies were checked. | Tests for both cases. | NFR7, BR3.1, review finding R-11 |
| NFR8.1 | Every failure is returned with one reason (`too-long`, `call-failed` or `check-failed`). The result holds at most 50 mismatches of at most 200 characters each, and no reply text beyond those excerpts. | Tests for each reason and for the bounds. | NFR8, BR1.7, BR1.8 |
| NFR9.1 | U3 writes Swedish and no other language, and a text with leftover English does not pass. | Tests for BR2.7 and BR2.8. | NFR9, BR1.5 |

## Threats considered

| Threat | Control |
|---|---|
| Text in a Riksdag document, carried into the article, tells the model to change or leave out something. | NFR4.3 keeps the article apart from the instructions. The check catches changed figures, links, references, headings and length. A change of meaning that keeps all of those is not caught; the maintainer's review of the pull request is the control (NFR6, owned by U5). |
| The model adds a link or a script to the Swedish page. | NFR4.4, and the renderer's existing HTML sanitising. |
| A wrong figure reaches Swedish readers. | BR2.4 compares every figure written with digits, scale words included. Numbers written as words are not compared. |
| A failed translation is published anyway, or an old one is taken for the new one. | NFR4.1 and BR1.5: the old file is removed at the start, and a file exists only after a pass. |
| A translation loop uses up the run's budget. | NFR1.2, on top of U1's $4.00 guard. |

## Not applicable to U3

- **NFR3 Reliability of calls**: timeouts and retries are inside U1's `callClaude`. The second attempt in U3 is a repair (BR1.6), not a network retry.
- **NFR6 Human oversight**: the pull request and its review are owned by U5.
