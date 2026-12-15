# Functional Specification: U4 `u4-article-analysis`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR2.1 to FR2.5, FR3.1 to FR3.3, FR4.3, FR4.6, FR5.1, FR5.2, FR6.5, FR9.1, FR9.3, FR9.4), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Entities are defined in `entities.md` and rules in `rules.md`; both are the source of truth for their content. This file is the source of truth for the workflows and the state machine. No `stories.md` exists, so the unit is traced by functional requirements.

## Workflows

### W1. Run the analyse job

Input: the run folder that collect left. Output: article folders and the outcomes in the run log.

1. Open the run log for the job `analyse` (U1). If it has a stop reason, plan nothing, close it and end normally (BR4.5).
2. Read the bundle with U2's readers. A bad bundle fails the job (BR4.8).
3. Make the run plan (BR4.1, BR4.2).
4. For each planned article, in order (BR4.4):
   1. If the run log has a stop reason, skip this and all later articles with that reason (BR4.5).
   2. If the article's worst case does not fit, skip this and all later ones for cost, and set `budget-too-small` when none has started (BR4.3).
   3. Run W2 and record its outcome (BR4.7).
5. Close the run log. A run where every article was skipped or dropped ends normally; U5 then opens no pull request.

### W2. Take one article end to end

1. Read the article's document set, the context digests and, in an election run, the election files.
2. Start all the article's specialists at once and wait for every one (W3, BR1.1).
3. If too few answered, drop the article (BR1.7).
4. Write the first attempt (W4) and check it (W5).
5. If the call or the check failed, make the one repair attempt and check it in full again (BR2.5). If that fails, drop the article.
6. Hand the assembled article to U3, with its folder, title and description (BR3.4).
7. Return ready when U3 wrote `article.sv.md`; otherwise drop the article with U3's reason (BR4.6).

### W3. Run one specialist

1. Build the request: fixed instructions and the handoff schema, the document set, the role's own context parts, and the role's guide (BR1.2, BR1.3). Nothing is marked for caching: the calls start at the same moment, so none could read what another wrote, and writing to the cache costs extra.
2. Call Claude through U1 with kind `specialist` and the role as agent label.
3. Read the JSON object from the reply and check it against the schema (BR1.4).
4. Drop evidence that points to nothing the role was given and fill in the links (BR1.6). Then cut what is too long, measured on the finished handoff (BR1.5).
5. Write the handoff file and return answered, or return failed with the reason.

### W4. Write or repair an article

