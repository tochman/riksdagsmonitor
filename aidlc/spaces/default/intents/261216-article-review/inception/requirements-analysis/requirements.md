# Requirements: Independent Review of Each Article (US-0209)

## Intent analysis

The maintainer alone decides what the newsroom publishes, by merging a pull request. Today that decision rests on an automatic check of form, references and length. Nothing checks whether a claim is supported by its source, whether the text is neutral, or whether a newcomer can follow it. In the week-long run of 2026-12-15 the maintainer had to correct both articles by hand.

This work adds reviewers that did not write the article. They report and change nothing. The maintainer gets their findings in the pull request, the serious ones first.

**Change class:** Normal, approved by the maintainer.

**Sources:** the acceptance criteria of US-0209 in `docs/features/epic-02-newsroom.md` are cited as AC1 to AC10, in the order they stand there. Q1 to Q4 are the answers in `requirements-analysis-questions.md`. "Scan" is `developer-scan.md` from Reverse Engineering.

## Functional requirements

### FR1: Two separate reviews of each article

- **FR1.1** When an English article has passed the gate and its Swedish translation has passed its check, a cold reader and a source reviewer each review the English article in a Claude call of their own. *(AC1, scan)*
- **FR1.2** Neither reviewer's call contains the other's report, anything from the other's brief, or a text written by the writer other than the article itself. *(AC1, AC6)*
- **FR1.3** The cold reader is sent its brief and the article, and nothing from the bundle or the handoffs. *(AC2)*
- **FR1.4** The source reviewer is sent its brief, the article, the documents and digests of the bundle for that article, and every specialist's handoff, as they are stored and never summarised. In the election run it also gets the election result. *(AC3, AC6)*
- **FR1.5** Both reviewers use Sonnet 5.5. The writer uses Opus 5.5. *(AC1, Q3)*
- **FR1.6** An article that is dropped before it is finished is not reviewed. *(scan)*

### FR2: What each reviewer reports

- **FR2.1** The cold reader reports what it understood the article to say, where it hesitated, and what it could not work out. *(AC2)*
- **FR2.2** The source reviewer reports every claim that the cited document or vote does not support. *(AC3)*
- **FR2.3** The source reviewer reports a claim as "cannot be checked" when the run's material is too short to decide. This is a different finding from "not supported". *(AC3, scan)*
- **FR2.4** The source reviewer reports a disagreement between two specialists that the article has smoothed over or left out. *(AC5)*
- **FR2.5** Both reviewers report any sentence that tells the reader what to think of a party, a member or the government, praise included, and any sentence whose claim cannot be false. *(AC4)*
- **FR2.6** Every finding about a passage has a grade, a kind, the passage quoted from the article, and one or two sentences of explanation. A quotation that is not in the article is marked as such and the finding is kept. *(AC7)*

### FR3: Grades

- **FR3.1** Every finding has exactly one grade. The briefs of both reviewers use the same definitions: *(AC7)*

| Grade | Meaning | Examples |
|---|---|---|
| A | Blocks publishing: the reader would be misled about a fact or told what to think | A claim the source contradicts or does not support; a wrong figure, vote or name; a sentence that judges a party, a member or the government |
| B | Should be corrected, but does not mislead about a fact | A smoothed-over disagreement; a claim that cannot be false; a passage the cold reader could not work out; a claim that cannot be checked |
| C | Could be better | Hesitation that resolved itself, unclear wording |

- **FR3.2** "Cannot be checked" is never graded A. The code lowers it to B if a reviewer does. *(FR2.3)*

### FR4: Findings in the pull request

- **FR4.1** The pull request description lists, for each article of the run, the findings of both reviewers sorted A, B, C, with the reviewer named. *(AC7)*
- **FR4.2** It also shows the cold reader's account of what the article says. *(AC2)*
- **FR4.3** When both reviews are complete and have no findings, the description says so. *(AC7)*
- **FR4.4** The description says that the findings are about the text as the run wrote it, before any correction. *(scan)*
- **FR4.5** No step changes the article, its translation or its evidence because of a finding. *(AC7)*
- **FR4.6** When the description would be too long, C findings are left out first, then B findings, with the number left out stated. A findings of the newest run are never left out. *(AC7, scan)*

### FR5: Draft pull requests

- **FR5.1** When any article of the newest run has an A finding, the pull request is a draft when the publish job ends. This holds for a new pull request and for one that is already open. *(AC8, Q1)*
- **FR5.2** A missing review (FR6) has the same effect as an A finding. *(Q2)*
- **FR5.3** The publish job never marks a draft as ready. Only the maintainer does. *(AC8, Q1)*
- **FR5.4** After the maintainer has marked the pull request ready, only a later run with a new A finding or a missing review makes it a draft again. Repeating the publish job for the same run does not. *(Q1)*
- **FR5.5** When the pull request cannot be made a draft, the publish job fails with a plain reason, and the description still shows the A findings first. *(Construction rules: no silent failures)*

