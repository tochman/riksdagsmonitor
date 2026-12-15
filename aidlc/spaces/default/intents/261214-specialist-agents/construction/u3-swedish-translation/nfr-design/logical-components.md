# Logical Components: U3 `u3-swedish-translation`

Upstream: `nfr-requirements/security-requirements.md` (security-requirements), `nfr-requirements/tech-stack-decisions.md` (tech-stack-decisions) and `functional-design/functional-spec.md` (functional-spec). The design behind each part is in `security-design.md`.

U3 runs inside the analyse job as a library, and as a command on its own. It has no infrastructure.

## Modules

| Module | Holds | NFRs | Depends on |
|---|---|---|---|
| `scripts/newsroom/translate/types.ts` | `EnglishArticle`, `Mismatch`, `TranslationCheckResult`, `TranslationResult`, and the limits (`MAX_ENGLISH_CHARS`, `MAX_CHECK_CHARS`, the mismatch bounds) | NFR1.2, NFR8.1 | U1 types |
| `scripts/newsroom/translate/glossary.ts` | the glossary from the three dictionaries and the Swedish section titles | NFR1.3 | `translation-dictionary*`, `render-lib/aggregator/order.ts`, `render-lib/section-title-i18n.ts`, `github-slugger` (already a dependency) |
| `scripts/newsroom/translate/prompt.ts` | instructions, markers, `buildRequest`, `buildRepairRequest`, `parseReply` (pure) | NFR1.3, NFR4.3, NFR5.1 | `glossary.ts`, `types.ts` |
| `scripts/newsroom/translate/markdown-readers.ts` | headings, link targets, HTML tags, table rows, fences, plain text (pure) | NFR2.1, NFR4.4 | none |
| `scripts/newsroom/translate/figures.ts` | the tokenizer and the comparison (pure) | NFR2.1, NFR7.2 | none |
| `scripts/newsroom/translate/check.ts` | `checkTranslation`: all checks in a fixed order, bounded result (pure) | NFR2.1, NFR4.4, NFR8.1, NFR9.1 | the readers, `figures.ts`, `extractDokIds`, `findBannedEnglishPhrases`, and `countWords` from `scripts/validators/executive-brief-translations/counters/words.ts` |
| `scripts/newsroom/translate/front-matter.ts` | split off, change and write back the front matter (pure) | NFR5.1, NFR7.3 | none |
| `scripts/newsroom/translate/translator.ts` | `translateArticle`: the two attempts and the file | NFR1.1, NFR1.2, NFR4.1 | U1 gateway (injected), all of the above |
| `scripts/validate-article-translations.ts` | the command | NFR7.3 | `check.ts`, `front-matter.ts` |
| `scripts/validate-file-ownership.ts` (existing) | one exception for `article.sv.md` | NFR4.2 | unchanged |

Everything but `translator.ts` and the command is pure, so most tests need no fake at all (NFR7.1). The command does not import `translator.ts`, so it never loads the Claude client.

```mermaid
flowchart LR
  u4["U4 coordinator"] --> translator["translator.ts"]
  translator --> gateway["U1 gateway"]
  translator --> prompt["prompt.ts"]
  prompt --> glossary["glossary.ts"]
  translator --> check["check.ts"]
  command["validate-article-translations.ts"] --> check
  check --> readers["markdown-readers.ts"]
  check --> figures["figures.ts"]
  translator --> fm["front-matter.ts"]
  command --> fm
```

<!-- Text fallback: U4 calls translator.ts, which uses prompt.ts (with glossary.ts), U1's gateway, check.ts and front-matter.ts. The command uses check.ts and front-matter.ts only. check.ts uses markdown-readers.ts and figures.ts. -->

## Failure domains and blast radius

| Failure | Blast radius |
|---|---|
| A call fails or a check fails twice | That article only: U4 drops it and records why |
| The article is too long | That article only, with no call made |
| Budget, time or monthly limit reached | That article, and U1 refuses the rest of the run's calls; finished articles stay |
| The file cannot be written | The error is thrown to U4; no partial `article.sv.md` exists |
| The check is wrong about a form of figure | A good article may be dropped; the run log shows the mismatch, and the form is added to the table with a test |

## Handed to U4 and U5

The Functional Design of U4 and of U5 must take these up. This list and the sections "What U4 must do" and "What U5 must do" in `functional-spec.md` are the full hand-off, and U3's code summary repeats it.

| Unit | What |
|---|---|
| U4 | Decide which parts of the assembled article count toward the 36,000 characters, and assemble it before translation (functional design review, R-10). |
| U4 | Decide whether `article.md` gets `title` and `description` in its front matter, so that the command can compare them (security-design §7). |
| U5 | Publish named files only, never the whole run folder, so that a left-over `article.sv.md.tmp` cannot reach the pull request (security-design §6). |

## Shared resources

- **The run folder**: U3 writes `article.sv.md` and its temporary file in one article's folder, and nothing else.
- **The run's $4.00**: spent through U1 only.
- **The dictionaries and section titles**: read only, shared with the site. A change there changes the cached part of the request, which costs one new cache write.
