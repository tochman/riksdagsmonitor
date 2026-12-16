## Developer Code Scan Results

Focused scan for intent `article-review` (US-0209) at commit `bf9cce72db8f0cc08193a2b224e9bc07ea784c34`, 2026-12-16, depth Minimal. No tests, builds or project programs were run. Token and cost figures marked *(calculated)* are worked out from the limits and prices in the code.

### Scan Coverage

**Analyzed deeply** (read in full):

- `scripts/newsroom/analyse.ts`, `scripts/newsroom/analyse/` (with the six role guides), `scripts/newsroom/claude/`, `scripts/newsroom/budget/`, `scripts/newsroom/bundle/`, `scripts/newsroom/shared/`, `scripts/newsroom/run-log/`, `scripts/newsroom/publish/`
- `scripts/newsroom/translate/`: `types.ts`, `translator.ts`, `quotations.ts`, `glossary.ts`, `front-matter.ts`, `prompt.ts`
- `scripts/render-lib/article-pages.ts`, `article-translation.ts`, `newsroom-dates.ts`; `scripts/render-lib/aggregator/`: `index.ts`, `pipeline.ts`, `frontmatter.ts`, `aggregate.ts`, `order.ts`, `sources-appendix.ts`
- `scripts/render-articles.ts`, `scripts/aggregate-analysis.ts`
- `.github/workflows/newsroom.yml`, `.github/workflows/deploy-netlify.yml`, `vitest.config.js`
- `tests/newsroom/helpers.ts`; `analyse/`: `fake-claude.ts`, `articles.ts`, `imports.test.ts`, `limits.contract.test.ts`; `claude/`: `limits.test.ts`, `prices.contract.test.ts`, `single-door.test.ts`; `integration/`: `u4-analyse.test.ts`, `u5-publish.test.ts`; `publish/`: `fake-github.ts`, `finished-run.ts`, `imports.test.ts`, `outcomes.ts`, `pull-request-text.test.ts`, `push.test.ts`
- `tests/workflows/newsroom.test.ts`, `newsroom-ci.test.ts`, `deploy-netlify.test.ts`

**Skimmed only:** `scripts/newsroom/translate/check.ts` and `figures.ts`, `scripts/newsroom/collect.ts`, `scripts/newsroom/collect/`, `scripts/newsroom/tools/`, the rest of `scripts/render-lib/`, `tests/newsroom/` and `tests/workflows/`, `package.json` (script and dependency lines), `scripts/article-feed/`, `scripts/build-article-feed.ts`, `data/article-changes.json`, `analysis/daily/` (folder names), `docs/features/epic-02-newsroom.md`, `docs/features/epic-05-sweden-and-the-world.md`, `docs/NEWSROOM_COST.md`.

**Left out:** AI-DLC's own files, `.thadeus/`, `node_modules/`, `dist/`, `builds/` and everything that has nothing to do with the newsroom.

### Packages Found

| Part | Where | Role for this work |
|---|---|---|
| Analyse job | `scripts/newsroom/analyse/` | Makes one article at a time, in order; where a review of an article fits |
| Claude door | `scripts/newsroom/claude/` | The only way to the API: limits, prices, retries |
| Budget | `scripts/newsroom/budget/` | Reserves the worst case before each call |
| Run log | `scripts/newsroom/run-log/` | Cost per call, kept per agent |
| Bundle | `scripts/newsroom/bundle/` | What the specialists were given |
| Publish | `scripts/newsroom/publish/` | Rebuilds the article, pushes the branch, writes the pull request |
| Article feed | `scripts/article-feed/` (skimmed) | Published articles as JSON, with evidence |

#### The analyse step, in order

`runAnalyseJob` (`analyse/job.ts`) takes the articles one after another (`:73-105`). An article is skipped when the run has been stopped or when its worst case does not fit what is left (`:80-87`). For each one, `produceArticle` (`analyse/article.ts:90-137`) does this:

