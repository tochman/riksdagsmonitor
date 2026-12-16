# Requirements: article feed and notifications (US-0210)

Sources: `[desc]` is the request, `[Qn]` is an answer in `requirements-analysis-questions.md`, `[ACn]` is US-0210's acceptance criterion number n in `docs/features/epic-02-newsroom.md`, counted from the top, `[scan]` is `../reverse-engineering/developer-scan.md`, and `[torgny]` is Torgny's own requirements for receiving the feed (its US-0710 and US-0701), as written on 2026-12-15. `[proposal]` marks something nobody has asked for yet: it is approved, or removed, together with this document.

## Intent analysis

Riksdagsmonitor publishes articles as web pages only. The evidence behind them disappears with the run that wrote them. Torgny wants to build on the articles and is building its receiving side now.

After this work, Torgny and others can read every published article from a fixed address, with its evidence, see what has changed, and later be told when it does. The first stories to fetch are the two of 15 December 2026. [desc]

## Functional requirements

### FR1 One file per article

- **FR1.1** Each published article shall have one JSON file at `/feed/v1/articles/<id>.json` after a deploy. The id is the article's page name without language and file ending, and never changes. [AC1; torgny]
- **FR1.2** The file shall hold the id, version, status, article type, publication date, date of last recorded change, covered period, and the title, summary, page link and text in English and Swedish. It shall say that the article is made with AI. [AC1; AI statement: proposal]
- **FR1.3** The file shall list every Riksdag document that the text names, and those it was written from, each with its link. A vote is found through its committee report in that list, since the articles hold no reference of their own to a vote. [AC1; proposal for votes]
- **FR1.4** Articles from 2026-12-15 on shall have their full text. Older articles have title, summary, documents and page link, and say that text and evidence are not available. Nothing missing is filled in. [Q1; AC8]

### FR2 The index

- **FR2.1** `/feed/v1/index.json` shall list every article, the newest first, with id, version, status, type, publication date, date of last recorded change, titles and the address of its file. [AC2]
- **FR2.2** The index shall say for each article whether it has text in each language and whether it has evidence, so that a reader can skip those without. [torgny]

### FR3 Evidence

- **FR3.1** A newsroom run shall save each article's evidence with the article: the covered period, the source documents, and each specialist's findings, sources, excerpts, confidence and open questions. [AC1]
- **FR3.2** Saving the evidence shall not change the article's text, its page or its list of sources. [scan]
- **FR3.3** The feed shall mark the evidence as the specialists' working notes that were not reviewed, and say that the article goes first if the two differ. [Q2]
- **FR3.4** The two articles of 2026-12-15 shall have their evidence from the run that wrote them. The two statements known to be wrong are corrected, and the file says which statements were corrected and why. [Q3]
- **FR3.5** Evidence that does not have the expected form, or belongs to another article, shall stop the article from being published, or stop the site build. [proposal]

### FR4 Versions, corrections and withdrawals

- **FR4.1** The version shall change when anything in the article's file changes, and only then. Building the same content again gives the same version. [AC3]
- **FR4.2** A correction or withdrawal is recorded by hand with a date and a reason, and the article's file shall show all of them. [AC3]
- **FR4.3** A withdrawn article shall keep its file, with the status withdrawn and the reason, without its text and evidence. [AC3; leaving out the text: torgny]
- **FR4.4** When a deploy changes an article that has text, and no new reason was recorded, the deploy shall show a warning that names the article. It does not stop the deploy. [AC3; proposal]

### FR5 Notifications

- **FR5.1** After a deploy has been published and checked, each configured subscriber shall get one notification per article that was published, changed or withdrawn, compared with the index that was live before. It holds only `event`, `id` and `version`. [AC4]
- **FR5.2** A notification shall carry its source, a time, and an HMAC SHA-256 signature over the time and the body, made with that subscriber's own secret. [AC5]
- **FR5.3** A notification that fails shall be tried at most three times, each with a new time and signature. The failure is logged, and the deploy still succeeds. [AC6]
- **FR5.4** With no subscriber or secret set, nothing shall be sent and nothing else changes. That is how this work is delivered. [AC7, Q4]
- **FR5.5** Nothing shall be sent when there was no earlier index, or when more than 50 articles differ at once. Readers find those in the index. [proposal; torgny]

### FR6 The site's headers

- **FR6.1** The deploy shall apply the headers in `netlify.toml` to the site. [Q5]
- **FR6.2** The deploy shall check on the test address, before anything is published, that the security headers are sent. If one is missing, nothing is published. [Q5; the stop is a proposal]
- **FR6.3** A page on another site shall be able to read the feed, through `Access-Control-Allow-Origin: *` on `/feed/` only. [proposal]

### FR7 Keep the documents up to date

- **FR7.1** US-0210 is marked as in progress when the build starts, done when approved and deployed when live, and its met criteria are ticked. [project rule]
- **FR7.2** `RELEASE_PROCESS.md` shall say how to add a subscriber, record a correction or withdrawal, and check the headers. [proposal]

## The format Torgny relies on

Torgny's requirements already build on this form. New fields may be added, since Torgny ignores those it does not know. Any other change here must be agreed with Torgny first. [torgny]

| Part | Form |
|---|---|
| Address | `https://riksdagsmonitor.netlify.app/feed/v1`, with `index.json` and `articles/<id>.json`. Public, no key |
| Version | 16 characters derived from the content. Says nothing about order |
| Notification | POST of `{ event, id, version }`, where the event is `published`, `changed` or `withdrawn` |
| Headers | `X-Feed-Source`, `X-Feed-Timestamp` (seconds) and `X-Feed-Signature` (`sha256=` and the hex HMAC of `<timestamp>.<body>`) |

## Non-functional requirements

- **NFR1 Safety of secrets.** A subscriber's secret has at least 32 characters and is kept only in the GitHub `production` environment. No secret or subscriber address appears in the code, the log or the feed.
- **NFR2 A broken feed is never deployed.** If the feed cannot be built, the site build fails.
- **NFR3 Size.** No article file is larger than 1 MB; Torgny accepts 2 MB.
- **NFR4 Deploy time.** Notifications take at most 5 minutes of a deploy. Each try waits at most 10 seconds.
- **NFR5 Tests.** Tests are written before the code they cover, and every requirement in FR1 to FR5 has at least one. A fake receiver checks the signature, the time and that no content is sent. Coverage stays at or above the configured floor. [AC9]
- **NFR6 Nothing else changes.** Existing article pages come out the same as before, and existing tests pass.

## Constraints

- The work is built from `main`, which is ahead of the folder that was scanned. [scan]
- The deploy job can reach only GitHub, npm and Netlify. A subscriber's address must be added there before it can be notified. [scan]
- The maintainer reviews the code before it is merged, and approves the production deploy.
- No cost for Claude: the feed is built from saved files.

## Assumptions

- [assumption] The headers are missing because the deploy job never fetches `netlify.toml`. FR6.2 shows on the test address whether fetching it is enough.
- [assumption] If the newsroom runs before this work is merged, the evidence for those articles is added by hand from the run's files, which GitHub keeps for 90 days.

## Out of scope

- Torgny's receiving side, which is built in Torgny's own project
- Adding Torgny as a subscriber, which waits until Torgny can receive
- Full text or new evidence for articles from before 2026-12-15
- Notices about corrections or withdrawals on the web pages themselves
- Moving to the address `riksdagsmonitor.com`

## Open questions

None.
