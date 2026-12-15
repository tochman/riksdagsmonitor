# Functional Specification: U5 `u5-publish-workflow`

Upstream: `inception/units-generation/unit-of-work.md` (unit-of-work), `inception/units-generation/unit-of-work-story-map.md` (unit-of-work-story-map: FR5.3, FR6.2, FR7.1 to FR7.5, FR8.1 to FR8.5, FR10.2, FR10.3), `inception/requirements-analysis/requirements.md` (requirements) and `inception/domain-design/components.md` (components). Entities are defined in `entities.md` and rules in `rules.md`; both are the source of truth for their content. This file is the source of truth for the workflows and the state machine. No `stories.md` exists, so the unit is traced by functional requirements.

## Changed requirement

FR7.1 asks for the news index to be updated in the pull request. The maintainer decided on 2026-12-15 (Q6) to leave the index out: every deploy makes it again from all articles, and two open pull requests would always conflict in it. The rest of FR7.1 stands.

The unit also covers four criteria from pull request #8 (Q4): a second run updates the pull request (BR3.1, BR3.2), no output from stand-ins (BR1.5), only publish can write (BR5.5), and instructions in two languages only (BR5.9). `traceability.json` lists the unit's rows of the story map, which are all functional requirements; NFR6 and NFR9 are named as sources in the rules.

## Workflows

### W1. The GitHub workflow

1. The maintainer starts it on `main`, with an optional date and the election choice (BR5.1). A running run is waited for (BR5.3).
2. `collect` fills the run folder and uploads it.
3. `analyse` downloads it, makes the articles with the key from the environment `newsroom`, and uploads it.
4. `publish` downloads it, runs W2 and uploads the final run folder.
5. A failed job still uploads the folder. The next job does not start (BR5.4).

A run that collect or analyse stopped for a reason, such as no new documents, goes on to the end normally: analyse plans nothing and publish has nothing to publish.

### W2. Run the publish job

1. Open the run log for the job `publish` (U1) and read the outcomes (BR1.1). With no ready article, record that and end normally; the bundle and the run date are not read, since a run that stopped early has none.
2. Check the two origin marks (BR1.5), read the bundle's run date and make the publish plan.
3. Read where the date's remote branch stands (BR3.4) and look up its open pull request (BR3.1).
4. Prepare each article (W3).
5. If none is prepared, fail (BR1.6).
6. Take over the articles to keep from the open pull request's branch (BR3.2).
7. Check that only allowed paths changed (BR3.3), and make one commit on the run's base commit.
8. Push the branch (BR3.4), then open the pull request or update its title and text (BR4.1 to BR4.3).
9. Record the publish report, write the job summary with the same content, and close the run log, also after an error.

### W3. Prepare one article

1. Check the named files, empty the target folder and copy them (BR1.2, BR1.4).
2. Assemble and compare with the copied `article.md` (BR1.3).
3. Render the English and the Swedish page with the existing renderer (W4).
4. Check both pages (BR2.4).
5. If any step fails, put the folder and pages back as they were and leave the article out with its reason (BR1.6).

### W4. Render a Swedish page from `article.sv.md`

1. Compare the headings of both bodies, and leave the two sections the renderer makes itself out of both (BR2.3).
2. Render the English body and take its heading ids in order.
3. Render the Swedish body and give its headings those ids (BR2.3).
4. Build the page around it in Swedish, with the title and description of the Swedish front matter (BR2.2), and without the fixed political facts (BR2.5).

The site build uses the same code for every article, so a page in the pull request and the deployed page differ only in their time stamps.

## State machine: the publish job

```mermaid
stateDiagram-v2
  [*] --> Planning
  Planning --> NothingToPublish: no ready article
  Planning --> Failed: bad run log or bundle, stand-in mark, or another person's pull request
  Planning --> Preparing: ready articles
  Preparing --> Failed: every article left out
  Preparing --> Committing: at least one prepared
  Committing --> Failed: branch unreadable or path not allowed
  Committing --> Pushed: branch state as read
  Committing --> Failed: branch changed meanwhile
  Pushed --> Opened: no open pull request
  Pushed --> Updated: open pull request
  Pushed --> Failed: opening or updating the pull request fails
  Opened --> [*]
  Updated --> [*]
  NothingToPublish --> [*]
  Failed --> [*]
```

Text version: Planning ends in NothingToPublish (no ready article), Failed (a bad run log or bundle, a stand-in mark, or an open pull request from the branch by someone else) or Preparing. Preparing ends in Failed when every article was left out, otherwise in Committing. Committing fails when the pull request's branch cannot be read, on a path that is not allowed, or when the branch changed meanwhile; otherwise the branch is pushed. Then the pull request is opened or updated, or the job fails when GitHub does not accept it.

## Errors the maintainer can meet