1. Asks all specialists at once (`:57-63`) and writes their handoffs (`:99`). At least three must answer, and the documents specialist must be one of them (`:66-76`).
2. Has the writer make the English article from the handoffs and a list of the documents. The writer never sees the documents' text (`writer.ts:45`).
3. Runs the gate (`:123`). If it fails, one repair and the gate again (`:131-133`).
4. Translates and checks the translation, with one repair (`:149-156`), writes `evidence.json` (`:158`), and marks the article `ready`.

**Where a review fits.** `translate()` (`article.ts:149-164`) is the one place every accepted article passes. The English markdown, the documents, the digests, the election data and the handoffs are all in memory there.

- *Before the translation:* the story says an A finding does not stop the article, so nothing is saved, and money is spent on reviewing articles that are then dropped because the translation failed.
- *After the translation succeeded (`:157-158`), or at the same time:* only finished articles are reviewed, and the text is the same.

**What exists to copy.** The specialist registry (`roles.ts:29-36`) holds a role, a guide file and its inputs. `specialist.ts:88-129` builds the request and runs it; `handoff.ts:189` reads a JSON reply, drops what does not fit and caps the rest; `data-block.ts:16` wraps outside text so that it cannot pass for instructions.

#### Claude client, limits and cost

- `ClaudeClient` (`claude/gateway.ts:78-81`) counts tokens and sends. A `ClaudeRequest` (`:35`) is system text and a prompt. **There are no tools**, so a model cannot open a file itself.
- `callClaude(kind, agent, articleId, request)` (`:207-230`) never throws. It checks stop and budget, counts input, reserves, sends, retries and settles.
- Call kinds are a closed list (`shared/types.ts:10`) with a model and caps each (`claude/limits.ts:17-23`). Two models are priced: Sonnet 5.5 and Opus 5.5 (`types.ts:14`, `prices.json`). The writer uses Opus, the specialists and the translator Sonnet.
- The run's ceiling is $4.00 (`limits.ts:26`), and the job's deadline 55 minutes (`:35`). `articleWorstCaseMicros` (`prices.ts:95-99`) has a fixed list of kinds; a kind left out of it makes the check before each article too low.
- **Cost per reviewer comes without new code in the run log:** each call is recorded with kind, agent, article, tokens and cost, and totals are kept by agent (`run-log.ts:95-103`). The reviewers need their own agent names. The pull request's cost table is made from the same totals (`pull-request-text.ts:100-111`).

Size of the reviewers' calls *(calculated)*:

| Reviewer | Largest input | Fits a present cap? | Worst case on Sonnet |
|---|---|---|---|
| Cold reader (article only) | about 13,000 to 16,000 tokens | yes | about $0.10 |
| Source reviewer (article, documents, digests, all handoffs) | about 58,000 to 65,000 tokens | **no**, the largest is 60,000 (`limits.ts`) | about $0.24 |

The worst case of an ordinary article is $2.36 today, $2.495 with the election specialist (`prices.contract.test.ts:46-54`). With both reviewers it becomes about $2.7 and $2.8. One article still fits $4.00, but a second one then starts only if the first used about $1.30 or less, instead of $1.64. Measured cost is far lower: $0.40 for one article (`docs/NEWSROOM_COST.md`).

#### What each job hands over

Each job uploads its whole run folder, kept 90 days, and the next downloads it. The publish job therefore already has the bundle, every handoff, the run log and the journal. It reads only the run date from the bundle (`publish/prepare.ts:44-52`).

| What the source reviewer needs | Where | Limit |
|---|---|---|
| Documents | `<type>/documents.json` | A summary and an optional excerpt, at most about 54,000 characters per article; no full texts (`bundle/types.ts:94-109`) |
| Votes, calendar, economy | `context/<name>.json` | A digest of at most 3,000 characters each (`types.ts:60`, `readers.ts:93-101`) |
| Election result | the bundle's election part | only in the election run |
| Specialists' findings | `handoffs/<type>/<role>.json` (`analyse/files.ts:41-44`) | 12,000 characters each (`handoff.ts:17`) |

