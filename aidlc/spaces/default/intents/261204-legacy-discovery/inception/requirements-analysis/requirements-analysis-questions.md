# Requirements Analysis — Questions

Inputs: `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, the code knowledge base in `aidlc/spaces/default/codekb/riksdagsmonitor/` (business-overview, architecture, code-structure) and `inception/practices-discovery/team-practices.md`.

Only what the inputs leave open is asked here. Everything else is written into `requirements.md` as a requirement, an assumption you can correct, or an out-of-scope item.

### Q1. What should the requirements describe?
The scope says requirements cover "what the system does today", and that they feed the domain model. The work also has its own deliverables (documentation recommendation, scope-and-intent statement, summary report, redesign draft).

A. Both: the system as it is today (as-built requirements reconstructed from the code, which Domain Design checks against) plus the requirements for this round's deliverables
B. Only the system as it is today
C. Only this round's deliverables
X. Other (please specify)

[Answer]: A

### Q2. Where do the documentation changes run? (open point in the scope)
The plan ends with Domain Design and has no step that edits repository files.

A. Add a final step to this piece of work, after Domain Design, that carries out the approved changes
B. Make the changes directly after Domain Design is approved, outside the plan
C. Leave them to a separate piece of work
X. Other (please specify)

[Answer]: A

### Q3. Where should the scope-and-intent statement and the summary report live?
The team rule says no new Markdown file unless you explicitly ask for one.

A. In this piece of work's record only (`aidlc/spaces/default/intents/261204-legacy-discovery/`), shared from there
B. As new documents in the repository (you explicitly allow the new files)
C. Folded into existing documents (for example the README)
X. Other (please specify)

[Answer]: C

### Q4. May the analysis read the public Hack23 ISMS policies on GitHub to judge the compliance documents?
The intent says a compliance document is judged by whether it matches the Hack23 ISMS policies it refers to; those policies live outside this repository.

A. Yes, read the public Hack23 ISMS repository (read-only)
B. No; judge compliance documents only by internal consistency and links, and mark them "unverified against ISMS"
C. I will provide the policies
X. Other (please specify)

[Answer]: A

## Follow-up

### Q5. Which existing documents should hold them? (follows from Q3)

A. The scope-and-intent statement goes into `README.md` (replacing its outdated overview); the summary report goes into the document the documentation recommendation names as the project's main overview
B. Both go into `README.md`
C. The scope-and-intent statement into `README.md`, the summary report into `CHANGELOG.md`
X. Other (please specify)

[Answer]: A
