# User Flows: US-0405 design overhaul

These flows cover the six newly drawn pages (`wireframes.md`). They follow the scope in `scope-document.md` (scope-document) and `intent-backlog.md` (intent-backlog, item B4), for the visitors named in `intent-statement.md` (intent-statement): citizens, journalists and teachers. Behaviour stays as it works today; only the look changes. (scope-document)

## Sources

- [desc] Initial description: "start US-0405 design overhaul"
- [scope] Workflow-selected scope: `ui-redesign`.
- [Q2]–[Q5] `rough-mockups-questions.md` in this folder.

## Core flow: read an article and reach its data

```mermaid
flowchart LR
  H[Homepage] --> N[News list]
  N --> A[Article]
  A --> V[How each party voted]
  V --> D[Related dashboard]
  A --> C[Download the vote as CSV]
  D --> HUB[Dashboard hub]
```

Text version: from the homepage to the news list, then to an article. The article ends with how each party voted, a link to the related dashboard and a CSV download. From a dashboard, the hub lists all 14. [Q2] [Q3]

```
Flow: Read an article
Persona: citizen or journalist
Trigger: a news-list headline
Steps:
  1. News list -> pick a headline -> article opens in the reading column
  2. Article -> read, scan the party vote table -> exact counts beside each bar
  3. Article -> "Close votes this session" -> the dashboard opens
Success outcome: the reader understands the decision and can see the data behind it
Error paths:
  - Article not available in the reader's language -> "Also in svenska" link and the news-list empty state for the other 12 languages
```

## Sign in and manage the account

```mermaid
flowchart TD
  S[Sign in: email form] -->|valid address| E[Check your email]
  S -->|address without @| ERR[Error shown above and below the field]
  ERR --> S
  E -->|open the link| ACC[Your account]
  E -->|nothing arrived| R[Send the link again]
  ACC --> DL[Download my data]
  ACC --> DEL[Delete account]
  DEL --> CONF{Delete your account?}
  CONF -->|Delete account| GONE[Account deleted, subscription cancelled]
  CONF -->|Keep my account| ACC
```

Text version: the sign-in form sends a link. A valid address leads to "check your email", while an address without an @ shows the error and stays on the form. The link opens Your account, which offers a data download and account deletion. Deleting asks for confirmation first, and "Keep my account" returns to the page. [Q4]

## Find a dataset

```
Flow: Download open data
Persona: journalist or researcher
Trigger: footer link "Open data"
Steps:
  1. Open data -> "On this page" -> The files
  2. Downloads table -> scan dataset, size, last updated -> Download
Success outcome: the CSV downloads; the table says where the data comes from
Error paths:
  - A file is missing on the server -> the browser's own error today; behaviour is unchanged by this work (scope-document)
```

[Q5]

## Read the privacy page

Footer "Privacy" -> "On this page" -> a section. The last section links to Your account for the data download and deletion. [Q5]

## Assumptions & Open Questions

None.