Review reports must not be written into `articles/<type>/`: `listPublished` (`files.ts:67-79`) throws on any file it does not know. A folder of its own in the run folder, such as `reviews/<type>/`, is uploaded with the rest.

#### The publish step

- **One pull request per date**, on the branch `newsroom/<date>`. It holds every article of the run and keeps articles from earlier runs of the same date (`push.ts:56-73`, `git.ts:196-210`).
- **No draft support.** `OpenPullRequest` holds only number and body (`github.ts:21-24`), opening sends title, body, head and base (`:112-121`), and changing sends title and body (`:123-129`). `change` accepts text values only (`:87`). GitHub's REST call can open a draft, but cannot turn an open pull request into one; that takes GraphQL. *(From general knowledge of GitHub, not from this repository. Whether the workflow's token may do it is to be checked.)*
- **The description** (`pull-request-text.ts`) has one section per run, found by hidden marks, so a repeated job changes nothing twice. `renderRunSection` (`:145-160`) is where findings would go. The whole text is capped at 60,000 characters (`:22`) and the oldest sections go first (`:210-230`), so an older A finding could disappear. Text from a model must go through `markdownCell` (`analyse/summary.ts:18-23`).
- **Test output is refused:** `checkOrigin` (`prepare.ts:39-41`) publishes only when both the sources and Claude were live. Reviews made through the same door are covered.

#### The workflow

`newsroom.yml` is started by hand with a date, a number of days and the election option (`:29-46`). It has three jobs of at most 60 minutes: collect (`:133`), analyse (`:200`, the only one with the Claude key, from the environment `newsroom`) and publish (`:265`, the only one that may write). Reviewing inside the analyse job needs no workflow change.

#### What "published" means now

1. The publish job opens a pull request. Nothing is public.
2. The maintainer merges it. "Quality Checks" runs on `main`.
3. `deploy-netlify.yml` starts by itself after that (`:41-44`), builds the site, probes a draft and publishes it. There is no approval step: merging is the decision to publish (`:13-14`).
4. The build lists the article in the feed, `feed/v1/index.json` and `feed/v1/articles/<id>.json`, with its evidence (`scripts/build-article-feed.ts`).

So an unmerged article is never published. A draft only adds that GitHub will not let it be merged by mistake.

**A past week's articles** are on `main`: `analysis/daily/<date>/<type>/article.md` with `evidence.json` beside it, and corrections and withdrawals in `data/article-changes.json` (empty today). The public feed has the same text without the reading guide and the list of sources. Two articles from the new newsroom exist, both of 2026-12-15.

### Build System

- npm with a lockfile; Node 26; `tsx` runs the scripts. `prebuild` assembles every `article.md` again and renders all pages; `postbuild` ends with the article feed (`package.json:57,60`).
- The newsroom jobs run `npx tsx scripts/newsroom/...`; `newsroom.test.ts:115-124` pins the four commands.

### APIs Discovered

| API | Use | Where |
|---|---|---|
| Claude Messages API | count tokens, stream a message | `claude/client.ts` (the only file that may import the SDK, `single-door.test.ts`) |
| GitHub REST, through `gh api` | list, open and change pull requests, compare commits | `publish/github.ts` |
| GitHub GraphQL | not used | none |

### Frameworks & Libraries

`@anthropic-ai/sdk` 1.20.0, Vitest 5.1.0, `js-yaml` 5.5.0 for the workflow tests. No new library is needed for what the story describes.

### Test Coverage

Coverage counts `scripts/newsroom/` (it is not in the exclusions of `vitest.config.js`); `scripts/render-lib/**` is excluded.