### FR6: A missing review

- **FR6.1** When a review gives no usable report (budget, time, an API error, an answer that cannot be read), the article still goes on to the pull request. *(Q2)*
- **FR6.2** The description names the missing review, the article and the reason. *(Q2)*
- **FR6.3** One failed review does not stop the other, or the next article. *(AC1)*

### FR7: Cost and record

- **FR7.1** The tokens and cost of each reviewer are in the run log under its own name, and in the cost table of the pull request. *(AC10)*
- **FR7.2** Each review report is stored in the run folder, outside the article's own folder, so it is kept with the run and never published on the site or in the article feed. *(scan)*

### FR8: Weekly review

- **FR8.1** A workflow of its own is started by hand for a chosen week. The week is an ISO week, Monday to Sunday, and an article belongs to it by its article date. *(AC9, Q4)*
- **FR8.2** It reads the newsroom's published English articles of that week from `main`, in date order, as they stand after corrections, and leaves out withdrawn articles. *(AC9)*
- **FR8.3** One reader (Sonnet 5.5) reads them in order and reports repeated phrases, a drift in tone, and an imbalance in how often and how favourably the parties are described. It names the articles and quotes the passages. *(AC9)*
- **FR8.4** The report is shown on the run's page in GitHub and kept as a file for 90 days. It changes nothing in the repository. *(AC9, Q4)*
- **FR8.5** With fewer than two articles in the week, no Claude call is made, and the run's page says why. *(Q4)*
- **FR8.6** When the week's articles do not fit in one call, the run stops and says so. It never reads only some of them without saying it. *(AC9)*
- **FR8.7** The tokens and cost of the weekly review are shown with its report. *(AC10)*

## Non-functional requirements

- **NFR1 Cost per run:** the $4.00 ceiling per newsroom run is unchanged. An article's highest possible cost, both reviews included, stays at or under $2.90, and the check made before each article includes both reviews.
- **NFR2 Cost of the weekly review:** at most $0.50 per run, checked before the call.
- **NFR3 Time:** the analyse job keeps its 55-minute deadline and 60-minute limit. The two reviews of an article run at the same time.
- **NFR4 Permissions:** no job that holds the Claude key can write to the repository or to pull requests. The weekly workflow can only read. The step that holds the GitHub token gets the findings only as checked data.
- **NFR5 Untrusted text:** article, document and handoff text is marked as data in every reviewer's prompt. Text from a reviewer cannot add links, images, mentions, HTML or hidden marks to the pull request or the run's page.
- **NFR6 Test output:** output made with a fake Claude or fake sources is still refused by the publish job, reviews included.
- **NFR7 Tests:** tests are written first, use fakes, and cost nothing in AI. Coverage stays at or above 80/80/70/70.
- **NFR8 Workflow rules:** the new workflow pins every action to a full commit SHA, starts each job with `harden-runner`, and has a contract test.

## Constraints

- Reviewers cannot open files themselves, because the newsroom's Claude calls have no tools. The code reads the files and sends their full text. This is how AC6's "pointers, never a summary" is met.
- The source reviewer sees what the run collected: summaries, excerpts and digests of at most 3,000 characters, not full documents or votes.
- The source reviewer needs a larger input limit than any call has today (about 65,000 tokens against 60,000).
- No new Markdown files in the repository outside the workflow's record and the role guides the reviewers need. The existing specialists have their guides as `.md` files in `scripts/newsroom/analyse/roles/`, and the reviewers' guides follow them.
- Merging to `main` publishes by itself. There is no later approval step.

## Assumptions

- **The workflow's own token may turn an open pull request into a draft.** Not confirmed. It is tested on a real pull request before the story is called done; FR5.5 covers the case where it fails.
- **The grade definitions in FR3.1** are a proposal. The story says only that A blocks publishing.
- **A second article in a run starts less often.** It needs its highest possible cost to fit in what is left, so the first may use about $1.20 to $1.30 instead of $1.64. The one measured article with few documents cost $0.40.

## Out of scope

- Changing or correcting an article because of a finding.
- Reviewing the Swedish translation (US-0508).
- Findings in the article feed. It keeps saying that the evidence is not reviewed; changing that needs an agreement with Torgny.
- A schedule for the newsroom or the weekly review.
- An evaluation set for prompts and models.

## Open questions

None that stop the work. Whether the reviewers find the right things is first known after real runs, which cost money and are started by the maintainer.