| What happened | What the job says and does |
|---|---|
| GitHub does not let Actions open pull requests | Fails after the push, naming the setting "Allow GitHub Actions to create and approve pull requests". After turning it on, start the failed job again; nothing is paid twice (BR3.5) |
| The pull request's text could not be updated after the push | Fails; the branch already holds the new articles. Start the failed job again |
| Someone else has an open pull request from the date's branch | Fails before anything is pushed, naming the pull request. Close it or rename its branch, then start the failed job again |
| Git or GitHub cannot be reached, or the branch cannot be read | Fails before the push. Start the failed job again |
| Someone pushed to the branch during the run | Fails without changing the branch; start the failed job again |
| An article's files give another English text | That article is left out; the summary says so |
| Every ready article was left out | Fails, with the reasons in the job summary and the run log |

## What the maintainer must set up (not done by this unit)

- The GitHub environment `newsroom`, limited to the branch `main`, with the secret `ANTHROPIC_API_KEY`.
- The repository setting that lets GitHub Actions create pull requests (Q3).
- The monthly spend limit in the Claude Console, before the first measured run (C-04).

## Changes to the earlier units' code

- Collect and analyse write their origin mark (BR1.5). The factories they are given, `createCollectClients` and `createGateway`, get the property `origin`, and the types of both jobs' options allow it to be missing.
- Four open findings of U4's code review are fixed in this unit:
  1. A bare e-mail address in running text counts as an address that was not given to the writer, so the gate reports it.
  2. A document address that the reference check would refuse is not given to the writer, so the writer cannot use it.
  3. U4's notes give the right start value of the gate's reference density, 200 words.
  4. The finished length of the writer's fixed instructions is checked against its 12,000-character maximum, with the banned-phrase list as it is at run time.

## Known limits

- The other repository checks do not start by themselves on a newsroom pull request (Q3). "Quality Checks" runs on `main` after the merge and before a deploy.
- If analyse ends with an error after some articles were ready, nothing is published and those articles' cost is spent: analyse is never repeated (U1), and publish does not run after a failed job. The articles can be read in the run's artifact.
- Only one run waits at a time. A third start cancels the one that was waiting, also when it was for another date; GitHub shows it as cancelled.
- Newsroom pull requests get no Netlify preview address. No workflow makes previews today, and this one would not be started by the built-in token (Q3).
- A maintainer who changes `article.sv.md` so that its headings no longer match makes the site build fail, with the file's name. That is on purpose: a half-right page would otherwise go unnoticed.
- The old workflows' compiled files are edited by hand, because the compiler is not installed here. Their check for an outdated compiled file may refuse a start by hand until the workflow "Compile Agentic Workflows" has been run. All 13 are also switched off in GitHub today.
- Whether an article is right is for the maintainer to judge in the pull request (NFR6).

## Tests to write first (TDD)

Each rule gets a failing Vitest test before the code, with temporary folders, a local git repository and a fake for GitHub:

- **Plan (BR1.1, BR1.5, BR1.6)**: no ready article changes nothing and ends normally; with a ready article, a missing mark, and one that says stand-in, fail before any change; runs stopped by no new documents and by an unreachable source end as nothing to publish, with exit code 0 and no bundle; one of two articles left out still gives a pull request; both left out fails.
- **Files (BR1.2 to BR1.4)**: a handoff, a temporary file and a dropped article are not copied; a link in place of a file leaves the article out; a changed body leaves it out and puts the old folder back; an existing article is replaced whole.
- **Aggregator (BR2.1)**: an extra root file is published for 2026-12-14 and not for 2026-12-15; notes in `documents/` still are; the five election files are.
- **Swedish page (BR2.2, BR2.3, BR2.5)**: Swedish title, description and headings; no English note; the same ids as the English page; one heading too many, and a wrong level, fail with the file's name; a heading line inside a code block is not counted; a body without one of the two left-out sections; the same checks on one real assembled article with its Swedish version; no seat numbers from 2026-12-15 and unchanged pages before it; a folder without `article.sv.md` renders as today.
- **Page check (BR2.4)**: a missing anchor target, a double id and a missing description each leave the article out.
- **Pull request (BR3.1 to BR3.5)**: a second run updates and keeps the other type; a fork's pull request with the same branch name is ignored; a closed one is not opened again; a path outside the allowed ones stops before the commit; a branch that moved is not overwritten; after a push whose pull request was refused, the repeated job replaces the branch and opens it; a branch left after a merge is replaced; an extra folder on the branch is named and not taken; the same run twice makes one section.
- **Summary (BR4.1 to BR4.3)**: totals equal the run log's; a title with a pipe, an `@name` and a link stays plain text; a very long history is cut from the oldest.
- **Workflow (BR5.1 to BR5.9)**: triggers, inputs through environment variables only, no schedule, concurrency, permissions per job, the one secret in the one step, pinned actions, harden-runner first with a host list, run folder uploaded also on failure, under its own name per job and with overwriting on, publish reading analyse's artifact, no schedule in any old workflow, two languages in the instructions.