**To copy:** `FakeGateway` and `FakeClient` (`tests/newsroom/analyse/fake-claude.ts:104,150`), `makeRunDir`, `makeCallRecord` and `makeRunLog` (`helpers.ts`), `FakeGitHub` (`publish/fake-github.ts`), a real git repository in a temporary folder (`push.test.ts`), hostile text in the pull request (`pull-request-text.test.ts:119-130`), and the check that the largest input fits its cap (`analyse/limits.contract.test.ts`).

**Tests that will change:**

| Test | Why |
|---|---|
| `claude/limits.test.ts:19-27` | lists every kind exactly |
| `claude/prices.contract.test.ts:46-54` | exact worst case per article |
| `analyse/imports.test.ts:33` | expects exactly 15 modules in `analyse/` |
| `integration/u4-analyse.test.ts:86-87` | exact number of calls |
| `analyse/fake-claude.ts:87-90,138-141` | takes an unknown kind for a translation or a specialist |
| `publish/fake-github.ts` | knows no drafts and no GraphQL |
| `workflows/newsroom.test.ts:62-68,97-100,139-152` | only if a job, a schedule, a permission or a secret is added |

### Code Quality Indicators

Strict types, small modules with one task each, checked input at every boundary, and errors that end as a recorded outcome instead of an exception. `publish/imports.test.ts:42-53` keeps code that handles article text away from the step that holds the GitHub token, so the push step must get the review's result as checked data in the publish plan or the run log.

### Technical Debt Signals

- `articleWorstCaseMicros` keeps its own list of kinds beside `CALL_KIND_LIMITS` (`prices.ts:95-99`). A new kind can be forgotten there.
- The comment at `files.ts:40` says nothing reads the handoff files. That is true today and ends with this story.
- `deploy-netlify.yml:33,453` still says that the Netlify token lasts 90 days.
- `team.md` and the code knowledge described a deploy that waits for approval. The workflow no longer does.

## Handoff Summary

**Intent-relevant finding.** A review of each article fits inside the analyse job, in `translate()` (`analyse/article.ts:149-164`), as two more kinds of Claude call. Everything the reviewers need is in memory there, cost per reviewer is recorded without new code, and the workflow does not change. The new parts are: two call kinds with limits (one larger than any today), a report format with a reader, a place for the reports in the run folder, a section in the pull request, and draft support, which does not exist. The weekly reader is a separate piece: no workflow, schedule, budget or place for its report exists.

**Risks / follow-up** (for the requirements):

1. **"Pointers" to the reviewers.** Claude's calls have no tools (`gateway.ts:35-48`), so code must read the files and send their full text.
2. **Draft for a pull request that already exists.** Not possible with the calls the code uses (`github.ts:123-129`).
3. **One pull request, several articles.** One A finding makes all articles of the date a draft (`push.ts:56-73`). What an earlier run's A finding does, and what happens after the maintainer has marked it ready, is open.
4. **"Not published until the maintainer has decided"** already holds (`deploy-netlify.yml:13-14,41-44`).
5. **A review that is missing** because of budget, time or an unreadable answer is not mentioned in the story. The analyse job refuses a second attempt (`run-log.ts:234`), so it cannot be repeated alone.
6. **What cannot be checked.** The bundle has summaries, excerpts and short digests, not full documents or votes (`bundle/types.ts:60,94-109`). "Not supported" and "cannot be checked here" must be different findings.
7. **Model.** On Sonnet the reviewers differ from the writer but share the specialists' model. No third model is priced (`types.ts:14`).
8. **The week.** Is it counted by article date or merge date? Where does the report go? It can need the Claude key, which only the environment `newsroom` has. With no schedule for the newsroom, a week can be empty.
9. **Older findings can vanish** from a long pull request text (`pull-request-text.ts:210-230`).
10. **Corrections after the review.** The maintainer corrects files on the branch, so the findings describe the text before that.
11. **The feed says the evidence is not reviewed** (`article-feed/feed.ts:68,114`). Changing that needs an agreement with Torgny (`:8-9`).
