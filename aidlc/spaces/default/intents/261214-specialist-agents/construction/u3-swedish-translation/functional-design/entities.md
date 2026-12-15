# Entities: U3 `u3-swedish-translation`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work, U3), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map), `inception/requirements-analysis/requirements.md` (requirements: FR6.1, FR6.3, FR6.4, FR6.5) and `inception/domain-design/components.md` (components: ArticleTranslator, ArticleTranslationValidator). Answers Q1 to Q6 are from `functional-design-questions.md`.

```yaml
entities:
  - name: EnglishArticle
    owner: U4 (input to U3)
    description: The assembled English article that passed the gate, exactly as it will be published.
    attributes:
      - { name: articleId, type: text, required: true, description: "labels the calls and the result" }
      - { name: folder, type: path, required: true, description: "the article's run folder; article.sv.md is written here" }
      - { name: title, type: text, required: true, description: "the page title; article.md does not hold it" }
      - { name: description, type: text, required: true, description: "the page description" }
      - { name: markdown, type: text, required: true, max: 36000, constraints: "not empty; may start with a front matter block, which does not count toward the length (BR1.9)" }

  - name: SwedishArticle
    owner: ArticleTranslator
    description: The whole article in Swedish, in article.sv.md. It exists only after it passed the check.
    attributes:
      - { name: articleId, type: text, required: true, unique: true }
      - { name: path, type: path, required: true, constraints: "always <folder>/article.sv.md" }
      - { name: attempt, type: integer, required: true, allowed: [1, 2] }
    constraints:
      - front matter equals the English one except language, which is sv, and the added Swedish title and description
    relationships:
      - { to: EnglishArticle, cardinality: one-to-one, direction: SwedishArticle translates EnglishArticle }

  - name: GlossaryEntry
    owner: ArticleTranslator
    description: One English term and its Swedish form, built from the existing translation dictionaries and the Swedish section titles in section-title-i18n (Q3).
    attributes:
      - { name: english, type: text, required: true, unique: true }
      - { name: swedish, type: list<text>, required: true, constraints: "one or more; all dictionary forms that share the English term" }

  - name: Figure
    owner: ArticleTranslationValidator
    description: One number in an article's prose or tables, in a form that does not depend on the language (value object, Q1).
    attributes:
      - { name: kind, type: enum, required: true, allowed: [number, time, date] }
      - { name: value, type: decimal, required: true, description: "signed and exact, scale word multiplied in; minutes after midnight for a time" }
      - { name: asWritten, type: text, required: true, description: "for the mismatch line" }

  - name: Mismatch
    owner: ArticleTranslationValidator
    description: One difference between the two versions.
    attributes:
      - { name: check, type: enum, required: true, allowed: [format, headings, blocks, links, document-references, figures, length, english-left] }
      - { name: kind, type: enum, required: true, allowed: [missing, extra, different] }
      - { name: detail, type: text, required: true, max: 200 }

  - name: TranslationCheckResult
    owner: ArticleTranslationValidator
    description: The outcome of checking one Swedish text against its English source.
    attributes:
      - { name: passed, type: boolean, required: true, constraints: "true exactly when mismatches is empty" }
      - { name: mismatches, type: list<Mismatch>, required: true }
    relationships:
      - { to: Mismatch, cardinality: one-to-many, direction: TranslationCheckResult lists Mismatches }

  - name: TranslationResult
    owner: ArticleTranslator
    description: What U4 gets back for one article.
    attributes:
      - { name: ok, type: boolean, required: true }
      - { name: article, type: SwedishArticle, required: "when ok" }
      - { name: attempts, type: integer, required: true, allowed: [0, 1, 2] }
      - { name: reason, type: enum, required: "when not ok", allowed: [too-long, call-failed, check-failed] }
      - { name: callOutcome, type: "Outcome (U1's enum)", required: "when reason is call-failed" }
      - { name: mismatches, type: list<Mismatch>, required: "when reason is check-failed", description: "from the last attempt" }
```

## Summary

U4 hands over an EnglishArticle. The translator builds the glossary, calls Claude through U1, and has the validator compare the two texts. The validator's output is a TranslationCheckResult with a list of Mismatches. Only a text that passes becomes a SwedishArticle on disk. U4 gets a TranslationResult either way and decides what happens to the article.

Cost is not part of the result: U1 logs every call with the article id and the agent label `translator`, so the run log already shows it per attempt.

The check result has no id of its own: it is never stored separately, and U4 records it inside the article's outcome in the run log.