1. Build the request: fixed instructions (the parts, the gate's demands, the banned phrases, the length), the document list and the answered handoffs (BR2.1, BR2.4). For a repair add the first attempt and its failures (BR2.5).
2. Call Claude through U1 with kind `writer` or `writer-repair` and agent label `writer`.
3. Read the files between their markers (BR2.2) and check the references and the form (BR2.3).
4. If every required file is there, empty the article folder and write them, even when a reference failed, so that the gate can report everything at once (BR3.2, BR3.6).

### W5. Assemble and check an attempt

1. Run the aggregator on the article folder with the date of the run and write `article.md` (BR3.1). From 2026-12-15 on it makes no coverage report (BR3.7).
2. Check the length (BR3.3) and read the title and description (BR3.4).
3. Run the four existing checks and add their failures to those of the reply (BR3.5, BR3.6).
4. Passed when there are none.

## State machine: one article

```mermaid
stateDiagram-v2
  [*] --> Planned
  Planned --> Skipped: stop reason, cost or nothing to read
  Planned --> Analysing: worst case fits
  Analysing --> Dropped: fewer, or a required one failed
  Analysing --> Writing: three answered with documents (and election)
  Writing --> Checking: files read
  Writing --> Repairing: call or reply failed
  Writing --> Dropped: refused by budget, limit or time
  Checking --> Translating: passed
  Checking --> Repairing: failed
  Repairing --> Rechecking: files read
  Repairing --> Dropped: call or reply failed
  Rechecking --> Translating: passed
  Rechecking --> Dropped: failed
  Translating --> Ready: Swedish text passed
  Translating --> Dropped: U3 gave up
  Skipped --> [*]
  Dropped --> [*]
  Ready --> [*]
```

<!-- Text fallback: an article starts Planned. It is Skipped for a stop reason, for cost or when there is nothing to read; otherwise it is Analysing. It moves to Writing when at least three specialists answered, the documents specialist among them and, in an election run, the election specialist too; otherwise it is Dropped with reason too-few-specialists. A written draft is Checked; a failed call, reply or check goes to Repairing once, except after a refusal by budget, limit or time, which drops it. The repaired draft is checked again, and a second failure drops the article. A passed draft is Translating, and ends Ready when the Swedish text passed, or Dropped when U3 gave up. -->

## The run folder after analyse

```text
bundle.json, context/, <type>/documents.json, election-cycle/   (U2, unchanged)
handoffs/<type>/<roleId>.json                                   (one per answered specialist)
articles/<type>/executive-brief.md ... documents/<dokId>-analysis.md
articles/<type>/article.md                                      (assembled)
articles/<type>/article.sv.md                                   (only when ready)
call-journal.jsonl, run-log.json                                (U1)
```

`articles/<type>/` is FR3.3's run folder of the type. It is kept apart from U2's `<type>/` because the aggregator links every JSON file beside an article as a source, and those files are not published (BR3.2).

## How it fits the input caps

Tokens, estimated as characters ÷ 3 like U2's budget; U1 counts with a 5 % margin.

| Call | Usable input | What it holds | Total |
|---|---|---|---|
| specialist | 30,000 ÷ 1.05 = 28,571 | guide 4,000, digests 5,000, documents 18,000, instructions 1,571 | 28,571 |
| writer | 40,000 ÷ 1.05 = 38,095 | six handoffs 24,000, document list 3,000, instructions 4,000 | 31,000 |
| writer-repair | 60,000 ÷ 1.05 = 57,142 | the same 31,000, first attempt 16,000, failures 3,000 | 50,000 |

The first attempt can be no longer than the writer's 16,000 output tokens. Six handoffs of 12,000 characters, links included, are the 24,000 tokens.

Length of an election article: the aggregator was run on a folder with all 15 files and one line in each. Without the coverage report the body was 7,229 characters, so it adds at most that much and leaves 28,771 for the writer. At 7.5 characters a word that is about 3,800 words, so 4,000 (Q6) would often be too long, and 3,600 leaves about 200 words to spare. A test repeats this measurement, so that a change in the aggregator shows. An ordinary article of 2,500 words comes to about 26,000 characters.

## Entity-relationship view (derived from entities.md)

```mermaid
erDiagram
  RunPlan ||--o{ PlannedArticle : "lists"
  PlannedArticle ||--|{ SpecialistOutcome : "is analysed with"
  RoleDefinition ||--o{ Handoff : "shapes"
  Handoff ||--|{ Finding : "holds"
  Finding ||--|{ Evidence : "rests on"
  Handoff }o--o{ ArticleDraft : "feeds"
  ArticleDraft ||--o| AssembledArticle : "is assembled to"
  ArticleDraft ||--|| GateResult : "is checked with"
  PlannedArticle ||--|| ArticleOutcome : "ends as"
  ArticleOutcome ||--o| TranslationSummary : "keeps"
```

<!-- Text fallback: a RunPlan lists PlannedArticles. Each is analysed with SpecialistOutcomes. RoleDefinitions shape Handoffs, which hold Findings that rest on Evidence. Handoffs feed ArticleDrafts; a draft is assembled to an AssembledArticle and checked with a GateResult. A PlannedArticle ends as one ArticleOutcome, which may keep a TranslationSummary. -->

## Rules summary (derived from rules.md)

- **Specialists (BR1.1 to BR1.7)**: five or six roles on their own parts, one checked schema, evidence only from the bundle, at least three answers.
- **Writing (BR2.1 to BR2.5)**: one Opus call with exactly the listed files, only given references, a set length, one repair.
- **Assembling and checking (BR3.1 to BR3.7)**: assembled before the check, short enough to translate, the four existing checks, no coverage report.
- **The run (BR4.1 to BR4.8)**: most documents first, one at a time within the budget, stops keep finished articles, one outcome each.

## The existing checks (Domain Design finding R-06)

Each is exported and takes a folder or a file, so the gate needs no change in them.

| Check | Function | What the gate adds |
|---|---|---|
| No stubs | `checkNoStubs(folder)` | Keep the failed results only |
| Executive brief | `checkExecutiveBrief(folder)` | The folder's last name must be the type, and is |
| Title not used in the last 7 days | `checkH1AcrossDaysUniqueness(h1, folder, type, results)` | Called with `analysis/daily/<run date>/<type>` of the checked-out repository; the folder itself need not exist |
| validate-article | `validateArticle(file)` | The article type comes from the folder's name; `election-cycle` also demands the five extra files |
| English only | `validateAnalysisLanguage(folder)` | One failure line per file |

These checks need the repository checked out with `analysis/daily/` and `analysis/methodologies/`.

## Interface for other units

- `runAnalyse(...)` is the job: it reads `NEWSROOM_RUN_DIR` and the run attempt, and `ANTHROPIC_API_KEY` only through U1.
- `articles` in `run-log.json` is the list of ArticleOutcomes. U4 exports its type and a guard, and U5 reads it through them.

### What U5 must do

- Publish, for each ready outcome, exactly its `files` to `analysis/daily/<run date>/<documentType>/`. Afterwards that folder holds those files and nothing else. The site build assembles every folder again from what is in it, and any other file there would change the English article after it was translated.
- When the folder already exists, either replace it whole or leave the article out and say why; never add to it. U5 chooses which.
- Assemble with the existing aggregator, as `unit-of-work.md` says, with the same folder address and date. The body must be the same as in U4's `article.md`; if it is not, the article is not published, because its Swedish text belongs to the other one. Only `generated_at` in the front matter may differ.
- Make the aggregator publish only files in its order list (FR5.3). U4 changes the aggregator only for the coverage report (BR3.7).
- Put each outcome's specialists, reason and detail in the pull request summary (FR7.2).

## Known limits

- An older newsroom workflow started by hand from 2026-12-15 on also gets no coverage report, since the rule goes by date (BR3.7).
- The gate checks form and references. Whether the analysis is right is for the maintainer to judge in the pull request (NFR6).
- The reference check proves that a document or address was given to the writer, not that it supports the sentence beside it.
- `committeeReports` has no entry of its own in the article-type list, where the name is `committee-reports`, so validate-article uses its default citation density for it. The folder name was settled in U2.

## Tests to write first (TDD)

Each rule gets a failing Vitest test before the code, with a fake gateway and temporary folders:

- **Roles (BR1.1, BR1.2)**: five in a normal run and six in an election run; each request holds its own digests and no other role's; a missing digest is named.
- **Handoffs (BR1.4 to BR1.6)**: a valid one; prose around no JSON; a missing field; nine findings cut to eight; an invented dokId dropped; a formation document accepted; an IMF finding kept without a link; six largest handoffs with links fit the writer's cap; a wrong articleId in the reply overwritten; a handoff with only invented evidence fails; a link in the reply ignored.
- **Hostile text (BR1.3)**: a document that holds a marker line or an instruction stays inside its block.
- **Minimum (BR1.7)**: two answers drop the article; three without documents drop it; three with documents write it and the request names no missing role; an election run without the election specialist drops it.
- **Reply (BR2.2, BR2.3)**: a missing, repeated and unlisted file; a file name with `..`; an unknown dok_id, parliamentary number and address; a number that stands only in a given title passes; a title of 71 characters; a code fence; two documents need two notes.
- **Repair (BR2.5)**: failures reach the second request; a truncated reply asks for a shorter one; a budget refusal makes no second call; a second failure drops the article.
- **Assembly (BR3.1 to BR3.4, BR3.7)**: the same folder assembled again with `article.sv.md` in it gives the same body; a folder from 2026-12-14 keeps the coverage report, also with `article.sv.md`, and one from 2026-12-15 has none; no JSON in the article folder; 36,001 characters fail and 36,000 pass; an aggregator that throws gives a failure of check assembly; the parts the aggregator adds to an election article stay under 7,500 characters.
- **Gate (BR3.5, BR3.6)**: a good article passes the real checks; each check's failure comes back in order; 31 failures give 30 and one left out; a title used yesterday fails.
- **Run (BR4.1 to BR4.8)**: order with a tie; election plans one article, and none without any document; the second article skipped for cost; the first one too, with `budget-too-small`; monthly limit in the second article keeps the first; a file error fails the job with the first outcome in the log.
